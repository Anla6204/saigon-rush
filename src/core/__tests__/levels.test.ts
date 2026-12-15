import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { GameEngine, LevelData, LevelManifest, solveLevel, validateLevelData } from '../index';

const levelsDir = path.resolve(process.cwd(), 'public', 'levels');
const manifestPath = path.join(levelsDir, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as LevelManifest;

describe('External JSON Levels — Validation, Solvability & Difficulty Escalation', () => {
  it('loads manifest.json dynamically with at least 5 levels', () => {
    expect(manifest.levels.length).toBeGreaterThanOrEqual(5);
  });

  const solverReports: Array<{ id: string; capacity: number; result: ReturnType<typeof solveLevel> }> = [];

  for (const entry of manifest.levels) {
    it(`${entry.id} (${entry.name}) passes schema validation, is mathematically SOLVABLE, and replays cleanly in GameEngine`, () => {
      const filePath = path.join(levelsDir, entry.file);
      const data = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as LevelData;

      const validation = validateLevelData(data);
      if (!validation.valid) {
        console.error(`Validation failed for ${entry.id}:`, validation.issues);
      }
      expect(validation.valid).toBe(true);

      const solved = solveLevel(data, { maxStates: 100_000, timeoutMs: 4_000, preferOptimalDock: true });
      solverReports.push({ id: entry.id, capacity: data.dockCapacity, result: solved });

      expect(solved.status).toBe('solvable');
      expect(solved.stepCount).toBe(data.vehicles.length);
      expect(solved.minPeakDockUsed).toBeLessThanOrEqual(data.dockCapacity);

      // Replay EVERY move returned by Solver through the actual GameEngine (zero Undo, zero Hint!)
      const engine = new GameEngine(data);
      for (const vid of solved.solutionMoves) {
        const res = engine.selectVehicle(vid);
        expect(res.moved).toBe(true);
      }
      expect(engine.getState().status).toBe('won');
      expect(engine.getState().undosUsed).toBe(0);
    });
  }

  it('prints complete 5-level Solver difficulty progression report', () => {
    console.log('\n=== SAIGON RUSH — AUTOMATED SOLVER DIFFICULTY REPORT ===');
    for (const r of solverReports) {
      const m = r.result.metrics;
      console.log(
        `${r.id} | status=${r.result.status} | cars=${m.totalVehicles} | colors=${m.colorCount} | obs=${m.obstacleCount} | initLegal=${m.initialLegalMoves} | minPeakDock=${r.result.minPeakDockUsed}/${r.capacity} | deadEndRatio=${m.deadEndRatio} | states=${r.result.statesExplored} | time=${r.result.elapsedMs}ms`
      );
    }
    expect(solverReports.length).toBe(manifest.levels.length);
  });
});


