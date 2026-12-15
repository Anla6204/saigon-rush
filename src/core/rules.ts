/**
 * SAIGON RUSH — Pure Deterministic Game Rules
 * Single source of truth used identically by GameEngine AND PuzzleSolver.
 */

import {
  DIRECTION_DELTA,
  DockedVehicle,
  ExitCheckResult,
  GameEvent,
  GameState,
  GridCoord,
  LevelData,
  RuntimeGarage,
  RuntimeVehicle,
  VEHICLE_DEFAULT_LENGTH,
  VehicleData,
  VehicleLength,
} from './types';

export interface OccupancyCell {
  id: string;
  kind: 'vehicle' | 'obstacle' | 'garage';
}

export function resolveVehicleLength(v: Pick<VehicleData, 'type' | 'length'>): VehicleLength {
  return v.length ?? VEHICLE_DEFAULT_LENGTH[v.type];
}

/**
 * Returns every grid cell occupied by a vehicle.
 * Cell index 0 is the tail `(x, y)`; cell index `length - 1` is the front nose.
 */
export function getVehicleCells(v: Pick<RuntimeVehicle, 'x' | 'y' | 'direction' | 'length'>): GridCoord[] {
  const delta = DIRECTION_DELTA[v.direction];
  const cells: GridCoord[] = [];
  for (let i = 0; i < v.length; i++) {
    cells.push({
      x: v.x + delta.x * i,
      y: v.y + delta.y * i,
    });
  }
  return cells;
}

export function getObstacleCells(obs: { x: number; y: number; width?: number; height?: number }): GridCoord[] {
  const w = obs.width ?? 1;
  const h = obs.height ?? 1;
  const cells: GridCoord[] = [];
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      cells.push({ x: obs.x + dx, y: obs.y + dy });
    }
  }
  return cells;
}

export function cellKey(x: number, y: number): string {
  return `${x},${y}`;
}

/** Builds a fast lookup map of all occupied tiles on the board. */
export function buildOccupancyMap(state: Pick<GameState, 'boardVehicles' | 'obstacles' | 'garages'>): Map<string, OccupancyCell> {
  const map = new Map<string, OccupancyCell>();
  for (const obs of state.obstacles) {
    for (const c of getObstacleCells(obs)) {
      map.set(cellKey(c.x, c.y), { id: obs.id, kind: 'obstacle' });
    }
  }
  for (const g of state.garages) {
    map.set(cellKey(g.x, g.y), { id: g.id, kind: 'garage' });
  }
  for (const v of state.boardVehicles) {
    for (const c of getVehicleCells(v)) {
      map.set(cellKey(c.x, c.y), { id: v.id, kind: 'vehicle' });
    }
  }
  return map;
}

/**
 * Ray-to-Exit 1-Direction Validation:
 * Traces straight ahead from the vehicle's nose along `vehicle.direction` until leaving the grid.
 * Returns `canExit: true` iff ZERO other vehicles, obstacles, or garages block the ray.
 */
export function checkVehicleExitPath(
  state: Pick<GameState, 'gridWidth' | 'gridHeight' | 'boardVehicles' | 'obstacles' | 'garages'>,
  vehicle: RuntimeVehicle,
  occupancy?: Map<string, OccupancyCell>
): ExitCheckResult {
  const occ = occupancy ?? buildOccupancyMap(state);
  const delta = DIRECTION_DELTA[vehicle.direction];
  // Start one tile ahead of the vehicle's front nose
  let cx = vehicle.x + delta.x * vehicle.length;
  let cy = vehicle.y + delta.y * vehicle.length;
  let clearSteps = 0;

  while (cx >= 0 && cx < state.gridWidth && cy >= 0 && cy < state.gridHeight) {
    const hit = occ.get(cellKey(cx, cy));
    if (hit && hit.id !== vehicle.id) {
      return {
        canExit: false,
        clearStepsAhead: clearSteps,
        blockerId: hit.id,
        blockerKind: hit.kind,
      };
    }
    clearSteps++;
    cx += delta.x;
    cy += delta.y;
  }

  return {
    canExit: true,
    clearStepsAhead: clearSteps,
    blockerId: null,
    blockerKind: null,
  };
}

