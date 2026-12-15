/**
 * SAIGON RUSH — Automated Puzzle Solver & Difficulty Analyzer
 *
 * Uses the EXACT SAME pure game rules (`src/core/rules.ts`) as live gameplay.
 *
 * Key Algorithmic Properties (great for VNGGames technical interview!):
 *   1. Canonical State Hashing:
 *      - Board state is uniquely identified by sorted remaining vehicle IDs + garage queue lengths.
 *      - Dock state is canonically identified by sorted color counts (0, 1, or 2 per color),
 *        because auto-grouping makes slot permutation irrelevant for future legality!
 *   2. Best-First / Priority-Guided Search (minimizing Peak Dock Usage first, then active dock fill):
 *      - Under 1-tap-per-vehicle rules, EVERY complete winning path has exact length N (total vehicles).
 *      - Therefore optimal play minimizes `peakDockUsed` (safest low-stress path) while proving
 *        solvability or unsolvability exhaustively within the bounded state budget.
 *   3. Deadlock Pruning:
 *      - Immediately prunes `lost_dock_full` / `lost_gridlock` states.
 *      - Prunes impossible states where a color present in the dock plus all remaining vehicles
 *        of that color on board/garages < 3 (cannot ever clear!).
 *   4. Information-Safe Hinting (`findHintForState`):
 *      - Never reveals hidden Mystery vehicle colors when suggesting a move!
 */

import { applySelectVehicle, createInitialGameState, getLegalMoves } from './rules';
import {
  ColorGroup,
  DifficultyMetrics,
  GameState,
  HintResult,
  LevelData,
  SolverResult,
} from './types';

export interface SolverOptions {
  maxStates?: number;
  timeoutMs?: number;
  /** If true, prefers lower peak-dock / match-completing moves first (Best-First Search). */
  preferOptimalDock?: boolean;
}

const COLOR_ORDER: ColorGroup[] = ['cyan', 'emerald', 'amber', 'orange', 'ruby', 'ivory'];

/**
 * Produces a compact canonical state key.
 * Two states with the same remaining vehicles, garage counts, and dock color counts
 * are mathematically equivalent in reachability.
 */
export function hashGameState(state: GameState): string {
  // Remaining board vehicle IDs (already kept in deterministic order, sort for total safety)
  const boardPart = state.boardVehicles.map((v) => v.id).sort().join(',');
  // Canonical dock color counts (0..2 per color)
  const counts: Record<ColorGroup, number> = {
    cyan: 0,
    emerald: 0,
    amber: 0,
    orange: 0,
    ruby: 0,
    ivory: 0,
  };
  for (const d of state.dock) {
    counts[d.color] += 1;
  }
  const dockPart = COLOR_ORDER.map((c) => counts[c]).join('');
  if (state.garages.length === 0) {
    return `${boardPart}|${dockPart}`;
  }
  const garagePart = state.garages.map((g) => g.remainingQueue.length).join(',');
  return `${boardPart}|${dockPart}|${garagePart}`;
}

/**
 * Fast deadlock pruning check:
 * Returns true if the state is guaranteed unsolvable (dead end).
 */
function isPrunableDeadEnd(state: GameState): boolean {
  if (state.status === 'lost_dock_full' || state.status === 'lost_gridlock') {
    return true;
  }
  if (state.status === 'won') {
    return false;
  }

  // Count distinct colors currently occupying the dock:
  // If dock has K slots used and every color currently in dock needs (3 - count) more vehicles,
  // check that enough vehicles of each docked color still exist on board + garages.
  const dockCounts = new Map<ColorGroup, number>();
  for (const d of state.dock) {
    dockCounts.set(d.color, (dockCounts.get(d.color) ?? 0) + 1);
  }
  const remainingCounts = new Map<ColorGroup, number>();
  for (const v of state.boardVehicles) {
    remainingCounts.set(v.color, (remainingCounts.get(v.color) ?? 0) + 1);
  }
  for (const g of state.garages) {
    for (const q of g.remainingQueue) {
      remainingCounts.set(q.color, (remainingCounts.get(q.color) ?? 0) + 1);
    }
  }
  for (const [color, inDock] of dockCounts.entries()) {
    const totalAvail = inDock + (remainingCounts.get(color) ?? 0);
    if (totalAvail % 3 !== 0 || totalAvail < 3) {
      return true;
    }
  }
  return false;
}

interface SearchNode {
  state: GameState;
  moves: string[];
  priority: number;
}

/** Minimal binary min-heap for fast A* / Best-First search without O(N log N) array re-sorts. */
class MinHeap<T extends { priority: number }> {
  private items: T[] = [];

  public get size(): number {
    return this.items.length;
  }

