import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { type LevelData, GameEngine, validateLevelData, checkVehicleExitPath } from '../index';
import { generateLevel, carCounts, maxColors, capacities } from '../../lab/generator';

const base: LevelData = JSON.parse(readFileSync('src/core/__tests__/fixtures/level-01.json', 'utf8'));
let seed = 42;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
it('generates exact playable fleets and increases blocking across difficulty tiers', () => {
  const totals = [];
  for (const difficulty of ['easy', 'normal', 'hard'] as const) {
    let blocked = 0;
    for (const cars of carCounts)
      for (let colors = 1; colors <= maxColors(cars); colors++) {
        for (const capacity of [3, 4, 5, capacities.at(-1)!]) {
          const { level, moves } = generateLevel(base, { difficulty, cars, colors, capacity }, random)!;
          expect(validateLevelData(level).valid).toBe(true);
          expect(level.vehicles.length).toBe(cars);
          expect(level.dockCapacity).toBe(capacity);
          const unique = new Set(level.vehicles.map((v) => v.color));
          expect(unique.size).toBe(colors);
          for (const color of unique) {
            const vs = level.vehicles.filter((v) => v.color === color);
            expect(vs.length % 3).toBe(0);
            if (difficulty === 'easy') expect(new Set(vs.map((v) => v.type)).size).toBe(1);
          }
          const game = new GameEngine(level),
            state = game.getState();
          blocked += state.boardVehicles.filter((v) => !checkVehicleExitPath(state, v).canExit).length;
          for (const id of moves) game.selectVehicle(id);
          expect(game.getState().status).toBe('won');
        }
      }
    totals.push(blocked);
  }
  console.log('Initially blocked by tier', totals);
  expect(totals[0]!).toBeLessThan(totals[1]!);
  expect(totals[1]!).toBeLessThan(totals[2]!);
}, 15000);
it('rejects incomplete trios and impossible palettes', () => {
  const config = { difficulty: 'easy', cars: 6, colors: 2, capacity: 4 } as const;
  for (const invalid of [{ cars: 5 }, { colors: 3 }, { capacity: 2 }, { colors: 0 }]) {
    expect(generateLevel(base, { ...config, ...invalid })).toBeNull();
  }
});
