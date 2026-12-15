import { ALERT, gaps, suggestedEnd } from './curve';
import { solveLevel, validateLevelData, resolveVehicleLength, type LevelData, type LightingTheme } from '../core';
import { analyzeDifficulty } from '../core/difficulty';
import { generateLevel } from './generator';
import { arrange, cells, directions } from './layout';

export function rng(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
// Canonical geometry across the eight symmetries. Ignore artwork, IDs and colour names.
export function signature(l: LevelData) {
  const forms: string[] = [];
  for (let t = 0; t < 8; t++) {
    const swap = t & 1;
    const point = (x: number, y: number) => {
      const a = t & 2 ? l.gridWidth - 1 - x : x,
        b = t & 4 ? l.gridHeight - 1 - y : y;
      return swap ? [b, a] : [a, b];
    };
    const cars = l.vehicles
      .map((v) => {
        const d = directions.indexOf(v.direction);
        const dx = [0, 1, 0, -1][d]!,
          dy = [-1, 0, 1, 0][d]!;
        return [point(v.x, v.y), point(v.x + dx, v.y + dy), resolveVehicleLength(v), !!v.mystery, v.color] as const;
      })
      .sort((a, b) => a[0][0]! - b[0][0]! || a[0][1]! - b[0][1]!);
    const palette = new Map<string, number>();
    const tokens = cars.map(([a, b, len, hidden, color]) => {
      if (!palette.has(color)) palette.set(color, palette.size);
      return [a, b, len, hidden, palette.get(color)];
    });
    const obs = l.obstacles
      .flatMap(cells)
      .map((c) => point(c.x, c.y))
      .sort();
    const garages = (l.garages ?? []).map(g => {
      const d = directions.indexOf(g.direction);
      return [point(g.x, g.y),point(g.x+[0,1,0,-1][d]!,g.y+[-1,0,1,0][d]!),g.queue.map(q=>{
        if (!palette.has(q.color)) palette.set(q.color,palette.size);
        return [resolveVehicleLength(q),palette.get(q.color)];
      })];
    });
    forms.push(JSON.stringify([swap ? l.gridHeight : l.gridWidth, swap ? l.gridWidth : l.gridHeight, tokens, obs, garages]));
  }
  return forms.sort()[0]!;
}
// Only apply geometry similarity to fresh batches. Direction and paint variants
// intentionally keep nearly every vehicle in place.
export function shape(key: string) {
  const [w, h, tokens] = JSON.parse(key) as [number, number, unknown[][]];
  return { size: w + 'x' + h, parts: new Set(tokens.map((t) => JSON.stringify(t.slice(0, 3)))) };
}
export function tooSimilar(a: ReturnType<typeof shape>, b: ReturnType<typeof shape>) {
  if (a.size !== b.size || a.parts.size !== b.parts.size || !a.parts.size) return false;
  let hits = 0;
  for (const k of a.parts) if (b.parts.has(k)) hits++;
  return hits / a.parts.size >= 0.85;
}
export type Variant = 'color' | 'direction' | 'layout';
export function variant(base: LevelData, kind: Variant, seed: number) {
  if (!validateLevelData(base).valid || base.garages?.length) return null;
  const random = rng(seed);
  const original = signature(base);
  for (let i = 0; i < 28; i++) {
    let l = structuredClone(base);
    const free = l.vehicles.filter((v) => !v.locked);
    if (!free.length) return null;
    if (kind === 'layout') {
      const result = arrange(l, random);
      if (!result) return null;
      l = result.level;
    } else if (kind === 'color') {
      for (let j = free.length - 1; j > 0; j--) {
        const a = free[j]!,
          b = free[Math.floor(random() * (j + 1))]!;
        [a.color, b.color] = [b.color, a.color];
      }
    } else {
      const v = free[Math.floor(random() * free.length)]!;
      const alt = directions.filter((d) => d !== v.direction);
      v.direction = alt[Math.floor(random() * alt.length)]!;
    }
    if (!validateLevelData(l).valid || signature(l) === original) continue;
    const result = solveLevel(l, { maxStates: 20000, timeoutMs: 600 });
    if (result.status === 'solvable') return { ...l, parPeakDock: result.minPeakDockUsed, tutorialHint: undefined };
    if (result.status === 'timeout') break;
  }
  return null;
}

export function nextRange(highest: number, count = 50) {
  const start = highest === 15 ? 17 : Math.min(100, Math.max(15, highest + 1));
  const ceiling = highest <= 0 ? 72 : Math.min(100, Math.max(72, start + 20));
  // Allow a little search room for a single board beyond the two exact tutorials.
  return { start, end: count === 1 && start > 17 ? Math.min(start + 5, 100) : suggestedEnd(start, count, ceiling) };
}

export function bridgeRecipe(scores: number[], seed: number, cover: boolean): Recipe {
  const bridges = gaps(scores).flatMap(g => g.targets.map((goal, i) => {
    // Preserve slack on both sides. Avoid clustering all inserts near one endpoint.
    const left = g.targets[i - 1] ?? g.from;
    const right = g.targets[i + 1] ?? g.to;
    return { goal, low: Math.max(15, left + 1, goal - 3), high: Math.min(right - 1, goal + 3) };
  })).sort((a, b) => a.goal - b.goal);
  return { ...rangedRecipe(bridges.length, seed, cover, 15, 100), intro: undefined, bridges };
}

export function rangedRecipe(count: number, seed: number, cover: boolean, start: number, end: number): Recipe {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 15 || start > end || end > 100)
    throw Error('Invalid score range');
  const recipe = automaticRecipe(count, seed, cover);
  return { ...recipe, start, end, bounded: true,
    intro: start === 15 ? 'start' : start <= 17 ? 'mixed' : undefined };
}

