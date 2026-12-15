import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { GameEngine, solveLevel, validateLevelData, type LevelData } from '../index';
import { lessonsFor, practice } from '../../levels/tutorial';
import { batch, garageSizeForGoal, rangedRecipe, signature } from '../../lab/production';
import { prepareGarage, garageDirections, garagePreview, unpackGarage } from '../../lab/garage';
const demo = (): LevelData => JSON.parse(readFileSync('examples/garage.json', 'utf8'));

it('teaches release, keeps the door blocked and restores the queue on undo', () => {
  const level = demo();
  expect(lessonsFor(level)).toEqual(['basic', 'garage']);
  const game = new GameEngine(level);
  game.selectVehicle('bike1');
  expect(game.getState().garages[0]!.remainingQueue).toHaveLength(2);
  expect(game.selectVehicle('taxi').events.some((e) => e.type === 'GARAGE_SPAWNED')).toBe(true);
  expect(game.getState().garages[0]!.remainingQueue).toHaveLength(1);
  expect(game.getLegalMoves()).toContain('queued-1');
  game.undo();
  expect(game.getState().garages[0]!.remainingQueue).toHaveLength(2);
  expect(game.getLegalMoves()).not.toContain('queued-1');
  const lesson = new GameEngine(practice('garage', 'market'));
  for (const id of ['practice-1-2', 'queued-1', 'queued-2']) expect(lesson.selectVehicle(id).moved).toBe(true);
  expect(lesson.getState().status).toBe('won');
});

it('checks every exit cell and distinguishes queue order in duplicate detection', () => {
  const l = demo();
  const g = l.garages![0]!;
  g.queue[1]!.type = 'city_bus';
  const key = signature(l);
  g.queue.reverse();
  expect(signature(l)).not.toBe(key);
  g.direction = 'W';
  expect(validateLevelData(l).valid).toBe(false);
  g.direction = 'E';
  l.obstacles.push({ id: 'post', type: 'barrier', x: 3, y: 2 });
  expect(validateLevelData(l).valid).toBe(false);
  l.obstacles = [];
  g.queue = [];
  expect(validateLevelData(l).valid).toBe(false);
});

it('generates playable batches with garages and retains all vehicles', () => {
  const recipe = { ...rangedRecipe(5, 813, true, 30, 80), garage: 'auto' as const };
  const { list } = batch({ base: demo(), recipe, exclude: [] });
  expect(list.map((c) => c.level.garages?.[0]?.queue.length)).toEqual([1, 2, 3, 4, 5]);
  for (const { level, goal } of list) {
    const garage = level.garages![0]!;
    expect(garage.queue).toHaveLength(garageSizeForGoal(goal));
    const game = new GameEngine(level);
    const solution = solveLevel(level);
    for (const id of solution.solutionMoves) game.selectVehicle(id);
    expect(game.getState().status).toBe('won');
    expect(solution.solutionMoves.length).toBe(level.vehicles.length + garage.queue.length);
    expect(unpackGarage(level, garage)?.vehicles).toHaveLength(level.vehicles.length + garage.queue.length);
  }
}, 60000);

it('uses only the two manual picks in tap order and rejects ineligible picks without fallback', () => {
  const original = demo();
  const level = unpackGarage(original, original.garages![0]!)!;
  const ids = ['bike1', 'taxi'];
  const placement = prepareGarage(level, ids)!;
  expect(garagePreview(placement)).toBeNull();
  expect(garageDirections(placement, 1, 2)).toContain('E');
  expect(garageDirections(placement, 1, 2)).not.toContain('W');
  expect(garageDirections(placement, 2, 4)).toEqual([]);
  const result = garagePreview({ ...placement, cell: { x: 1, y: 2 }, direction: 'E' });
  expect(result?.garages?.[0]).toMatchObject({ x: 1, y: 2, direction: 'E' });
  expect(garagePreview({ ...placement, cell: { x: 1, y: 2 }, direction: 'W' })).toBeNull();
  expect(result?.garages?.[0]?.queue.map((v) => v.id)).toEqual(ids);
  expect(result?.vehicles.some((v) => ids.includes(v.id))).toBe(false);
  expect(level.vehicles).toHaveLength(6);
  for (const pair of [[], ['taxi', 'taxi'], ['taxi', 'unknown']]) {
    expect(prepareGarage(level, pair)).toBeNull();
  }
  const taxi = level.vehicles.find((v) => v.id === 'taxi')!;
  taxi.locked = true;
  expect(prepareGarage(level, ids)).toBeNull();
  taxi.locked = false;
  taxi.mystery = true;
  expect(prepareGarage(level, ids)).toBeNull();
});

it('allows movable blockers but hides exits blocked farther down the lane', () => {
  const original = demo();
  const garage = original.garages![0]!;
  const base = { ...original, garages: [] };
  const placement = { base, garage };
  expect(garageDirections(placement, 0, 2)).toContain('E');
  base.obstacles.push({ id: 'post', type: 'barrier', x: 4, y: 2 });
  expect(garageDirections(placement, 0, 2)).not.toContain('E');
  expect(garagePreview({ ...placement, cell: { x: 0, y: 2 }, direction: 'E' })).toBeNull();
});

it('allows one to five selected cars while leaving a first move on the road', () => {
  const original = demo();
  const level = unpackGarage(original, original.garages![0]!)!;
  const ids = level.vehicles.map((v) => v.id);
  for (let count = 1; count <= 5; count++) {
    const picks = ids.slice(0, count);
    const p = prepareGarage(level, picks)!;
    expect(p.garage.queue.map((v) => v.id)).toEqual(picks);
    expect(p.base.vehicles.length).toBe(6 - count);
  }
  expect(prepareGarage(level, ids)).toBeNull();
  const g = original.garages![0]!;
  g.queue = Array.from({ length: 6 }, (_, i) => ({ ...g.queue[0]!, id: 'q' + i }));
  expect(validateLevelData(original).issues.map((i) => i.code)).toContain('GARAGE_CAPACITY');
});
