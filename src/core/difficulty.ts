import {
  applySelectVehicle,
  createInitialGameState,
  getLegalMoves,
  checkVehicleExitPath,
  buildOccupancyMap,
} from './rules';
import { hashGameState, solveLevel } from './solver';
import type { GameState, LevelData } from './types';
import { validateLevelData } from './levelValidator';

export const LAB_RUNS = 200;
export function hasMixedTypes(level: LevelData) {
  return level.vehicles.some((v) => level.vehicles.some((other) => other.color === v.color && other.type !== v.type));
}
type Policy = 'random' | 'greedy' | 'planner';
const step = (s: GameState, id: string) => applySelectVehicle(s, id).nextState;
function matches(s: GameState, id: string) {
  const v = s.boardVehicles.find((v) => v.id === id)!;
  return s.dock.filter((d) => d.color === v.color).length;
}
// Look two moves ahead. Only score a newly available colour if it was visible before the first move.
function plan(s: GameState, id: string) {
  const next = step(s, id);
  if (next.status === 'won') return 100;
  if (next.status !== 'playing') return -100;
  const choices = getLegalMoves(next);
  const visible = choices.filter((c) => s.boardVehicles.some((v) => v.id === c && !v.isMysteryHidden));
  const best = Math.max(0, ...visible.map((c) => matches(next, c)));
  const imminent = next.dock.length === s.dockCapacity - 1 && best < 2;
  return (imminent ? -30 : 0) + matches(s, id) * 4 + best * 3 + Math.min(choices.length, 20) / 20;
}
function simulate(initial: GameState, policy: Policy, runs: number) {
  let seed = 813;
  const cache = new Map<string, string[]>();
  let wins = 0;
  for (let i = 0; i < runs; i++) {
    let s = initial;
    while (s.status === 'playing') {
      const key = hashGameState(s);
      let options = cache.get(key);
      if (!options) {
        options = getLegalMoves(s);
        if (policy !== 'random') {
          const weights = options.map((id) => (policy === 'greedy' ? matches(s, id) : plan(s, id)));
          const best = Math.max(...weights);
          options = options.filter((_, j) => weights[j] === best);
        }
        if (cache.size < 20000) cache.set(key, options);
      }
      if (!options.length) break;
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      s = step(s, options[Math.floor((seed / 4294967296) * options.length)]!);
    }
    if (s.status === 'won') wins++;
  }
  return wins;
}
// Peel all unblocked vehicles simultaneously. A stalled layer indicates a permanent obstruction.
function blockingDepth(initial: GameState) {
  let s = initial,
    depth = 0;
  while (s.boardVehicles.length) {
    const occ = buildOccupancyMap(s);
    const left = s.boardVehicles.filter((v) => !checkVehicleExitPath(s, v, occ).canExit);
    if (left.length === s.boardVehicles.length) return null;
    s = { ...s, boardVehicles: left };
    depth++;
  }
  return Math.max(0, depth - 1);
}
export function analyzeDifficulty(level: LevelData, runs = LAB_RUNS) {
  if (!validateLevelData(level).valid || !Number.isInteger(runs) || runs < 1)
    throw new Error('Invalid difficulty input');
  const initial = createInitialGameState(level);
  const result = solveLevel(level, { timeoutMs: 3500, maxStates: 60000, preferOptimalDock: true });
  const depth = blockingDepth(initial);
  const exits = getLegalMoves(initial).length;
  const colors = result.metrics.colorCount;
  const common = { exits, depth, colors, capacity: level.dockCapacity, total: result.metrics.totalVehicles };
  if (result.status !== 'solvable') return { ...common, status: result.status };
  let risk = 0,
    s = initial;
  for (const id of result.solutionMoves) {
    for (const alt of getLegalMoves(s)) {
      const status = step(s, alt).status;
      if (status === 'lost_dock_full' || status === 'lost_gridlock') risk++;
    }
    s = step(s, id);
  }
  if (s.status !== 'won') throw new Error('Invalid solution');
  const random = simulate(initial, 'random', runs),
    greedy = simulate(initial, 'greedy', runs),
    planner = simulate(initial, 'planner', runs);
  const covered = initial.boardVehicles.filter((v) => v.isMysteryHidden).length;
  // The colour-only bots cannot measure the visual task of matching different silhouettes.
  const mixedIntro =
    initial.garages.length === 0 && initial.boardVehicles.length === 6 && colors === 2 && level.dockCapacity === 4 && hasMixedTypes(level);
  const score = Math.min(
    100,
    (mixedIntro ? 2 : 0) +
      Math.min(6, 2 * covered) +
      Math.round(
        100 *
          (0.15 * (1 - random / runs) +
            0.45 * (1 - greedy / runs) +
            0.2 * (1 - planner / runs) +
            0.1 * Math.min(1, (depth ?? 0) / 5) +
            (0.1 * (s.peakDockUsed - 2)) / (level.dockCapacity - 2)),
      ),
  );
  const rating = score < 30 ? 'Dễ' : score < 55 ? 'Vừa' : score < 75 ? 'Khó' : 'Rất khó';
  return {
    ...common,
    status: 'solvable' as const,
    score,
    rating,
    covered,
    risk,
    runs,
    random,
    greedy,
    planner,
    peak: s.peakDockUsed,
    first: result.solutionMoves[0],
  };
}
export type DifficultyReport = ReturnType<typeof analyzeDifficulty>;
