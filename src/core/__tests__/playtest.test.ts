import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { Playtest, boardKey, clearAttempts, importAttempts, readAttempts, summary } from '../../playtest';
import { practice } from '../../levels/tutorial';

const board = practice('basic', 'morning');
let now = 0;
let tracker: Playtest;

beforeEach(() => {
  now = 0;
  const db = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => db.get(k) ?? null,
    setItem: (k: string, v: string) => db.set(k, v),
    removeItem: (k: string) => db.delete(k),
  });
  tracker = new Playtest(() => now);
});
afterEach(() => vi.unstubAllGlobals());

it('excludes overlapping pauses and hidden tabs, and never counts an attempt twice', () => {
  tracker.start(board, 'game');
  now = 2000;
  tracker.pause(true);
  now = 3000;
  tracker.hide(true);
  now = 5000;
  tracker.pause(false);
  now = 7000;
  tracker.hide(false);
  now = 8000;
  tracker.end('won');
  tracker.end('quit');
  expect(summary(readAttempts())).toMatchObject({ wins: 1, attempts: 1, seconds: 3 });
});

it('retracts a loss after undo and excludes solver-assisted attempts', () => {
  tracker.start(board, 'game');
  now = 1000;
  tracker.end('lost_dock_full');
  expect(summary(readAttempts()).losses).toBe(1);
  now = 5000;
  tracker.undo();
  tracker.count('hints');
  tracker.count('moves');
  expect(readAttempts()).toHaveLength(0);
  now = 6000;
  tracker.end('won');
  tracker.start(board, 'game', true);
  tracker.exclude();
  tracker.end('won');
  expect(summary(readAttempts())).toMatchObject({
    wins: 1,
    attempts: 1,
    losses: 0,
    hints: 1,
    undos: 1,
    seconds: 2,
  });
});

it('separates dropouts, retry starts, full docks and gridlocks from completed wins', () => {
  tracker.start(board, 'lab');
  tracker.start(board, 'lab', true);
  tracker.end('quit');
  expect(summary(readAttempts()).winRate).toBeNull();
  for (const outcome of ['lost_gridlock', 'lost_dock_full', 'won'] as const) {
    tracker.start(board, 'game');
    tracker.end(outcome);
  }
  expect(summary(readAttempts())).toMatchObject({
    attempts: 5,
    finished: 3,
    winRate: 33,
    blocked: 1,
    full: 1,
    retries: 1,
    quits: 1,
    restarts: 1,
  });
});

it('keeps history on reordering and separates gameplay revisions', () => {
  expect(boardKey({ ...board, name: 'Other', order: 9 })).toBe(boardKey(board));
  expect(boardKey({ ...board, dockCapacity: 5 })).not.toBe(boardKey(board));
  const changed = structuredClone(board);
  changed.vehicles[0]!.mystery = true;
  expect(boardKey(changed)).not.toBe(boardKey(board));
});

it('validates a whole import before writing and deduplicates across imports', () => {
  tracker.start(board, 'game');
  tracker.end('won');
  const rows = readAttempts();
  const pack = (r: unknown) => JSON.stringify({ format: 'saigon-rush-playtest-v1', rows: r });
  clearAttempts();
  expect(() => importAttempts(pack([...rows, {}]))).toThrow();
  expect(readAttempts()).toHaveLength(0);
  expect(importAttempts(pack([...rows, ...rows]))).toBe(1);
  expect(importAttempts(pack(rows))).toBe(0);
});