  public push(item: T): void {
    this.items.push(item);
    this.siftUp(this.items.length - 1);
  }

  public pop(): T | undefined {
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0 && last !== undefined) {
      this.items[0] = last;
      this.siftDown(0);
    }
    return top;
  }

  private siftUp(idx: number): void {
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.items[idx]!.priority < this.items[parent]!.priority) {
        const tmp = this.items[idx]!;
        this.items[idx] = this.items[parent]!;
        this.items[parent] = tmp;
        idx = parent;
      } else {
        break;
      }
    }
  }

  private siftDown(idx: number): void {
    const n = this.items.length;
    while (true) {
      let smallest = idx;
      const left = idx * 2 + 1;
      const right = idx * 2 + 2;
      if (left < n && this.items[left]!.priority < this.items[smallest]!.priority) {
        smallest = left;
      }
      if (right < n && this.items[right]!.priority < this.items[smallest]!.priority) {
        smallest = right;
      }
      if (smallest !== idx) {
        const tmp = this.items[idx]!;
        this.items[idx] = this.items[smallest]!;
        this.items[smallest] = tmp;
        idx = smallest;
      } else {
        break;
      }
    }
  }
}

function countRemainingVehicles(state: GameState): number {
  let total = state.boardVehicles.length;
  for (const g of state.garages) {
    total += g.remainingQueue.length;
  }
  return total;
}

/**
 * Solves any GameState (either fresh LevelData or mid-game state for Hint).
 */
export function solveFromState(initialState: GameState, options: SolverOptions = {}): SolverResult {
  const maxStates = options.maxStates ?? 80_000;
  const timeoutMs = options.timeoutMs ?? 2_500;
  const preferOptimalDock = options.preferOptimalDock ?? true;
  const startTime = performance.now();

  const totalVehicles = countRemainingVehicles(initialState) + initialState.dock.length;
  const colorSet = new Set<ColorGroup>();
  for (const v of initialState.boardVehicles) colorSet.add(v.color);
  for (const d of initialState.dock) colorSet.add(d.color);
  for (const g of initialState.garages) {
    for (const q of g.remainingQueue) colorSet.add(q.color);
  }
  const initialLegalMoves = getLegalMoves(initialState).length;

  const makeMetrics = (
    minPeakDockUsed: number,
    totalBranches: number,
    deadEndsPruned: number,
    statesExplored: number,
    tightDecisionSteps: number
  ): DifficultyMetrics => ({
    totalVehicles,
    colorCount: colorSet.size,
    obstacleCount: initialState.obstacles.length,
    initialLegalMoves,
    minPeakDockUsed,
    deadEndRatio: totalBranches > 0 ? Number((deadEndsPruned / totalBranches).toFixed(3)) : 0,
    avgBranchingFactor: statesExplored > 0 ? Number((totalBranches / statesExplored).toFixed(2)) : 0,
    tightDecisionSteps,
  });

  if (initialState.status === 'won') {
    return {
      status: 'solvable',
      solutionMoves: [],
      stepCount: 0,
      minPeakDockUsed: initialState.peakDockUsed,
      statesExplored: 1,
      deadEndsPruned: 0,
      elapsedMs: Number((performance.now() - startTime).toFixed(2)),
      metrics: makeMetrics(initialState.peakDockUsed, 0, 0, 1, 0),
    };
  }

  if (isPrunableDeadEnd(initialState)) {
    return {
      status: 'unsolvable',
      solutionMoves: [],
      stepCount: 0,
      minPeakDockUsed: initialState.peakDockUsed,
      statesExplored: 1,
      deadEndsPruned: 1,
      elapsedMs: Number((performance.now() - startTime).toFixed(2)),
      metrics: makeMetrics(initialState.peakDockUsed, 0, 1, 1, 0),
    };
  }

  // Map canonical state hash -> lowest peakDockUsed seen so far (allows improving peakDock!)
  const bestPeakSeen = new Map<string, number>();
  const heap = new MinHeap<SearchNode>();

  const rootHash = hashGameState(initialState);
  bestPeakSeen.set(rootHash, initialState.peakDockUsed);
  heap.push({
    state: initialState,
    moves: [],
    priority: initialState.peakDockUsed * 100 + countRemainingVehicles(initialState),
  });

  let statesExplored = 0;
  let deadEndsPruned = 0;
  let totalBranches = 0;

  while (heap.size > 0) {
    if (statesExplored >= maxStates || performance.now() - startTime > timeoutMs) {
      return {
        status: 'timeout',
        solutionMoves: [],
        stepCount: 0,
        minPeakDockUsed: 0,
        statesExplored,
        deadEndsPruned,
        elapsedMs: Number((performance.now() - startTime).toFixed(2)),
        metrics: makeMetrics(0, totalBranches, deadEndsPruned, statesExplored, 0),
      };
    }

    const node = heap.pop()!;
    statesExplored++;

    const legalMoves = getLegalMoves(node.state);
    totalBranches += legalMoves.length;

    if (legalMoves.length === 0) {
      deadEndsPruned++;
      continue;
    }

    for (const vid of legalMoves) {
      const transition = applySelectVehicle(node.state, vid);
      if (!transition.moved) continue;
      const next = transition.nextState;

      if (next.status === 'won') {
        const solutionMoves = [...node.moves, vid];
        // Measure tight decision steps along the winning path
        const tightSteps = measureTightDecisionSteps(initialState, solutionMoves);
        return {
          status: 'solvable',
          solutionMoves,
          stepCount: solutionMoves.length,
          minPeakDockUsed: next.peakDockUsed,
          statesExplored,
          deadEndsPruned,
          elapsedMs: Number((performance.now() - startTime).toFixed(2)),
          metrics: makeMetrics(next.peakDockUsed, totalBranches, deadEndsPruned, statesExplored, tightSteps),
        };
      }

      if (isPrunableDeadEnd(next)) {
        deadEndsPruned++;
        continue;
      }

      const h = hashGameState(next);
      const prevBestPeak = bestPeakSeen.get(h);
      if (prevBestPeak !== undefined && prevBestPeak <= next.peakDockUsed) {
        continue;
      }
      bestPeakSeen.set(h, next.peakDockUsed);

      const rem = countRemainingVehicles(next);
      // Priority: prefer low peakDockUsed, then fewer occupied dock slots, then deeper progress (smaller rem)
      const priority = preferOptimalDock
        ? next.peakDockUsed * 1000 + next.dock.length * 40 + rem * 12
        : rem * 20 + next.dock.length * 10;

      heap.push({
        state: next,
        moves: [...node.moves, vid],
        priority,
      });
    }
  }

  return {
    status: 'unsolvable',
    solutionMoves: [],
    stepCount: 0,
    minPeakDockUsed: 0,
    statesExplored,
    deadEndsPruned,
    elapsedMs: Number((performance.now() - startTime).toFixed(2)),
    metrics: makeMetrics(0, totalBranches, deadEndsPruned, statesExplored, 0),
  };
}

