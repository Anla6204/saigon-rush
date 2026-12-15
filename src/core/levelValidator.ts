/**
 * SAIGON RUSH — Level JSON Schema & Integrity Validator
 * Ensures custom levels (including Level 6 added via JSON or Puzzle Lab) are valid before playing/solving.
 */

import { cellKey, getObstacleCells, getVehicleCells, resolveVehicleLength } from './rules';
import {
  DIRECTION_DELTA,
  MAX_GARAGE_CARS,
  ColorGroup,
  Direction,
  LevelData,
  LightingTheme,
  ObstacleType,
  ValidationIssue,
  ValidationResult,
  VehicleType,
} from './types';

const VALID_DIRECTIONS = new Set<Direction>(['N', 'S', 'E', 'W']);
const VALID_VEHICLE_TYPES = new Set<VehicleType>([
  'motorbike',
  'delivery_bike',
  'taxi',
  'pickup_truck',
  'city_bus',
]);
const VALID_COLORS = new Set<ColorGroup>(['cyan', 'emerald', 'amber', 'orange', 'ruby', 'ivory']);
const VALID_OBSTACLES = new Set<ObstacleType>([
  'barrier',
  'divider',
  'banhmi_cart',
  'planter',
  'roadwork',
  'cones',
]);
const VALID_THEMES = new Set<LightingTheme>(['morning', 'market', 'cafe', 'downtown', 'sunset']);

