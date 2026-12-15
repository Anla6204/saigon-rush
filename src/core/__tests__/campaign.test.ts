import { it, expect } from 'vitest';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { publish } from '../../../tools/campaignPlugin';
it('only commits reviewed changes and rejects duplicate layouts and stale manifests', () => {
  const root = mkdtempSync(join(tmpdir(), 'saigon-campaign-'));
  try {
    const dir = join(root, 'public', 'levels');
    mkdirSync(dir, { recursive: true });
    const path = join(dir, 'manifest.json');
    const expected = [{ id: 'first', file: 'level-01.json', name: 'First', theme: 'morning' as const, subtitle: '' }];
    const first = readFileSync('src/core/__tests__/fixtures/level-01.json', 'utf8');
    writeFileSync(join(dir, expected[0]!.file), first);
    const raw = JSON.stringify({ version: 1, levels: expected });
    writeFileSync(path, raw);
    const next = {
      key: 'second',
      level: JSON.parse(readFileSync('src/core/__tests__/fixtures/level-02.json', 'utf8')),
    };
    expect(() => publish(root, { expected, changes: [next, { key: 'copy', level: JSON.parse(first) }] })).toThrow(
      /trùng/,
    );
    expect(readFileSync(path, 'utf8')).toBe(raw);
    const manifest = publish(root, { expected, changes: [next] });
    expect(manifest.levels[1]?.id).toBe('lab-second');
    expect(() => publish(root, { expected, changes: [next] })).toThrow(/thay đổi/);
    const empty = publish(root, { expected: manifest.levels, remove: manifest.levels.map((r) => r.id), changes: [] });
    expect(empty.levels).toHaveLength(0);
    const sorted = publish(root, { expected: [], changes: [next, { key: 'easy', level: JSON.parse(first) }] });
    expect(sorted.levels.map((x) => x.id)).toEqual(['lab-easy', 'lab-second']);
    const remaining = publish(root, { expected: sorted.levels, changes: [], remove: ['lab-easy'] });
    expect(remaining.levels.map((x) => x.id)).toEqual(['lab-second']);
    expect(JSON.parse(readFileSync(join(dir, remaining.levels[0]!.file), 'utf8')).order).toBe(1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