/** Returns IDs of all currently exitable vehicles on the board. */
export function getLegalMoves(state: GameState): string[] {
  if (state.status !== 'playing') return [];
  const occ = buildOccupancyMap(state);
  const moves: string[] = [];
  for (const v of state.boardVehicles) {
    if (checkVehicleExitPath(state, v, occ).canExit) {
      moves.push(v.id);
    }
  }
  return moves;
}

/**
 * Deterministic Mystery Reveal Rule:
 * Any tarp-covered Mystery vehicle automatically reveals its true color as soon as
 * its exit path is clear (so players NEVER have to gamble blindly before selecting it,
 * and Hint never leaks hidden info!).
 */
export function revealEligibleMysteries(state: GameState): string[] {
  const occ = buildOccupancyMap(state);
  const revealed: string[] = [];
  for (const v of state.boardVehicles) {
    if (v.isMysteryHidden && checkVehicleExitPath(state, v, occ).canExit) {
      v.isMysteryHidden = false;
      revealed.push(v.id);
    }
  }
  return revealed;
}

/**
 * Deterministic Garage Spawning:
 * If a garage has queued vehicles and the exit cells immediately in front of the garage
 * (enough for the next vehicle's length) are empty and in-bounds, spawn it onto the board.
 */
export function trySpawnFromGarages(state: GameState): Array<{ garageId: string; vehicle: RuntimeVehicle }> {
  const spawned: Array<{ garageId: string; vehicle: RuntimeVehicle }> = [];
  if (state.garages.length === 0) return spawned;

  const occ = buildOccupancyMap(state);
  for (const g of state.garages) {
    if (g.remainingQueue.length === 0) continue;
    const nextSpec = g.remainingQueue[0]!;
    const delta = DIRECTION_DELTA[g.direction];
    const startX = g.x + delta.x;
    const startY = g.y + delta.y;

    // Check every cell required for this spawned vehicle
    let canFit = true;
    for (let i = 0; i < nextSpec.length; i++) {
      const tx = startX + delta.x * i;
      const ty = startY + delta.y * i;
      if (tx < 0 || tx >= state.gridWidth || ty < 0 || ty >= state.gridHeight) {
        canFit = false;
        break;
      }
      if (occ.has(cellKey(tx, ty))) {
        canFit = false;
        break;
      }
    }

    if (canFit) {
      g.remainingQueue.shift();
      const newVehicle: RuntimeVehicle = {
        id: nextSpec.id,
        type: nextSpec.type,
        color: nextSpec.color,
        x: startX,
        y: startY,
        direction: g.direction,
        length: nextSpec.length,
        isMysteryHidden: false,
      };
      state.boardVehicles.push(newVehicle);
      for (const c of getVehicleCells(newVehicle)) {
        occ.set(cellKey(c.x, c.y), { id: newVehicle.id, kind: 'vehicle' });
      }
      spawned.push({ garageId: g.id, vehicle: newVehicle });
    }
  }

  return spawned;
}

/** Deep-clones a GameState cleanly (pure plain objects, fast & zero shared references). */
export function cloneGameState(state: GameState): GameState {
  return {
    levelId: state.levelId,
    gridWidth: state.gridWidth,
    gridHeight: state.gridHeight,
    dockCapacity: state.dockCapacity,
    maxUndos: state.maxUndos,
    undosUsed: state.undosUsed,
    movesCount: state.movesCount,
    comboCount: state.comboCount,
    peakDockUsed: state.peakDockUsed,
    status: state.status,
    boardVehicles: state.boardVehicles.map((v) => ({ ...v })),
    dock: state.dock.map((d) => ({ ...d })),
    obstacles: state.obstacles.map((o) => ({ ...o })),
    garages: state.garages.map((g) => ({
      ...g,
      remainingQueue: g.remainingQueue.map((q) => ({ ...q })),
    })),
  };
}

