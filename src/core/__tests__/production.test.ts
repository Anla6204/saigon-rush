import { gaps, maxStep, recommendedCount } from '../../lab/curve';
import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { type LevelData, createInitialGameState, GameEngine, solveLevel, validateLevelData } from '../index';
import {
  automaticRecipe,
  bridgeRecipe,
  nextRange,
  rangedRecipe,
  batch,
  variant,
  rng,
  signature,
  shape,
  tooSimilar,
  type Recipe,
} from '../../lab/production';
import { generateLevel } from '../../lab/generator';
import { draftSafe } from '../../lab/catalog';
const load = (): LevelData => JSON.parse(readFileSync('src/core/__tests__/fixtures/level-02.json', 'utf8'));
const config = { cars: 9, colors: 3, capacity: 5, difficulty: 'normal' } as const;
const recipe: Recipe = {
  count: 4,
  seed: 813,
  start: 15,
  end: 55,
  minCars: 6,
  maxCars: 12,
  minColors: 2,
  maxColors: 4,
  capacity: 0,
  rotate: true,
  mode: 'new',
};
it('retains pinned colours, geometry and obstacles and never mutates the source', () => {
  const base = load();
  base.vehicles[0]!.locked = true;
  base.obstacles[0]!.locked = true;
  const copy = structuredClone(base);
  const result = generateLevel(base, config, rng(813))!;
  expect(result.level.vehicles).toContainEqual(base.vehicles[0]);
  expect(result.level.obstacles).toContainEqual(base.obstacles[0]);
  const game = new GameEngine(result.level);
  for (const move of result.moves) game.selectVehicle(move);
  expect(game.getState().status).toBe('won');
  for (const kind of ['color', 'direction', 'layout'] as const) {
    const next = variant(base, kind, 813)!;
    expect(next.vehicles).toContainEqual(base.vehicles[0]);
    expect(next.obstacles).toEqual(base.obstacles);
    expect(signature(next)).not.toBe(signature(base));
    expect(solveLevel(next).status).toBe('solvable');
    expect(next).toEqual(variant(base, kind, 813));
  }
  expect(base).toEqual(copy);
});
it('rejects impossible locks, incomplete imports and immutable variants', () => {
  const l = load();
  l.vehicles.forEach((v) => (v.locked = true));
  expect(generateLevel(l, { ...config, colors: 1 }, rng(1))).toBeNull();
  expect(variant(l, 'color', 1)).toBeNull();
  expect(draftSafe({ ...l, obstacles: [{ ...l.obstacles[0]!, width: 100000 }] })).toBe(false);
  expect(draftSafe({ ...l, vehicles: [] })).toBe(true);
});
it('canonicalizes mirrors, reskins, permutations and colour relabelling', () => {
  const original = load(),
    l = load();
  for (const v of l.vehicles.reverse()) {
    v.id += '-copy';
    v.x = l.gridWidth - 1 - v.x;
    if (v.direction === 'E') v.direction = 'W';
    else if (v.direction === 'W') v.direction = 'E';
    if (v.color === 'cyan') v.color = 'ruby';
  }
  for (const o of l.obstacles) o.x = l.gridWidth - 1 - o.x;
  expect(signature(l)).toBe(signature(original));
});
it('filters geometry twins even if the grouping of paint changes', () => {
  const l = load(),
    before = signature(l);
  const a = l.vehicles[0]!,
    b = l.vehicles[1]!;
  [a.color, b.color] = [b.color, a.color];
  expect(signature(l)).not.toBe(before);
  expect(tooSimilar(shape(signature(l)), shape(before))).toBe(true);
});
it('builds a repeatable scored chapter and excludes previous layouts', () => {
  const base = load();
  const result = batch({ base, recipe, exclude: [] });
  expect(result.list.length).toBe(recipe.count);
  expect(batch({ base, recipe, exclude: [] })).toEqual(result);
  const keys = result.list.map((c) => signature(c.level));
  expect(new Set(keys).size).toBe(keys.length);
  result.list.forEach(({ level, score }, i) => {
    expect(validateLevelData(level).valid).toBe(true);
    expect(solveLevel(level).status).toBe('solvable');
    if (i) expect(score).toBeGreaterThanOrEqual(result.list[i - 1]!.score);
  });
  const fresh = batch({ base, recipe, exclude: keys });
  expect(fresh.duplicates).toBeGreaterThan(0);
  for (const c of fresh.list) expect(keys).not.toContain(signature(c.level));
}, 30000);

it('replays all 50 exported levels and verifies the sample quality report', () => {
  const levels = JSON.parse(readFileSync('examples/saigon-50.json', 'utf8')).levels as (LevelData & {
    lab: { score: number; goal: number };
  })[];
  expect(levels).toHaveLength(50);
  expect(new Set(levels.map(signature)).size).toBe(50);
  expect(levels.filter((l) => Math.abs(l.lab.goal - l.lab.score) <= 8).length).toBe(48);
  for (const [index, level] of levels.entries()) {
    expect(draftSafe(level)).toBe(true);
    expect(level.lab.score).toBeGreaterThanOrEqual(levels[index - 1]?.lab.score ?? 0);
    const solved = solveLevel(level);
    const game = new GameEngine(level);
    for (const id of solved.solutionMoves) game.selectVehicle(id);
    expect(game.getState().status).toBe('won');
  }
}, 30000);

