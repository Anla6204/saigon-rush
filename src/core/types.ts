/**
 * SAIGON RUSH — Pure TypeScript Core Domain Types
 * ZERO dependency on Three.js, WebGL, DOM, or GSAP.
 * Shared as the single source of truth by both Runtime Gameplay and Puzzle Solver.
 */

export type Direction = 'N' | 'S' | 'E' | 'W';

export type VehicleType =
  | 'motorbike'     // 1x1 — Xe máy công nghệ (GrabBike / Be / Go)
  | 'delivery_bike' // 1x1 — Xe giao hàng / xe ba gác nhỏ
  | 'taxi'          // 1x2 — Taxi điện Việt Nam (Xanh SG / Mai Xanh / Vina SG)
  | 'pickup_truck'  // 1x2 — Xe tải nhẹ / bán tải giao hàng
  | 'city_bus';     // 1x3 — Xe buýt TP.HCM

export type VehicleLength = 1 | 2 | 3;

export type ColorGroup =
  | 'cyan'    // Xanh Ngọc (Xanh SG — inspired by Xanh SM)
  | 'emerald' // Xanh Lá (Sài Gòn Go — inspired by Mai Linh / Grab)
  | 'amber'   // Vàng Nghệ (Be SG)
  | 'orange'  // Cam San Hô (Ship Sài Gòn)
  | 'ruby'    // Đỏ Đô (Chợ Lớn Express)
  | 'ivory';  // Trắng Sọc Đỏ-Xanh (Vina SG — inspired by Vinasun)

export type ObstacleType =
  | 'barrier'      // Rào chắn công trình (lô cốt vàng-đen)
  | 'divider'      // Dải phân cách
  | 'banhmi_cart'  // Xe bánh mì đang đỗ
  | 'planter'      // Bồn cây xanh vỉa hè
  | 'roadwork'     // Khu vực sửa chữa đường
  | 'cones';       // Cọc tiêu giao thông

export type LightingTheme =
  | 'morning'      // Level 1 — Hẻm Nhỏ Buổi Sáng
  | 'market'       // Level 2 — Chợ Sáng
  | 'cafe'         // Level 3 — Phố Cà Phê
  | 'downtown'     // Level 4 — Trung Tâm Thành Phố
  | 'sunset';      // Level 5 — Sài Gòn Giờ Cao Điểm

export interface GridCoord {
  x: number;
  y: number;
}

export interface VehicleData {
  /** Editor-only pin, ignored by game rules. */
  locked?: boolean;
  id: string;
  type: VehicleType;
  color: ColorGroup;
  /** Front-most or anchor grid cell (x: 0..width-1, y: 0..height-1).
   *  Convention: (x, y) is the REAR/TAIL anchor; vehicle extends forward along `direction`
   *  for `length` cells, so front nose is at (x + dx*(length-1), y + dy*(length-1)).
   */
  x: number;
  y: number;
  direction: Direction;
  /** Optional explicit override; if omitted, derived from `type` (1, 2, or 3). */
  length?: VehicleLength;
  /** Optional Mystery Vehicle (tarp-covered until it becomes unblocked/exitable!). */
  mystery?: boolean;
}

export interface ObstacleData {
  /** Editor-only pin, ignored by game rules. */
  locked?: boolean;
  id: string;
  type: ObstacleType;
  x: number;
  y: number;
  width?: number;
  height?: number;
}

export const MAX_GARAGE_CARS = 5;

/** Deterministic Garage: spawns queued vehicles one-by-one when the exit tile is vacated. */
export interface GarageData {
  id: string;
  x: number;
  y: number;
  direction: Direction;
  queue: Array<{
    id: string;
    type: VehicleType;
    color: ColorGroup;
    length?: VehicleLength;
  }>;
}

export interface LevelData {
  id: string;
  order: number;
  name: string;
  subtitle: string;
  theme: LightingTheme;
  gridWidth: number;
  gridHeight: number;
  dockCapacity: number;
  maxUndos: number;
  parPeakDock?: number;
  tutorialHint?: string;
  vehicles: VehicleData[];
  obstacles: ObstacleData[];
  garages?: GarageData[];
}

export interface LevelManifestEntry {
  labKey?: string;
  score?: number;
  id: string;
  file: string;
  name: string;
  subtitle: string;
  theme: LightingTheme;
}

export interface LevelManifest {
  version: number;
  levels: LevelManifestEntry[];
}

