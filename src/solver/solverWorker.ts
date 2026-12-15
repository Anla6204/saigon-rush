import { analyzeDifficulty } from '../core/difficulty';
/**
 * SAIGON RUSH — Dedicated Web Worker for Puzzle Solver
 * Keeps the Three.js 60 FPS animation loop 100% smooth while analyzing complex puzzles!
 */

import { GameState, LevelData, SolverOptions, findHintForState, solveFromState, solveLevel } from '../core';

export type SolverWorkerRequest =
  | { id: number; kind: 'analyze'; level: LevelData }
  | { id: number; kind: 'solve_level'; level: LevelData; options?: SolverOptions }
  | { id: number; kind: 'solve_state'; state: GameState; options?: SolverOptions }
  | { id: number; kind: 'hint'; state: GameState; options?: SolverOptions };

self.onmessage = (e: MessageEvent<SolverWorkerRequest>) => {
  const req = e.data;
  try {
    if (req.kind === 'analyze') {
      self.postMessage({ id: req.id, ok: true, result: analyzeDifficulty(req.level) });
    } else if (req.kind === 'solve_level') {
      const result = solveLevel(req.level, req.options);
      self.postMessage({ id: req.id, ok: true, result });
    } else if (req.kind === 'solve_state') {
      const result = solveFromState(req.state, req.options);
      self.postMessage({ id: req.id, ok: true, result });
    } else if (req.kind === 'hint') {
      const result = findHintForState(req.state, req.options);
      self.postMessage({ id: req.id, ok: true, result });
    }
  } catch (err) {
    self.postMessage({ id: req.id, ok: false, error: String(err) });
  }
};
