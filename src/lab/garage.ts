import {
  DIRECTION_DELTA,
  MAX_GARAGE_CARS,
  solveLevel,
  validateLevelData,
  createInitialGameState,
  checkVehicleExitPath,
  resolveVehicleLength,
  type Direction,
  type GarageData,
  type LevelData,
} from '../core';
import { cells, canPlace, directions } from './layout';

export interface GaragePlacement {
  base: LevelData;
  garage: Pick<GarageData, 'id' | 'queue'>;
  cell?: { x: number; y: number };
  direction?: Direction;
}

export function garageLimit(level: LevelData) {
  return Math.max(
    0,
    Math.min(
      MAX_GARAGE_CARS,
      level.vehicles.length - 1,
      level.vehicles.filter((v) => !v.locked && !v.mystery).length,
    ),
  );
}

export function prepareGarage(
  level: LevelData,
  ids: readonly string[],
  previous?: GarageData,
): GaragePlacement | null {
  if (
    level.garages?.length ||
    ids.length < 1 ||
    ids.length > garageLimit(level) ||
    new Set(ids).size !== ids.length
  )
    return null;
  const queue: GarageData['queue'] = [];
  for (const id of ids) {
    const v = level.vehicles.find((v) => v.id === id);
    if (!v || v.locked || v.mystery) return null;
    queue.push({ id, type: v.type, color: v.color, length: v.length });
  }
  const vehicles = level.vehicles.filter((v) => !ids.includes(v.id));
  if (!vehicles.length) return null;
  let id = previous?.id ?? 'garage';
  while ([...level.vehicles, ...level.obstacles].some((v) => v.id === id)) id += '-1';
  const placement: GaragePlacement = { base: { ...level, vehicles }, garage: { id, queue } };
  if (previous && garageDirections(placement, previous.x, previous.y).includes(previous.direction)) {
    placement.cell = { x: previous.x, y: previous.y };
    placement.direction = previous.direction;
  }
  return placement;
}

// A vehicle may temporarily block the door. A fixed obstacle anywhere in the lane traps every car.
export function garageDirections({ base, garage }: GaragePlacement, x: number, y: number) {
  const inside = (a: number, b: number) => a >= 0 && a < base.gridWidth && b >= 0 && b < base.gridHeight;
  const fixed = [...base.obstacles.flatMap(cells), ...(base.garages ?? [])];
  if (!inside(x, y) || [...fixed, ...base.vehicles.flatMap(cells)].some((c) => c.x === x && c.y === y)) return [];
  const length = Math.max(...garage.queue.map(resolveVehicleLength));
  return directions.filter((dir) => {
    const d = DIRECTION_DELTA[dir];
    if (!inside(x + d.x * length, y + d.y * length)) return false;
    for (let a = x + d.x, b = y + d.y; inside(a, b); a += d.x, b += d.y) {
      if (fixed.some((c) => c.x === a && c.y === b)) return false;
    }
    return true;
  });
}

export function garagePreview(p: GaragePlacement): LevelData | null {
  const { base, garage, cell, direction } = p;
  if (!cell || !direction || !garageDirections(p, cell.x, cell.y).includes(direction)) return null;
  return { ...base, garages: [...(base.garages ?? []), { ...garage, ...cell, direction }] };
}

export function addGarage(level: LevelData, count: number, random = Math.random) {
  if (level.garages?.length || !validateLevelData(level).valid) return null;
  const eligible = level.vehicles.filter((v) => !v.locked && !v.mystery);
  if (!Number.isInteger(count) || count < 1 || count > garageLimit(level)) return null;
  const w = level.gridWidth,
    h = level.gridHeight;
  const offset = Math.floor(random() * eligible.length);
  let tries = 0;
  for (let i = 0; i < Math.min(eligible.length, 6); i++) {
    const chosen = Array.from({ length: count }, (_, j) => eligible[(i + offset + j) % eligible.length]!);
    const vehicles = level.vehicles.filter((v) => !chosen.includes(v));
    if (!vehicles.length) return null;
    const queue = chosen.map(({ id, type, color, length }) => ({ id, type, color, length }));
    const sites: GarageData[] = [];
    const occupied = new Set(vehicles.flatMap(cells).map((c) => c.y * w + c.x));
    let id = 'garage';
    while ([...level.vehicles, ...level.obstacles].some((v) => v.id === id)) id += '-1';
    for (const direction of directions) {
      const d = DIRECTION_DELTA[direction];
      for (let n = 0; n < (d.x ? h : w); n++) {
        const x = d.x ? (d.x > 0 ? 0 : w - 1) : n;
        const y = d.y ? (d.y > 0 ? 0 : h - 1) : n;
        if (occupied.has(y * w + x)) continue;
        const blocked = occupied.has((y + d.y) * w + x + d.x);
        if (blocked || vehicles.length <= 2) sites.push({ id, x, y, direction, queue });
      }
    }
    while (sites.length) {
      const garage = sites.splice(Math.floor(random() * sites.length), 1)[0]!;
      const candidate = { ...level, vehicles, garages: [garage] };
      if (!validateLevelData(candidate).valid) continue;
      const state = createInitialGameState(candidate);
      if (
        state.boardVehicles.some(
          (v) => vehicles.some((c) => c.id === v.id && c.mystery) && checkVehicleExitPath(state, v).canExit,
        )
      )
        continue;
      if (++tries > 8) return null;
      const result = solveLevel(candidate, { maxStates: 6000, timeoutMs: 180 });
      if (result.status === 'solvable')
        return {
          level: { ...candidate, parPeakDock: result.minPeakDockUsed },
          moves: result.solutionMoves,
          peak: result.minPeakDockUsed,
        };
    }
  }
  return null;
}

export function unpackGarage(level: LevelData, garage: GarageData) {
  const next = { ...level, vehicles: [...level.vehicles], garages: level.garages?.filter((g) => g !== garage) };
  for (const q of garage.queue) {
    let placed = false;
    for (const direction of [garage.direction, ...directions]) {
      for (let i = 0; i < level.gridWidth * level.gridHeight; i++) {
        const v = { ...q, direction, x: i % level.gridWidth, y: Math.floor(i / level.gridWidth) };
        if (!canPlace(next, v)) continue;
        next.vehicles.push(v);
        placed = true;
        break;
      }
      if (placed) break;
    }
    if (!placed) return null;
  }
  return next;
}
