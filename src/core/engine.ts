/**
 * SAIGON RUSH — Stateful Pure-TS Game Engine Controller
 * Handles synchronous move execution, exact Undo stack (even across Match-3!),
 * instant Reset, and ordered GameEvent broadcasting with ZERO race conditions.
 */

import { validateLevelData } from './levelValidator';
import { applySelectVehicle, cloneGameState, createInitialGameState, getLegalMoves } from './rules';
import { DockedVehicle, GameEvent, GameState, LevelData } from './types';

interface UndoSnapshot {
  previousState: GameState;
  selectedVehicleId: string;
  matchedVehicles: DockedVehicle[];
}

export type GameEventListener = (events: GameEvent[], state: GameState) => void;

export class GameEngine {
  private level: LevelData;
  private state: GameState;
  private undoStack: UndoSnapshot[] = [];
  private listeners: Set<GameEventListener> = new Set();

  constructor(level: LevelData) {
    const validation = validateLevelData(level);
    if (!validation.valid) {
      const msg = validation.issues.map((i) => `[${i.code}] ${i.message}`).join('; ');
      throw new Error(`Invalid level "${level.id}": ${msg}`);
    }
    this.level = level;
    this.state = createInitialGameState(level);
  }

  public getLevel(): LevelData {
    return this.level;
  }

  public getState(): GameState {
    return this.state;
  }

  public getLegalMoves(): string[] {
    return getLegalMoves(this.state);
  }

  public canUndo(): boolean {
    return (
      this.undoStack.length > 0 &&
      this.state.undosUsed < this.state.maxUndos &&
      this.state.status !== 'won'
    );
  }

  public getUndosRemaining(): number {
    return Math.max(0, this.state.maxUndos - this.state.undosUsed);
  }

  public subscribe(listener: GameEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(events: GameEvent[]): void {
    if (events.length === 0) return;
    for (const listener of this.listeners) {
      listener(events, this.state);
    }
  }

  /**
   * Synchronously validates and commits a vehicle tap.
   * Returns `{ moved, events }` immediately so rapid taps never desync gameplay state.
   */
  public selectVehicle(vehicleId: string): { moved: boolean; events: GameEvent[] } {
    const prevSnapshot = cloneGameState(this.state);
    const result = applySelectVehicle(this.state, vehicleId);

    if (result.moved) {
      this.undoStack.push({
        previousState: prevSnapshot,
        selectedVehicleId: vehicleId,
        matchedVehicles: result.matchedVehicles,
      });
      this.state = result.nextState;
    }

    this.emit(result.events);
    return { moved: result.moved, events: result.events };
  }

  /**
   * Restores the exact state prior to the last valid move — including restoring all 3 vehicles
   * if the undone move triggered a Match-3, and even recovering from a defeat state!
   */
  public undo(): { undone: boolean; events: GameEvent[] } {
    if (!this.canUndo()) {
      return { undone: false, events: [] };
    }

    const entry = this.undoStack.pop()!;
    const nextUndosUsed = this.state.undosUsed + 1;
    const restored = cloneGameState(entry.previousState);
    restored.undosUsed = nextUndosUsed;
    this.state = restored;

    const events: GameEvent[] = [
      {
        type: 'UNDO_APPLIED',
        restoredState: cloneGameState(this.state),
        revertedVehicleId: entry.selectedVehicleId,
        restoredMatchedVehicles: entry.matchedVehicles,
      },
    ];
    this.emit(events);
    return { undone: true, events };
  }

  /** Cleanly resets to the exact initial level state with zero residual history. */
  public reset(): GameState {
    this.undoStack = [];
    this.state = createInitialGameState(this.level);
    return this.state;
  }

  /** Loads a different level cleanly (used for level switching or Puzzle Lab Test Play). */
  public loadLevel(level: LevelData): GameState {
    const validation = validateLevelData(level);
    if (!validation.valid) {
      const msg = validation.issues.map((i) => `[${i.code}] ${i.message}`).join('; ');
      throw new Error(`Invalid level "${level.id}": ${msg}`);
    }
    this.level = level;
    this.undoStack = [];
    this.state = createInitialGameState(level);
    return this.state;
  }
}