it('covers only blocked vehicles when enabled and leaves colours visible when off', () => {
  for (const cover of [true, false]) {
    const generated = generateLevel(load(), { ...config, difficulty: 'hard', cars: 15, colors: 5, cover }, rng(42))!;
    const marked = generated.level.vehicles.filter((v) => v.mystery);
    expect(marked.length > 0).toBe(cover);
    expect(createInitialGameState(generated.level).boardVehicles.filter((v) => v.isMysteryHidden)).toHaveLength(
      marked.length,
    );
  }
});

it('keeps the first two learning boards at six vehicles, changing only one colour group', () => {
  for (const range of ['easy', 'curve']) {
    for (const seed of [42, 813, 1468634176]) {
      const recipe = automaticRecipe(range === 'easy' ? 5 : 2, seed, true, range);
      const { list } = batch({ base: load(), recipe, exclude: [] });
      expect(list).toHaveLength(recipe.count);
      expect(list.slice(0, 2).map((c) => c.score)).toEqual([15, 17]);
      for (const [i, { level }] of list.slice(0, 2).entries()) {
        expect(level.vehicles).toHaveLength(6);
        expect(level.dockCapacity).toBe(4);
        expect(level.obstacles).toHaveLength(0);
        expect(level.vehicles.some((v) => v.mystery)).toBe(false);
        const colors = [...new Set(level.vehicles.map((v) => v.color))];
        expect(colors).toHaveLength(2);
        const kinds = colors.map((c) => new Set(level.vehicles.filter((v) => v.color === c).map((v) => v.type)).size);
        expect(kinds.filter((n) => n > 1)).toHaveLength(i);
      }
    }
  }
}, 30000);

it('spreads a 50-board curve by measured score without dropping boards', () => {
  const { list } = batch({ base: load(), recipe: rangedRecipe(50, 813, true, 15, 72), exclude: [] });
  const scores = list.map((c) => c.score);
  expect(scores).toHaveLength(50);
  expect(scores.slice(0, 2)).toEqual([15, 17]);
  expect(scores).toEqual([...scores].sort((a, b) => a - b));
  for (const score of new Set(scores)) expect(scores.filter((s) => s === score).length).toBeLessThanOrEqual(4);
  expect(new Set(list.map((c) => signature(c.level))).size).toBe(50);
}, 60000);

it('continues from the highest measured score independently of campaign size', () => {
  expect(nextRange(0)).toEqual({ start: 15, end: 72 });
  expect(nextRange(50).start).toBe(51);
  expect(nextRange(72).start).toBe(73);
  expect(nextRange(100)).toEqual({ start: 100, end: 100 });
  expect(() => rangedRecipe(5, 42, true, 80, 60)).toThrow();
  const { list } = batch({ base: load(), recipe: rangedRecipe(5, 42, true, 51, 70), exclude: [] });
  expect(list).toHaveLength(5);
  expect(list.every(({ score }) => score >= 51 && score <= 70)).toBe(true);
}, 30000);

it('paces suggested batches while leaving manual bounds and introductory boards intact', () => {
  expect(nextRange(0, 5)).toEqual({start: 15, end: 47});
  expect(nextRange(15, 1)).toEqual({start: 17, end: 17});
  expect(nextRange(0, 50).end).toBe(72);
  expect(recommendedCount(15, 72)).toBe(8);
  expect(recommendedCount(30, 54)).toBe(4);
  expect(rangedRecipe(5, 42, true, 15, 72).end).toBe(72);
  const { list } = batch({base: load(), recipe: rangedRecipe(5, 42, true, 15, 47), exclude: []});
  expect(list).toHaveLength(5);
  expect(maxStep(list.map(c => c.score))).toBeLessThanOrEqual(12);
}, 30000);

it('inserts solved boards in the two steep intervals without changing the original scores', () => {
  const scores = [15, 17, 39, 49, 66];
  const recipe = bridgeRecipe(scores, 813, true);
  expect(recipe.bridges?.map(b => b.goal)).toEqual([28, 58]);
  const { list } = batch({base: load(), recipe, exclude: []});
  expect(list).toHaveLength(2);
  expect(list.every(c => solveLevel(c.level).status === 'solvable')).toBe(true);
  const after = [...scores,...list.map(c => c.score)].sort((a,b)=>a-b);
  expect(gaps(after)).toHaveLength(0);
  expect(maxStep(scores)).toBe(22);
  expect(gaps([15, 15, 27])).toHaveLength(0);
  expect(gaps([15, 72])[0]?.targets).toHaveLength(4);
}, 30000);
