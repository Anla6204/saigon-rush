import { analyzeDifficulty, type DifficultyReport } from '../core/difficulty';
import {
  GameState,
  HintResult,
  LevelData,
  SolverOptions,
  SolverResult,
  findHintForState,
  solveFromState,
  solveLevel,
} from '../core';
import type { SolverWorkerRequest } from './solverWorker';

interface PendingCall {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
}

export class SolverClient {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<number, PendingCall>();

  constructor() {
    if (typeof Worker !== 'undefined') {
      try {
        this.worker = new Worker(new URL('./solverWorker.ts', import.meta.url), { type: 'module' });
        this.worker.onmessage = (e: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>) => {
          const item = this.pending.get(e.data.id);
          if (!item) return;
          this.pending.delete(e.data.id);
          if (e.data.ok) {
            item.resolve(e.data.result);
          } else {
            item.reject(new Error(e.data.error ?? 'Solver worker error'));
          }
        };
        this.worker.onerror = () => {
          // Graceful fallback to sync execution if worker fails
          this.worker?.terminate();
          this.worker = null;
          for (const call of this.pending.values()) call.reject(new Error('Worker unavailable'));
          this.pending.clear();
        };
      } catch {
        this.worker = null;
      }
    }
  }

  public async analyze(level: LevelData): Promise<DifficultyReport> {
    if (!this.worker) return analyzeDifficulty(level);
    return this.dispatch<DifficultyReport>({ id: this.nextId++, kind: 'analyze', level });
  }

  public async solveLevelAsync(level: LevelData, options?: SolverOptions): Promise<SolverResult> {
    if (!this.worker) return solveLevel(level, options);
    return this.dispatch<SolverResult>({ id: this.nextId++, kind: 'solve_level', level, options });
  }

  public async solveStateAsync(state: GameState, options?: SolverOptions): Promise<SolverResult> {
    if (!this.worker) return solveFromState(state, options);
    return this.dispatch<SolverResult>({ id: this.nextId++, kind: 'solve_state', state, options });
  }

  public async findHintAsync(state: GameState, options?: SolverOptions): Promise<HintResult> {
    if (!this.worker) return findHintForState(state, options);
    return this.dispatch<HintResult>({ id: this.nextId++, kind: 'hint', state, options });
  }

  private dispatch<T>(req: SolverWorkerRequest): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.pending.set(req.id, { resolve: resolve as (v: unknown) => void, reject });
      this.worker!.postMessage(req);
    });
  }

  public dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    this.pending.clear();
  }
}
