import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { analyzeDifficulty, LAB_RUNS } from '../difficulty';
import type { LevelData } from '../types';
import { LevelLoader } from '../../levels/levelLoader';
const load = (n: number, baseline = false): LevelData => {
  const path = 'src/core/__tests__/fixtures/level-0' + n + '.json';
  return JSON.parse(
    baseline ? execFileSync('git', ['show', 'd1de302:public/levels/level-0' + n + '.json'], { encoding: 'utf8' }) : readFileSync(path, 'utf8'),
  );
};
it('keeps the original calibration fixtures ordered', () => {
  for (const runs of [LAB_RUNS, 1000]) {
    let lastScore = -1,
      lastWins = runs + 1;
    for (let i = 1; i <= 5; i++) {
      const level = load(i);
      const report = analyzeDifficulty(level, runs);
      if (report.status !== 'solvable') throw Error(report.status);
      expect(report.score).toBeGreaterThan(lastScore);
      expect(report.greedy).toBeLessThan(lastWins);
      expect(report.greedy).toBeGreaterThan(0);
      expect(report.peak).toEqual(level.parPeakDock);
      expect(report.capacity).toBe(Math.min(7, i + 3));
      lastScore = report.score;
      lastWins = report.greedy;
      console.log('fixture', i, JSON.stringify(report));
    }
  }
}, 30000);
it('does not score gridlock or modify the draft, even on repeated analysis', () => {
  const level = load(1);
  const copy = structuredClone(level);
  expect(analyzeDifficulty(level)).toEqual(analyzeDifficulty(level));
  expect(level).toEqual(copy);
  level.obstacles.push({ id: 'wall', type: 'barrier', x: 0, y: 0 });
  const result = analyzeDifficulty(level);
  expect(result.status).toBe('unsolvable');
  expect(result.depth).toBeNull();
  expect(result).not.toHaveProperty('score');
});
it('keeps lab wins separate from the campaign', () => {
  expect(new LevelLoader().recordWin('level-01', 3, 3, 0, false)).toBe(3);
});
if (process.env.BALANCE_BASELINE === '1')
  it('reports the original git snapshot for comparison', () => {
    for (const runs of [LAB_RUNS, 1000])
      for (let n = 1; n <= 5; n++) console.log('baseline', n, JSON.stringify(analyzeDifficulty(load(n, true), runs)));
  }, 30000);
