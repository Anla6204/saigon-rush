import { addGarage } from './garage';
import {
  createInitialGameState,
  checkVehicleExitPath,
  type LevelData,
  type ColorGroup,
  type VehicleType,
  type VehicleData,
  VEHICLE_DEFAULT_LENGTH,
} from '../core';
import { placeInReverse } from './layout';

export const difficultyNames = { easy: 'Dễ', normal: 'Vừa', hard: 'Khó' };
export type Difficulty = keyof typeof difficultyNames;
export interface GeneratorOptions {
  difficulty: Difficulty;
  cars: number;
  colors: number;
  capacity: number;
  garage?: number;
  cover?: boolean;
}
export const carCounts = [3, 6, 9, 12, 15, 18, 21, 24];
export const capacities = [3, 4, 5, 6, 7, 8, 9, 10];
export const maxColors = (cars: number) => Math.min(6, Math.floor(cars / 3));
const palette: ColorGroup[] = ['cyan', 'amber', 'emerald', 'ruby', 'orange', 'ivory'];
const types: VehicleType[] = ['taxi', 'motorbike', 'pickup_truck', 'delivery_bike', 'city_bus'];

export function generateLevel(base: LevelData, options: GeneratorOptions, random = Math.random) {
  const { difficulty, cars, colors, capacity } = options;
  if (
    !Object.hasOwn(difficultyNames, difficulty) ||
    !carCounts.includes(cars) ||
    !capacities.includes(capacity) ||
    !Number.isInteger(colors) ||
    colors < 1 ||
    colors > maxColors(cars)
  )
    return null;
  const easy = difficulty === 'easy',
    hard = difficulty === 'hard';
  const pinned = base.vehicles.filter((v) => v.locked);
  const fixed = base.obstacles.filter((v) => v.locked);
  const constrained = pinned.length + fixed.length > 0;
  const selected = [...new Set([...pinned.map((v) => v.color), ...palette])].slice(0, colors);
  if (pinned.some((v) => !selected.includes(v.color))) return null;
  const schedule = selected.flatMap(
    (c) => Array(Math.max(1, Math.ceil(pinned.filter((v) => v.color === c).length / 3))).fill(c) as ColorGroup[],
  );
  if (schedule.length > cars / 3) return null;
  while (schedule.length < cars / 3) schedule.push(selected[schedule.length % colors]!);
  const remaining = [...pinned];
  const ids = new Set([...pinned, ...fixed].map((v) => v.id));
  const groups: VehicleData[][] = [];
  for (let g = 0; g < cars / 3; g++) {
    const color = schedule[g]!;
    const colorIndex = selected.indexOf(color);
    const same = pinned.filter((v) => v.color === color);
    if (easy && same.some((v) => v.type !== same[0]!.type)) return null;
    const trio: VehicleData[] = [];
    for (let i = 0; i < 3; i++) {
      const pin = remaining.findIndex((v) => v.color === color);
      if (pin >= 0) {
        trio.push(remaining.splice(pin, 1)[0]!);
        continue;
      }
      const type = easy
        ? (same[0]?.type ?? types[colorIndex % types.length]!)
        : types[(i + g + Math.floor(random() * 2)) % (hard ? 5 : 4)]!;
      let id = 'gen-' + (g * 3 + i + 1);
      while (ids.has(id)) id += 'x';
      ids.add(id);
      trio.push({ id, type, color, direction: 'N', x: 0, y: 0 });
    }
    groups.push(trio);
  }
  // Interleave pairs of trios only as far as the requested bay permits.
  const moves: VehicleData[] = [];
  for (let i = 0; i < groups.length; i++) {
    const a = groups[i]!,
      b = groups[i + 1];
    if (!easy && capacity >= 4 && b && colors > 1) {
      const overlap = hard && capacity >= 5 ? 2 : 1;
      moves.push(a[0]!, ...b.slice(0, overlap), ...a.slice(1), ...b.slice(overlap));
      i++;
    } else moves.push(...a);
  }
  const area = moves.reduce((s, v) => s + VEHICLE_DEFAULT_LENGTH[v.type], 0);
  const blocked = Math.round(cars * { easy: 0.16, normal: 0.43, hard: 0.7 }[difficulty]);
  const size = Math.max(4, Math.ceil(Math.sqrt(area / 0.62)));
  const order = moves.reverse();
  for (let n = size; n <= (constrained ? size : 12); n++) {
    const mid = Math.floor(n / 2);
    const level: LevelData = {
      ...base,
      subtitle: difficultyNames[difficulty] + ' · ' + cars + ' xe · ' + colors + ' màu',
      gridWidth: constrained ? base.gridWidth : n,
      gridHeight: constrained ? base.gridHeight : n,
      dockCapacity: capacity,
      vehicles: [],
      garages: [],
      tutorialHint: undefined,
      parPeakDock: undefined,
      obstacles: constrained ? fixed : easy ? [] : [{ id: 'gen-cart', type: 'banhmi_cart', x: mid, y: mid }],
    };
    if (!constrained && hard && cars >= 9)
      level.obstacles.push({ id: 'gen-barrier', type: 'barrier', x: mid - 1, y: mid - 1 });
    const result = placeInReverse(level, order, random, blocked);
    if (!result && constrained) return null;
    if (result) {
      if (options.cover) {
        const state = createInitialGameState(result.level);
        const blocked = state.boardVehicles.filter((v) => !checkVehicleExitPath(state, v).canExit);
        const eligible = blocked.filter((v) => !result.level.vehicles.find((x) => x.id === v.id)?.locked);
        const count = Math.min(eligible.length, Math.max(1, Math.floor(cars / (difficulty === 'hard' ? 5 : 9))));
        if (!count && !constrained && n < 12) continue;
        for (let j = 0; j < count; j++) {
          const pick = eligible.splice(Math.floor(random() * eligible.length), 1)[0]!;
          result.level.vehicles.find((v) => v.id === pick.id)!.mystery = true;
        }
      }
      result.level.parPeakDock = result.peak;
      if (options.garage) {
        const withGarage = addGarage(result.level, options.garage, random);
        if (withGarage) return withGarage;
        if (constrained) return null;
        continue;
      }
      return result;
    }
  }
  return null;
}
