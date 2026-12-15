import {
  DIRECTION_DELTA,
  GameEngine,
  solveLevel,
  getObstacleCells,
  getVehicleCells,
  resolveVehicleLength,
  validateLevelData,
  type Direction,
  type LevelData,
  type VehicleData,
  type ObstacleData,
} from '../core';

export const directions: Direction[] = ['N', 'E', 'S', 'W'];
export type Piece = VehicleData | ObstacleData;
export function cells(piece: Piece) {
  return 'color' in piece
    ? getVehicleCells({ ...piece, length: resolveVehicleLength(piece) })
    : getObstacleCells(piece);
}
export function canPlace(level: LevelData, piece: Piece) {
  const occupied = new Set(
    [...level.vehicles, ...level.obstacles]
      .filter((v) => v.id !== piece.id)
      .flatMap(cells)
      .map((p) => p.y * level.gridWidth + p.x),
  );
  for (const garage of level.garages ?? []) occupied.add(garage.y * level.gridWidth + garage.x);
  return cells(piece).every(
    ({ x, y }) =>
      x >= 0 && y >= 0 && x < level.gridWidth && y < level.gridHeight && !occupied.has(y * level.gridWidth + x),
  );
}

// Place one colour group at a time in reverse. Each placement has a clear
// path through the pieces already laid down, so the reverse order is a witness.
export function arrange(level: LevelData, random = Math.random) {
  if (level.garages?.length || !validateLevelData(level).valid) return null;
  const order = [...level.vehicles].sort(
    (a, b) => a.color.localeCompare(b.color) || resolveVehicleLength(b) - resolveVehicleLength(a),
  );
  return placeInReverse(level, order, random);
}

export function placeInReverse(level: LevelData, order: VehicleData[], random: () => number, targetBlocked?: number) {
  const { gridWidth: w, gridHeight: h } = level;
  const fixed = order.filter((v) => v.locked);
  for (let attempt = 0; attempt < 32; attempt++) {
    const taken = new Set([...level.obstacles, ...fixed].flatMap(cells).map((p) => p.y * w + p.x));
    const placed: VehicleData[] = [];
    // Each open ray represents an earlier placement that can still exit immediately.
    let rays: Set<number>[] = [];
    for (const v of order) {
      if (v.locked) {
        placed.push(v);
        continue;
      }
      const len = resolveVehicleLength(v);
      let best: VehicleData | undefined;
      let score = -1;
      let bestRay = new Set<number>();
      const wantBlock = targetBlocked !== undefined && placed.length - rays.length < targetBlocked;
      // Walk inwards from each edge. Stop at the first occupied cell.
      for (const direction of directions) {
        const { x: dx, y: dy } = DIRECTION_DELTA[direction];
        for (let lane = 0; lane < (dx ? h : w); lane++) {
          let x = dx ? (dx > 0 ? w - 1 : 0) : lane,
            y = dy ? (dy > 0 ? h - 1 : 0) : lane;
          for (let i = 1; x >= 0 && x < w && y >= 0 && y < h && !taken.has(y * w + x); i++, x -= dx, y -= dy) {
            if (i < len) continue;
            const tail = y * w + x,
              stride = dy * w + dx;
            const cuts =
              targetBlocked !== undefined &&
              rays.some(
                (ray) =>
                  ray.has(tail) || (len > 1 && ray.has(tail + stride)) || (len > 2 && ray.has(tail + 2 * stride)),
              );
            const depthWeight = targetBlocked === undefined ? 0.08 : wantBlock ? 0.16 : -0.22;
            const rank =
              4 + random() + (i - len) * depthWeight + (targetBlocked !== undefined && cuts === wantBlock ? 4 : 0);
            if (rank > score) {
              best = { ...v, x, y, direction };
              if (targetBlocked !== undefined) {
                bestRay = new Set();
                for (let k = len; k < i; k++) bestRay.add(tail + k * stride);
              }
              score = rank;
            }
          }
        }
      }
      if (!best) break;
      placed.push(best);
      for (const p of cells(best)) taken.add(p.y * w + p.x);
      if (targetBlocked !== undefined) {
        rays = rays.filter((ray) => !Array.from(ray).some((cell) => taken.has(cell)));
        rays.push(bestRay);
      }
    }
    if (placed.length !== order.length) continue;
    const result = { ...level, vehicles: placed };
    if (!validateLevelData(result).valid) continue;
    const game = new GameEngine(result);
    const moves = placed.map((v) => v.id).reverse();
    if (moves.every((id) => game.selectVehicle(id).moved) && game.getState().status === 'won')
      return { level: result, moves, peak: game.getState().peakDockUsed };
    // A fixed car can have to exit earlier or later than its colour group.
    if (fixed.length) {
      const solved = solveLevel(result, { maxStates: 3500, timeoutMs: 120 });
      if (solved.status === 'solvable')
        return { level: result, moves: solved.solutionMoves, peak: solved.minPeakDockUsed };
      if (attempt >= 2) return null;
    }
  }
  return null;
}