export interface RuntimeVehicle {
  id: string;
  type: VehicleType;
  color: ColorGroup;
  x: number;
  y: number;
  direction: Direction;
  length: VehicleLength;
  /** True while still hidden under tarp; automatically becomes false once exit path clears. */
  isMysteryHidden: boolean;
}

export interface DockedVehicle {
  id: string;
  type: VehicleType;
  color: ColorGroup;
  length: VehicleLength;
  /** Original grid position & direction (for accurate Undo reverse animation!). */
  originX: number;
  originY: number;
  originDirection: Direction;
  wasMystery: boolean;
}

export interface RuntimeGarage {
  id: string;
  x: number;
  y: number;
  direction: Direction;
  remainingQueue: Array<{
    id: string;
    type: VehicleType;
    color: ColorGroup;
    length: VehicleLength;
  }>;
}

export type GameStatus = 'playing' | 'won' | 'lost_dock_full' | 'lost_gridlock';

export interface GameState {
  levelId: string;
  gridWidth: number;
  gridHeight: number;
  dockCapacity: number;
  maxUndos: number;
  undosUsed: number;
  movesCount: number;
  comboCount: number;
  peakDockUsed: number;
  status: GameStatus;
  boardVehicles: RuntimeVehicle[];
  dock: DockedVehicle[];
  obstacles: ObstacleData[];
  garages: RuntimeGarage[];
}

export interface ExitCheckResult {
  canExit: boolean;
  /** Number of empty cells ahead before leaving the grid (if unblocked) or before hitting blocker. */
  clearStepsAhead: number;
  blockerId: string | null;
  blockerKind: 'vehicle' | 'obstacle' | 'garage' | null;
}

export type GameEvent =
  | {
      type: 'VEHICLE_EXITED';
      vehicle: RuntimeVehicle;
      dockIndex: number;
      exitCellsCount: number;
    }
  | {
      type: 'VEHICLE_BLOCKED';
      vehicleId: string;
      blockerId: string | null;
      blockerKind: 'vehicle' | 'obstacle' | 'garage' | null;
      clearStepsAhead: number;
    }
  | {
      type: 'DOCK_UPDATED';
      dock: DockedVehicle[];
    }
  | {
      type: 'MATCH_CLEARED';
      color: ColorGroup;
      vehicles: DockedVehicle[];
      comboCount: number;
    }
  | {
      type: 'MYSTERY_REVEALED';
      vehicleIds: string[];
    }
  | {
      type: 'GARAGE_SPAWNED';
      garageId: string;
      vehicle: RuntimeVehicle;
    }
  | {
      type: 'UNDO_APPLIED';
      restoredState: GameState;
      revertedVehicleId: string | null;
      restoredMatchedVehicles: DockedVehicle[];
    }
  | {
      type: 'LEVEL_WON';
      movesCount: number;
      peakDockUsed: number;
      undosUsed: number;
    }
  | {
      type: 'LEVEL_LOST';
      reason: 'lost_dock_full' | 'lost_gridlock';
    };

export interface ValidationIssue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

export type SolverStatus = 'solvable' | 'unsolvable' | 'timeout';

export interface DifficultyMetrics {
  totalVehicles: number;
  colorCount: number;
  obstacleCount: number;
  initialLegalMoves: number;
  /** Minimum possible peak dock slots used along the best solution (1..7). */
  minPeakDockUsed: number;
  /** Fraction of sampled/explored branches that hit dead ends (0..1). */
  deadEndRatio: number;
  /** Average branching factor (legal moves per explored state). */
  avgBranchingFactor: number;
  /** Number of steps along the optimal solution where <=2 moves were safe/available. */
  tightDecisionSteps: number;
}

export interface SolverResult {
  status: SolverStatus;
  solutionMoves: string[];
  stepCount: number;
  minPeakDockUsed: number;
  statesExplored: number;
  deadEndsPruned: number;
  elapsedMs: number;
  metrics: DifficultyMetrics;
}

export interface HintResult {
  kind: 'move' | 'suggest_undo_or_restart' | 'already_finished';
  vehicleId?: string;
  reason: string;
}

export const VEHICLE_DEFAULT_LENGTH: Record<VehicleType, VehicleLength> = {
  motorbike: 1,
  delivery_bike: 1,
  taxi: 2,
  pickup_truck: 2,
  city_bus: 3,
};

export const DIRECTION_DELTA: Record<Direction, GridCoord> = {
  N: { x: 0, y: -1 },
  S: { x: 0, y: 1 },
  E: { x: 1, y: 0 },
  W: { x: -1, y: 0 },
};
