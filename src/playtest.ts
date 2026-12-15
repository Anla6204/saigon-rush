import type { LevelData, GameStatus } from './core';

export type Source = 'game' | 'lab';
type Result = Exclude<GameStatus, 'playing'> | 'quit' | 'restart';
export interface Attempt {
  id: string;
  board: string;
  source: Source;
  name: string;
  order: number;
  result: Result;
  retry: boolean;
  ms: number;
  hints: number;
  undos: number;
  moves: number;
}
const KEY = 'saigon_rush_playtest_v1';
export const LIMIT = 2000;
const FORMAT = 'saigon-rush-playtest-v1';

// Ignore labels and campaign position. Keep gameplay edits in separate cohorts.
export function boardKey(l: LevelData) {
  const data = JSON.stringify([
    l.id,
    l.gridWidth,
    l.gridHeight,
    l.dockCapacity,
    l.maxUndos,
    l.vehicles.map((v) => [v.id, v.type, v.color, v.x, v.y, v.direction, v.length, !!v.mystery]),
    l.obstacles.map((o) => [o.type, o.x, o.y, o.width, o.height]),
    l.garages ?? [],
  ]);
  let a = 2166136261,
    b = 5381;
  for (let i = 0; i < data.length; i++) {
    a = Math.imul(a ^ data.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ data.charCodeAt(i);
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}

function valid(row: Attempt) {
  return (
    row &&
    typeof row.id === 'string' &&
    /^[a-f0-9-]{16,48}$/.test(row.id) &&
    typeof row.board === 'string' &&
    /^[a-f0-9]{16}$/.test(row.board) &&
    ['game', 'lab'].includes(row.source) &&
    typeof row.name === 'string' &&
    row.name.length <= 120 &&
    typeof row.retry === 'boolean' &&
    ['won', 'lost_gridlock', 'lost_dock_full', 'quit', 'restart'].includes(row.result) &&
    [row.ms, row.moves, row.hints, row.undos, row.order].every(
      (x) => Number.isSafeInteger(x) && x >= 0 && x <= 2147483647,
    )
  );
}

export function readAttempts(): Attempt[] {
  const rows = JSON.parse(localStorage.getItem(KEY) ?? '[]');
  if (!Array.isArray(rows) || !rows.every(valid)) throw Error('Dữ liệu chơi thử không hợp lệ.');
  return rows;
}
export function clearAttempts() {
  localStorage.removeItem(KEY);
}
export function exportAttempts() {
  const rows = readAttempts();
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ format: FORMAT, rows })], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = 'saigon-rush-playtest.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function importAttempts(text: string) {
  const data = JSON.parse(text);
  if (data?.format !== FORMAT || !Array.isArray(data.rows) || data.rows.length > LIMIT || !data.rows.every(valid))
    throw Error('Tệp không hợp lệ.');
  const rows = readAttempts();
  const ids = new Set(rows.map((row) => row.id));
  const before = rows.length;
  for (const {
    id,
    board,
    name,
    order,
    source,
    result,
    retry,
    ms,
    hints,
    undos,
    moves,
  } of data.rows as Attempt[]) {
    if (ids.has(id)) continue;
    ids.add(id);
    rows.push({ id, board, name, order, source, result, retry, ms, hints, undos, moves });
  }
  if (rows.length > LIMIT) throw Error('Quá giới hạn lưu.');
  localStorage.setItem(KEY, JSON.stringify(rows));
  return rows.length - before;
}

export function summary(rows: Attempt[]) {
  const wins = rows.filter((r) => r.result === 'won');
  const full = rows.filter((r) => r.result === 'lost_dock_full').length;
  const blocked = rows.filter((r) => r.result === 'lost_gridlock').length;
  const finished = wins.length + full + blocked;
  return {
    attempts: rows.length,
    wins: wins.length,
    losses: full + blocked,
    full,
    blocked,
    finished,
    quits: rows.filter((r) => r.result === 'quit').length,
    restarts: rows.filter((r) => r.result === 'restart').length,
    retries: rows.filter((r) => r.retry).length,
    winRate: finished ? Math.round((100 * wins.length) / finished) : null,
    seconds: wins.length ? Math.round(wins.reduce((t, r) => t + r.ms, 0) / wins.length / 1000) : null,
    hints: rows.reduce((t, r) => t + r.hints, 0),
    undos: rows.reduce((t, r) => t + r.undos, 0),
  };
}

export class Playtest {
  private row?: Attempt;
  private runningSince?: number;
  private finished = false;
  private paused = false;
  private hidden = false;
  constructor(private now = () => performance.now()) {}

  start(level: LevelData, source: Source, retry = false) {
    this.end(retry ? 'restart' : 'quit');
    this.finished = false;
    this.paused = false;
    this.row = {
      id: Array.from(crypto.getRandomValues(new Uint32Array(4)), (x) => x.toString(16).padStart(8, '0')).join(''),
      board: boardKey(level),
      source,
      name: level.name.slice(0, 120),
      order: level.order,
      retry,
      ms: 0,
      hints: 0,
      undos: 0,
      moves: 0,
      result: 'quit',
    };
    this.clock();
  }
  private clock() {
    const t = this.now();
    if (this.row && this.runningSince !== undefined) this.row.ms += Math.max(0, t - this.runningSince);
    this.runningSince = this.row && !this.finished && !this.paused && !this.hidden ? t : undefined;
  }
  pause(value: boolean) {
    this.paused = value;
    this.clock();
  }
  hide(value: boolean) {
    this.hidden = value;
    this.clock();
  }
  count(action: 'moves' | 'hints') {
    if (this.row && !this.finished) this.row[action]++;
  }
  undo() {
    if (!this.row) return;
    // Losing can be undone. Retract the provisional loss and continue the same attempt.
    if (this.finished) {
      this.persist(false);
      this.finished = false;
      this.clock();
    }
    this.row.undos++;
  }
  exclude() {
    this.row = undefined;
    this.runningSince = undefined;
  }
  end(result: Result) {
    if (!this.row || this.finished) return;
    this.finished = true;
    this.clock();
    this.row.result = result;
    this.persist(true);
  }
  private persist(include: boolean) {
    const row = this.row!;
    try {
      const rows = readAttempts().filter((r) => r.id !== row.id);
      if (include) rows.push({ ...row, ms: Math.round(row.ms) });
      localStorage.setItem(KEY, JSON.stringify(rows.slice(-LIMIT)));
    } catch {
      console.warn('Không thể lưu lượt chơi thử trên trình duyệt này.');
    }
  }
}