export function validateLevelData(level: LevelData): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!level || typeof level !== 'object') {
    return {
      valid: false,
      issues: [{ severity: 'error', code: 'INVALID_OBJECT', message: 'Level data must be a JSON object.' }],
    };
  }

  if (!level.id || typeof level.id !== 'string') {
    issues.push({ severity: 'error', code: 'MISSING_ID', message: 'Level must have a non-empty string id.' });
  }
  if (!Number.isInteger(level.gridWidth) || level.gridWidth < 3 || level.gridWidth > 12) {
    issues.push({ severity: 'error', code: 'INVALID_GRID_WIDTH', message: 'gridWidth must be an integer between 3 and 12.' });
  }
  if (!Number.isInteger(level.gridHeight) || level.gridHeight < 3 || level.gridHeight > 12) {
    issues.push({ severity: 'error', code: 'INVALID_GRID_HEIGHT', message: 'gridHeight must be an integer between 3 and 12.' });
  }
  if (!Number.isInteger(level.dockCapacity) || level.dockCapacity < 3 || level.dockCapacity > 10) {
    issues.push({ severity: 'error', code: 'INVALID_DOCK_CAPACITY', message: 'dockCapacity must be between 3 and 10 (standard is 7).' });
  }
  if (!Number.isInteger(level.maxUndos) || level.maxUndos < 0 || level.maxUndos > 20) {
    issues.push({ severity: 'error', code: 'INVALID_MAX_UNDOS', message: 'maxUndos must be an integer between 0 and 20.' });
  }
  if (!VALID_THEMES.has(level.theme)) {
    issues.push({ severity: 'warning', code: 'UNKNOWN_THEME', message: `Unknown lighting theme "${String(level.theme)}".` });
  }

  const usedIds = new Set<string>();
  const occupiedCells = new Map<string, string>();
  const colorCounts = new Map<ColorGroup, number>();

  // Validate obstacles
  if (!Array.isArray(level.obstacles)) {
    issues.push({ severity: 'error', code: 'INVALID_OBSTACLES', message: 'obstacles must be an array.' });
  } else {
    for (const obs of level.obstacles) {
      if (!obs.id || usedIds.has(obs.id)) {
        issues.push({ severity: 'error', code: 'DUPLICATE_ID', message: `Obstacle id "${obs.id}" is missing or duplicated.` });
      }
      usedIds.add(obs.id);
      if (!VALID_OBSTACLES.has(obs.type)) {
        issues.push({ severity: 'error', code: 'INVALID_OBSTACLE_TYPE', message: `Obstacle "${obs.id}" has invalid type "${obs.type}".` });
      }
      for (const c of getObstacleCells(obs)) {
        if (c.x < 0 || c.x >= level.gridWidth || c.y < 0 || c.y >= level.gridHeight) {
          issues.push({ severity: 'error', code: 'OUT_OF_BOUNDS', message: `Obstacle "${obs.id}" extends out of grid bounds at (${c.x},${c.y}).` });
        } else {
          const k = cellKey(c.x, c.y);
          if (occupiedCells.has(k)) {
            issues.push({
              severity: 'error',
              code: 'CELL_OVERLAP',
              message: `Obstacle "${obs.id}" overlaps "${occupiedCells.get(k)}" at (${c.x},${c.y}).`,
            });
          } else {
            occupiedCells.set(k, obs.id);
          }
        }
      }
    }
  }

  // Validate garages
  if (level.garages !== undefined && !Array.isArray(level.garages)) {
    issues.push({severity:'error',code:'INVALID_GARAGE',message:'Danh sách gara không hợp lệ.'});
  } else if (level.garages) {
    for (const g of level.garages) {
      if (!g || !Array.isArray(g.queue) || !g.queue.length || !Number.isInteger(g.x) || !Number.isInteger(g.y)) {
        issues.push({severity:'error',code:'INVALID_GARAGE',message:'Gara cần vị trí hợp lệ và có xe chờ.'});
        continue;
      }
      if (g.queue.length > MAX_GARAGE_CARS) {
        issues.push({severity: 'error', code: 'GARAGE_CAPACITY', message: `Gara chứa tối đa ${MAX_GARAGE_CARS} xe.`});
      }
      if (!g.id || usedIds.has(g.id)) {
        issues.push({ severity: 'error', code: 'DUPLICATE_ID', message: `Garage id "${g.id}" is missing or duplicated.` });
      }
      usedIds.add(g.id);
      if (!VALID_DIRECTIONS.has(g.direction)) {
        issues.push({ severity: 'error', code: 'INVALID_DIRECTION', message: `Garage "${g.id}" has invalid direction "${g.direction}".` });
      }
      if (g.x < 0 || g.x >= level.gridWidth || g.y < 0 || g.y >= level.gridHeight) {
        issues.push({ severity: 'error', code: 'OUT_OF_BOUNDS', message: `Garage "${g.id}" is out of bounds.` });
      } else {
        const k = cellKey(g.x, g.y);
        if (occupiedCells.has(k)) {
          issues.push({ severity: 'error', code: 'CELL_OVERLAP', message: `Garage "${g.id}" overlaps "${occupiedCells.get(k)}" at (${g.x},${g.y}).` });
        } else {
          occupiedCells.set(k, g.id);
        }
      }
      for (const q of g.queue) {
        if (!q || (q.length !== undefined && ![1,2,3].includes(q.length))) {
          issues.push({severity:'error',code:'GARAGE_LENGTH',message:'Chiều dài xe trong gara không hợp lệ.'});
          continue;
        }
        if (VALID_DIRECTIONS.has(g.direction) && VALID_VEHICLE_TYPES.has(q.type)) {
          const d = DIRECTION_DELTA[g.direction];
          for (let i=1;i<=resolveVehicleLength(q);i++) {
            const x=g.x+d.x*i, y=g.y+d.y*i;
            if (x<0 || x>=level.gridWidth || y<0 || y>=level.gridHeight || occupiedCells.has(cellKey(x,y)) ||
                level.garages.some(other=>other && other.x===x && other.y===y)) {
              issues.push({severity:'error',code:'GARAGE_EXIT',message:'Không đủ chỗ cho xe ra cửa gara.'});
              break;
            }
          }
        }
        if (!q.id || usedIds.has(q.id)) {
          issues.push({ severity: 'error', code: 'DUPLICATE_ID', message: `Queued vehicle "${q.id}" has missing or duplicate id.` });
        }
        usedIds.add(q.id);
        if (!VALID_VEHICLE_TYPES.has(q.type)) {
          issues.push({ severity: 'error', code: 'INVALID_VEHICLE_TYPE', message: `Queued vehicle "${q.id}" has invalid type.` });
        }
        if (!VALID_COLORS.has(q.color)) {
          issues.push({ severity: 'error', code: 'INVALID_COLOR', message: `Queued vehicle "${q.id}" has invalid color.` });
        } else {
          colorCounts.set(q.color, (colorCounts.get(q.color) ?? 0) + 1);
        }
      }
    }
  }

  // Validate board vehicles
  if (!Array.isArray(level.vehicles) || level.vehicles.length === 0) {
    issues.push({ severity: 'error', code: 'NO_VEHICLES', message: 'Level must contain at least 3 vehicles.' });
  } else {
    for (const v of level.vehicles) {
      if (!v.id || usedIds.has(v.id)) {
        issues.push({ severity: 'error', code: 'DUPLICATE_ID', message: `Vehicle id "${v.id}" is missing or duplicated.` });
      }
      usedIds.add(v.id);
      if (!VALID_VEHICLE_TYPES.has(v.type)) {
        issues.push({ severity: 'error', code: 'INVALID_VEHICLE_TYPE', message: `Vehicle "${v.id}" has invalid type "${v.type}".` });
      }
      if (!VALID_DIRECTIONS.has(v.direction)) {
        issues.push({ severity: 'error', code: 'INVALID_DIRECTION', message: `Vehicle "${v.id}" has invalid direction "${v.direction}".` });
      }
      if (!VALID_COLORS.has(v.color)) {
        issues.push({ severity: 'error', code: 'INVALID_COLOR', message: `Vehicle "${v.id}" has invalid color "${v.color}".` });
      } else {
        colorCounts.set(v.color, (colorCounts.get(v.color) ?? 0) + 1);
      }

      const len = resolveVehicleLength(v);
      const cells = getVehicleCells({ x: v.x, y: v.y, direction: v.direction, length: len });
      for (const c of cells) {
        if (c.x < 0 || c.x >= level.gridWidth || c.y < 0 || c.y >= level.gridHeight) {
          issues.push({
            severity: 'error',
            code: 'OUT_OF_BOUNDS',
            message: `Vehicle "${v.id}" (${v.type}, dir=${v.direction}) extends out of bounds at (${c.x},${c.y}).`,
          });
        } else {
          const k = cellKey(c.x, c.y);
          if (occupiedCells.has(k)) {
            issues.push({
              severity: 'error',
              code: 'CELL_OVERLAP',
              message: `Vehicle "${v.id}" overlaps "${occupiedCells.get(k)}" at (${c.x},${c.y}).`,
            });
          } else {
            occupiedCells.set(k, v.id);
          }
        }
      }
    }
  }

  // Critical Match-3 invariant: every color MUST be a multiple of 3!
  for (const [color, count] of colorCounts.entries()) {
    if (count % 3 !== 0) {
      issues.push({
        severity: 'error',
        code: 'COLOR_NOT_MULTIPLE_OF_3',
        message: `Color "${color}" has ${count} vehicles (must be a multiple of 3 for Match-3).`,
      });
    }
  }

  const valid = !issues.some((i) => i.severity === 'error');
  return { valid, issues };
}