/** Counts how many steps along a solution had high order constraint (<= 2 legal moves or immediate dock risk). */
function measureTightDecisionSteps(initialState: GameState, solutionMoves: string[]): number {
  let state = initialState;
  let tight = 0;
  for (const vid of solutionMoves) {
    const legal = getLegalMoves(state);
    if (legal.length <= 2 || state.dock.length >= state.dockCapacity - 2) {
      tight++;
    }
    const res = applySelectVehicle(state, vid);
    state = res.nextState;
  }
  return tight;
}

/** Convenience wrapper to solve directly from LevelData JSON. */
export function solveLevel(level: LevelData, options?: SolverOptions): SolverResult {
  const initialState = createInitialGameState(level);
  return solveFromState(initialState, options);
}

/**
 * In-Game Hint powered directly by the Puzzle Solver (Rule A2.1):
 * - Finds a winning move from the current state (never auto-executes).
 * - If current state is unsolvable, explicitly advises Undo or Restart.
 * - Information safety: because `revealEligibleMysteries` reveals every unblocked vehicle
 *   before it can be selected, any legal move returned is already visible to the player!
 */
export function findHintForState(state: GameState, options?: SolverOptions): HintResult {
  if (state.status !== 'playing') {
    return {
      kind: 'already_finished',
      reason: 'Màn chơi đã kết thúc.',
    };
  }

  const result = solveFromState(state, {
    maxStates: options?.maxStates ?? 40_000,
    timeoutMs: options?.timeoutMs ?? 1_500,
    preferOptimalDock: true,
  });

  if (result.status === 'solvable' && result.solutionMoves.length > 0) {
    const nextMoveId = result.solutionMoves[0]!;
    return {
      kind: 'move',
      vehicleId: nextMoveId,
      reason: `Gợi ý di chuyển xe ${nextMoveId} (tìm thấy lời giải ${result.stepCount} bước, đỉnh khay ${result.minPeakDockUsed}/${state.dockCapacity}).`,
    };
  }

  if (result.status === 'unsolvable') {
    return {
      kind: 'suggest_undo_or_restart',
      reason: 'Trạng thái hiện tại không còn đường thắng — hãy bấm Hoàn tác (Undo) hoặc Chơi lại!',
    };
  }

  return {
    kind: 'suggest_undo_or_restart',
    reason: 'Không tìm thấy đường đi an toàn trong thời gian giới hạn — hãy thử Hoàn tác (Undo) hoặc Chơi lại.',
  };
}