/** Creates the canonical initial GameState from a validated LevelData JSON object. */
export function createInitialGameState(level: LevelData): GameState {
  const garages: RuntimeGarage[] = (level.garages ?? []).map((g) => ({
    id: g.id,
    x: g.x,
    y: g.y,
    direction: g.direction,
    remainingQueue: g.queue.map((q) => ({
      id: q.id,
      type: q.type,
      color: q.color,
      length: resolveVehicleLength(q),
    })),
  }));

  const state: GameState = {
    levelId: level.id,
    gridWidth: level.gridWidth,
    gridHeight: level.gridHeight,
    dockCapacity: level.dockCapacity,
    maxUndos: level.maxUndos,
    undosUsed: 0,
    movesCount: 0,
    comboCount: 0,
    peakDockUsed: 0,
    status: 'playing',
    boardVehicles: level.vehicles.map((v) => ({
      id: v.id,
      type: v.type,
      color: v.color,
      x: v.x,
      y: v.y,
      direction: v.direction,
      length: resolveVehicleLength(v),
      isMysteryHidden: Boolean(v.mystery),
    })),
    dock: [],
    obstacles: level.obstacles.map((o) => ({ ...o })),
    garages,
  };

  // Reveal any Mystery vehicles that start already unblocked
  revealEligibleMysteries(state);
  // Check initial gridlock edge case (e.g. broken custom level in Puzzle Lab)
  evaluateOutcomeInPlace(state);
  return state;
}

/**
 * Inserts a vehicle into the 7-slot Holding Dock with Auto-Grouping:
 * places it right after the last existing vehicle of the same `color` (or at the end).
 */
export function insertIntoDockAutoGroup(dock: DockedVehicle[], item: DockedVehicle): number {
  let lastSameColorIdx = -1;
  for (let i = 0; i < dock.length; i++) {
    if (dock[i]!.color === item.color) {
      lastSameColorIdx = i;
    }
  }
  const insertIndex = lastSameColorIdx >= 0 ? lastSameColorIdx + 1 : dock.length;
  dock.splice(insertIndex, 0, item);
  return insertIndex;
}

/**
 * Checks if any color has >= 3 vehicles in the dock; if so, removes 3 of them
 * and returns the cleared trio. Runs BEFORE dock-full defeat check (7th-slot clutch rule!).
 */
export function resolveMatch3InDock(dock: DockedVehicle[]): { color: DockedVehicle['color']; cleared: DockedVehicle[] } | null {
  const counts = new Map<DockedVehicle['color'], number>();
  for (const item of dock) {
    counts.set(item.color, (counts.get(item.color) ?? 0) + 1);
  }
  for (const [color, count] of counts.entries()) {
    if (count >= 3) {
      const cleared: DockedVehicle[] = [];
      for (let i = 0; i < dock.length && cleared.length < 3; ) {
        if (dock[i]!.color === color) {
          cleared.push(dock.splice(i, 1)[0]!);
        } else {
          i++;
        }
      }
      return { color, cleared };
    }
  }
  return null;
}

function hasRemainingGarageVehicles(state: GameState): boolean {
  return state.garages.some((g) => g.remainingQueue.length > 0);
}

/** Updates `state.status` strictly according to confirmed rules A1.6 & A1.8. */
export function evaluateOutcomeInPlace(state: GameState): void {
  if (state.boardVehicles.length === 0 && !hasRemainingGarageVehicles(state) && state.dock.length === 0) {
    state.status = 'won';
    return;
  }

  // Dock full check happens AFTER match-3 resolution!
  if (state.dock.length >= state.dockCapacity) {
    state.status = 'lost_dock_full';
    return;
  }

  // Gridlock deadlock check: still vehicles on board, dock has space, yet ZERO vehicles can exit
  if (state.boardVehicles.length > 0) {
    const occ = buildOccupancyMap(state);
    let anyExit = false;
    for (const v of state.boardVehicles) {
      if (checkVehicleExitPath(state, v, occ).canExit) {
        anyExit = true;
        break;
      }
    }
    if (!anyExit) {
      state.status = 'lost_gridlock';
      return;
    }
  }

  state.status = 'playing';
}

export interface MoveTransitionResult {
  moved: boolean;
  nextState: GameState;
  events: GameEvent[];
  matchedVehicles: DockedVehicle[];
}

