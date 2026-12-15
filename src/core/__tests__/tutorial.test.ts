import { expect, it } from 'vitest';
import { GameEngine } from '../engine';
import { Lessons, lessonsFor, practice, prompts } from '../../levels/tutorial';

it('teaches each mechanic on a winning board without relying on the level number', () => {
  for (const id of ['basic', 'mixed', 'covered'] as const) {
    const level = practice(id, 'market');
    level.order = 47;
    expect(lessonsFor(level)).toEqual(id === 'basic' ? ['basic'] : ['basic', id]);
    const engine = new GameEngine(level);
    expect(level.vehicles).toHaveLength(prompts[id].length);
    for (const v of level.vehicles) {
      expect(engine.getLegalMoves()).toContain(v.id);
      engine.selectVehicle(v.id);
      if (id === 'covered') expect(engine.getState().boardVehicles.some(v => v.isMysteryHidden)).toBe(false);
    }
    expect(engine.getState().status).toBe('won');
  }
});

it('queues only new lessons even for a direct jump to a combined Lab board', () => {
  const lessons = new Lessons();
  const level = practice('covered', 'cafe');
  level.vehicles[2]!.type = 'motorbike';
  for (const id of ['basic', 'mixed', 'covered'] as const) {
    expect(lessons.next(level)).toBe(id);
    lessons.complete(id);
  }
  expect(lessons.next(level)).toBeUndefined();
  expect(lessons.next(practice('basic', 'market'))).toBeUndefined();
});

it('skips tarps that disappear before the first turn', () => {
  const level = practice('basic', 'market');
  level.vehicles[0]!.mystery = true;
  expect(lessonsFor(level)).toEqual(['basic']);
});
