import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { GameEngine, validateLevelData, type LevelData } from '../index';
import { arrange, canPlace } from '../../lab/layout';

const load = (n: number): LevelData => JSON.parse(readFileSync('src/core/__tests__/fixtures/level-0' + n + '.json', 'utf8'));
it('introduces one type per colour before mixing types on the market board', () => {
  const first = load(1);
  expect(first.dockCapacity).toBe(4);
  expect(first.vehicles).toHaveLength(6);
  expect(new Set(first.vehicles.map((v) => v.type)).size).toBe(2);
  for (const v of first.vehicles)
    expect(first.vehicles.filter((t) => t.color === v.color && t.type === v.type)).toHaveLength(3);
  const market = load(2);
  expect(market.dockCapacity).toBe(5);
  expect(market.vehicles.some((v) => market.vehicles.some((t) => v.color === t.color && v.type !== t.type))).toBe(
    true,
  );
});
it('loses on 2+2 but clears 3+1 before checking slot four', () => {
  for (const [id, status] of [
    ['l1-e2', 'lost_dock_full'],
    ['l1-c3', 'playing'],
  ] as const) {
    const game = new GameEngine(load(1));
    for (const car of ['l1-c1', 'l1-e1', 'l1-c2', id]) expect(game.selectVehicle(car).moved).toBe(true);
    expect(game.getState().status).toBe(status);
    expect(game.getState().dock.length).toBe(status === 'playing' ? 1 : 4);
  }
});
it('checks all cells of a long vehicle, including its nose', () => {
  const level = load(1);
  const v = level.vehicles[0]!;
  expect(canPlace(level, v)).toBe(true);
  expect(canPlace(level, { ...v, x: 0, y: 2, direction: 'E' })).toBe(false);
  expect(canPlace(level, { ...v, y: 0 })).toBe(false);
});
it('auto-arranges without replacing obstacles or changing the fleet and replays the solution', () => {
  let seed = 17;
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const n of [1, 2, 3, 4, 5]) {
    const original = load(n);
    const saved = structuredClone(original);
    const result = arrange(original, rng);
    expect(result).not.toBeNull();
    expect(original).toEqual(saved);
    const { level, moves } = result!;
    expect(validateLevelData(level).valid).toBe(true);
    expect(level.obstacles).toEqual(saved.obstacles);
    for (const v of level.vehicles)
      expect(saved.vehicles.find((t) => t.id === v.id)).toMatchObject({ type: v.type, color: v.color });
    const game = new GameEngine(level);
    for (const id of moves) expect(game.selectVehicle(id).moved).toBe(true);
    expect(game.getState().status).toBe('won');
  }
});
it('leaves incomplete groups alone', () => {
  const d = load(1);
  d.vehicles.pop();
  expect(arrange(d)).toBeNull();
});