/**
 * Pure state transition for selecting a vehicle by ID.
 * Never mutates the input `state`. Emits ordered domain events for the Renderer/Audio layers.
 */
export function applySelectVehicle(state: GameState, vehicleId: string): MoveTransitionResult {
  if (state.status !== 'playing') {
    return { moved: false, nextState: state, events: [], matchedVehicles: [] };
  }

  const idx = state.boardVehicles.findIndex((v) => v.id === vehicleId);
  if (idx === -1) {
    return { moved: false, nextState: state, events: [], matchedVehicles: [] };
  }

  const vehicle = state.boardVehicles[idx]!;
  const exitCheck = checkVehicleExitPath(state, vehicle);

  if (!exitCheck.canExit) {
    return {
      moved: false,
      nextState: state,
      events: [
        {
          type: 'VEHICLE_BLOCKED',
          vehicleId: vehicle.id,
          blockerId: exitCheck.blockerId,
          blockerKind: exitCheck.blockerKind,
          clearStepsAhead: exitCheck.clearStepsAhead,
        },
      ],
      matchedVehicles: [],
    };
  }

  // Valid move! Clone state cleanly and apply deterministic transition
  const next = cloneGameState(state);
  const [removed] = next.boardVehicles.splice(idx, 1);
  const movedVehicle = removed!;
  next.movesCount += 1;

  const dockedItem: DockedVehicle = {
    id: movedVehicle.id,
    type: movedVehicle.type,
    color: movedVehicle.color,
    length: movedVehicle.length,
    originX: movedVehicle.x,
    originY: movedVehicle.y,
    originDirection: movedVehicle.direction,
    wasMystery: movedVehicle.isMysteryHidden,
  };

  const dockIndex = insertIntoDockAutoGroup(next.dock, dockedItem);
  // Track peak dock occupancy right when the car arrives (before match clears)
  if (next.dock.length > next.peakDockUsed) {
    next.peakDockUsed = next.dock.length;
  }

  const events: GameEvent[] = [
    {
      type: 'VEHICLE_EXITED',
      vehicle: movedVehicle,
      dockIndex,
      exitCellsCount: exitCheck.clearStepsAhead + movedVehicle.length,
    },
    {
      type: 'DOCK_UPDATED',
      dock: next.dock.map((d) => ({ ...d })),
    },
  ];

  // CRITICAL RULE A1.6: Resolve Match-3 BEFORE checking dock overflow!
  const match = resolveMatch3InDock(next.dock);
  let matchedVehicles: DockedVehicle[] = [];
  if (match) {
    next.comboCount += 1;
    matchedVehicles = match.cleared;
    events.push({
      type: 'MATCH_CLEARED',
      color: match.color,
      vehicles: match.cleared,
      comboCount: next.comboCount,
    });
    events.push({
      type: 'DOCK_UPDATED',
      dock: next.dock.map((d) => ({ ...d })),
    });
  } else {
    next.comboCount = 0;
  }

  // Deterministic Garage spawns if exit tile just cleared
  const spawned = trySpawnFromGarages(next);
  for (const s of spawned) {
    events.push({
      type: 'GARAGE_SPAWNED',
      garageId: s.garageId,
      vehicle: s.vehicle,
    });
  }

  // Deterministic Mystery Vehicle reveals for newly unblocked vehicles
  const revealedIds = revealEligibleMysteries(next);
  if (revealedIds.length > 0) {
    events.push({
      type: 'MYSTERY_REVEALED',
      vehicleIds: revealedIds,
    });
  }

  // Evaluate Win / Lose
  evaluateOutcomeInPlace(next);
  if (next.status === 'won') {
    events.push({
      type: 'LEVEL_WON',
      movesCount: next.movesCount,
      peakDockUsed: next.peakDockUsed,
      undosUsed: next.undosUsed,
    });
  } else if (next.status === 'lost_dock_full' || next.status === 'lost_gridlock') {
    events.push({
      type: 'LEVEL_LOST',
      reason: next.status,
    });
  }

  return {
    moved: true,
    nextState: next,
    events,
    matchedVehicles,
  };
}