export function garageSizeForGoal(goal: number) {
  return goal < 30 ? 0 : goal < 42 ? 1 : goal < 55 ? 2 : goal < 65 ? 3 : goal < 75 ? 4 : 5;
}

export interface Recipe {
  garage?: number | 'auto';
  bounded?: boolean;
  // Only set when the admin asks for intermediate boards in the preview.
  bridges?: { goal: number; low: number; high: number }[];
  intro?: 'start' | 'mixed' | 'done';
  cover?: boolean;
  count: number;
  seed: number;
  start: number;
  end: number;
  minCars: number;
  maxCars: number;
  minColors: number;
  maxColors: number;
  capacity: number;
  rotate: boolean;
  mode: 'new' | Variant;
}
export interface Candidate {
  level: LevelData;
  score: number;
  seed: number;
  goal: number;
}
export interface BatchInput {
  base: LevelData;
  recipe: Recipe;
  exclude: string[];
}
const maps: LightingTheme[] = ['morning', 'market', 'cafe', 'downtown', 'sunset'];
const easyPatterns = [
  [9, 3, 4, 'easy'], [9, 3, 4, 'normal'], [12, 3, 5, 'normal'],
  [12, 4, 5, 'normal'], [12, 4, 6, 'normal'], [12, 3, 5, 'easy'],
  [12, 4, 5, 'hard'], [12, 4, 5, 'easy'],
] as const;
export function batch(
  { base, recipe: r, exclude }: BatchInput,
  progress: (done: number, kept: number) => void = () => {},
) {
  const seen = new Set(exclude);
  const shapes = exclude.map(shape);
  const list: Candidate[] = [];
  // Only balance automatic batches. Manual edits and publishing remain unrestricted.
  const spread = r.mode === 'new' && r.capacity === 0;
  const counts = new Map<number, number>();
  const spare: Candidate[] = [];
  const frequency = (score: number) => counts.get(score) ?? 0;
  // Four is a preference, not a validity rule. Keep a solvable fallback if alternatives run out.
  let previous: number | undefined;
  const cost = (score: number, goal: number) => {
    const used = spread ? frequency(score) : 0;
    const excess = previous === undefined || !r.bounded || r.bridges ? 0 : Math.max(0, score - previous - ALERT);
    return Math.abs(score - goal) + excess * 4 + used * 2 + Math.max(0, used - 3) * 100;
  };
  if (r.count < 1 || r.count > 50 || !Number.isInteger(r.count)) throw Error('Invalid size');
  let duplicates = 0,
    failed = 0;
  for (let i = 0; i < r.count; i++) {
    const offset = r.intro === 'start' ? 0 : r.intro === 'mixed' ? 1 : 2;
    const stage = i + offset;
    const intro = r.intro !== undefined && stage < 2 && (!r.bounded || r.end >= 15 + stage * 2);
    const progressRatio = r.intro ? (stage - 1) / Math.max(1, r.count + offset - 2) : i / Math.max(1, r.count - 1);
    const at = (a: number, b: number) => Math.round(a + (b - a) * progressRatio);
    const bridge = r.bridges?.[i];
    const goal = bridge?.goal ?? (intro ? 15 + stage * 2 : at(r.intro ? 17 : r.start, r.end));
    const garage = r.garage === 'auto' ? garageSizeForGoal(goal) : goal >= 30 ? r.garage : 0;
    const fleet = Math.max(3, Math.min(7, Math.round(3 + (goal - 30) / 12)));
    const cars = r.bounded && !intro ? fleet * 3 : intro ? 6 : Math.max(r.intro ? 9 : 0, at(r.minCars / 3, r.maxCars / 3) * 3);
    const colors = r.bounded && !intro ? Math.min(6, fleet) : intro ? 2 : Math.max(r.intro ? 3 : 0, at(r.minColors, r.maxColors));
    let best: Candidate | undefined;
    let autoCapacity = Math.max(3, Math.min(10, colors + (goal < 30 ? 2 : goal < 45 ? 1 : goal < 60 ? 0 : -1)));
    const easyFollowup = (!!r.intro || !!r.bounded) && !intro && goal < 30;
    // Reuse measured easy alternatives rather than repeatedly searching the same range.
    if (easyFollowup && !bridge) {
      for (const candidate of spare) {
        if (frequency(candidate.score) >= 4 || (best && cost(candidate.score, goal) >= cost(best.score, goal))) continue;
        const key = signature(candidate.level);
        if (!seen.has(key) && !shapes.some((s) => tooSimilar(shape(key), s))) best = { ...candidate, goal };
      }
    }
    const attempts = bridge ? 31 : intro ? 30 : easyFollowup ? 63 : r.bounded && r.count <= 10 ? 20 : 12;
    for (let j = 0; j < attempts; j++) {
      const tolerance = bridge ? (j < 12 ? 0 : 1) : spread ? Math.min(8, 2 + j) : 8;
      if (best && cost(best.score, goal) <= tolerance) break;
      // Extra seeds live beyond the 50 regular blocks. Only search them for a crowded score.
      if (j >= 31 && (!best || frequency(best.score) < 4)) break;
      const seed = (r.seed + (j < 31 ? i * 31 + j : 50 * 31 + i * 32 + j - 31)) >>> 0;
      const styleGoal = j >= 7 && best ? goal + Math.sign(goal - best.score) * 12 : goal;
      let difficulty: 'easy' | 'normal' | 'hard' =
        intro || easyFollowup || styleGoal < 30 ? 'easy' : styleGoal < 55 ? 'normal' : 'hard';
      let capacity = r.capacity || (easyFollowup || intro || (cars === 6 && colors === 2 && goal < 30) ? 4 : autoCapacity);
      let size = cars, palette = colors;
      if (spread && easyFollowup) {
        // Nine vehicles and four slots concentrate scores around 21. Explore other
        // layouts with more waiting space, keeping only actual easy simulations.
        const start = goal <= 19 ? 4 : goal <= 22 ? 0 : 2;
        // Spend the final retries on the less common upper end of Easy.
        const pattern = j >= 24 && goal >= 26 ? (j % 2 ? 3 : 6) : (j + start) % easyPatterns.length;
        [size, palette, capacity, difficulty] = easyPatterns[pattern]!;
      }
      if (bridge && goal >= 26 && goal <= 32) {
        // Around the Easy/Medium boundary try more space and interleaved colours.
        size = 12;
        palette = 4;
        capacity = 5;
        difficulty = j % 3 ? 'normal' : 'hard';
      }
      const l =
        r.mode === 'new'
          ? generateLevel(base, { difficulty, cars: size, colors: palette, capacity, cover: r.cover && goal >= 30, garage }, rng(seed))
              ?.level
          : variant(base, r.mode, seed);
      if (!l) {
        failed++;
        if (r.mode !== 'new' || base.vehicles.some((v) => v.locked)) break;
        continue;
      }
      if (intro && stage === 1) {
        // Same footprint and clear exits as the first board. Only one colour changes silhouette.
        const bike = l.vehicles.find((v) => v.type === 'motorbike' && !v.locked);
        if (!bike) continue;
        bike.type = 'delivery_bike';
      }
      const key = signature(l);
      const sketch = shape(key);
      if (seen.has(key) || (r.mode === 'new' && shapes.some((s) => tooSimilar(sketch, s)))) {
        duplicates++;
        continue;
      }
      const report = analyzeDifficulty(l);
      if (report.status !== 'solvable') {
        failed++;
        if (report.status === 'timeout') break;
        continue;
      }
      if (intro && report.score !== goal) continue;
      if (r.intro && !intro && r.end >= 18 && report.score < 18) continue;
      if (easyFollowup && report.score >= 30) continue;
      // Feedback shifts only automatic capacity. Always revalidate after a change.
      autoCapacity = Math.min(10, Math.max(3, capacity + (report.score < goal ? -1 : 1)));
      // Keep increasing queue sizes in order even after sorting by measured difficulty.
      if (r.garage === 'auto' && list.some(c => {
        const other = c.level.garages?.[0]?.queue.length ?? 0;
        return (other - (garage ?? 0)) * (c.score - report.score) < 0;
      })) continue;
      if (bridge && (report.score < bridge.low || report.score > bridge.high)) continue;
      if (r.bounded && (report.score < r.start || report.score > r.end)) continue;
      l.parPeakDock = report.peak;
      if (r.cover && goal >= 30 && !l.vehicles.some((v) => v.mystery)) continue;
      const candidate = { level: l, score: report.score, seed, goal };
      if (easyFollowup && frequency(report.score) < 4) spare.push(candidate);
      if (!best || cost(report.score, goal) < cost(best.score, goal)) best = candidate;
      if (r.mode !== 'new') break;
    }
    if (best) {
      const key = signature(best.level);
      seen.add(key);
      shapes.push(shape(key));
      counts.set(best.score, frequency(best.score) + 1);
      previous = Math.max(previous ?? 0, best.score);
      list.push(best);
    }
    progress(i + 1, list.length);
  }
  list.sort((a, b) => a.score - b.score);
  list.forEach(({ level }, i) => {
    if (r.rotate) level.theme = maps[i % maps.length]!;
    level.order = i + 1;
    level.name = 'Màn ' + (i + 1);
    level.id = 'batch-' + r.seed + '-' + (i + 1);
  });
  return { list, duplicates, failed };
}

export function automaticRecipe(count: number, seed: number, cover = true, range = 'curve'): Recipe {
  const [start, end, minCars, maxCars, minColors, maxColors] =
    range === 'easy'
      ? [15, 29, 6, 12, 2, 4]
      : range === 'medium'
        ? [32, 52, 9, 15, 3, 5]
        : range === 'hard'
          ? [56, 80, 15, 21, 5, 6]
          : [13, 72, 6, 18, 2, 6];
  return {
    count,
    intro: range === 'easy' || range === 'curve' ? 'start' : undefined,
    seed,
    cover,
    start: start!,
    end: end!,
    minCars: minCars!,
    maxCars: maxCars!,
    minColors: minColors!,
    maxColors: maxColors!,
    capacity: 0,
    rotate: true,
    mode: 'new',
  };
}
