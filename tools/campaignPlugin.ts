import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { validateLevelData, type LevelData, type LevelManifest } from '../src/core';
import { analyzeDifficulty } from '../src/core/difficulty';
import { signature } from '../src/lab/production';

interface Update {
  key: string;
  target?: string;
  level: LevelData;
}
export function publish(
  root: string,
  request: { expected: LevelManifest['levels']; changes: Update[]; remove?: string[] },
) {
  const dir = join(root, 'public', 'levels');
  const path = join(dir, 'manifest.json');
  const raw = readFileSync(path, 'utf8');
  const manifest: LevelManifest = JSON.parse(raw);
  const rows = manifest.levels;
  const previousFiles = rows.map((row) => row.file);
  if (JSON.stringify(request.expected) !== JSON.stringify(rows))
    throw Error('Danh sách đã thay đổi. Tải lại trang trước khi áp dụng.');
  const remove = request.remove ?? [];
  if (!Array.isArray(remove) || remove.some((id) => !rows.some((x) => x.id === id)))
    throw Error('Không tìm thấy màn cần xóa.');
  for (let i = rows.length - 1; i >= 0; i--) if (remove.includes(rows[i]!.id)) rows.splice(i, 1);
  const changes = request.changes;
  if (!Array.isArray(changes) || (!changes.length && !remove.length) || changes.length > 50)
    throw Error('Chọn từ 1 đến 50 màn.');
  const ids = new Set<string>();
  const boards = new Map<string, string>();
  for (const row of rows) {
    if (!changes.some((c) => c.target === row.id))
      boards.set(signature(JSON.parse(readFileSync(join(dir, row.file), 'utf8'))), row.name);
  }
  const updates = new Map<string, LevelData>();
  changes.forEach(({ key, target, level }) => {
    if (!/^[a-z0-9-]{1,100}$/i.test(key)) throw Error('Mã không hợp lệ.');
    const id = target || 'lab-' + key;
    const index = rows.findIndex((r) => r.id === id);
    if (ids.has(id) || !!target !== index >= 0) throw Error('Màn đã đổi hoặc trùng mã.');
    ids.add(id);
    const order = index < 0 ? rows.length + 1 : index + 1;
    const next = { ...level, id, order };
    if (
      typeof next.name !== 'string' ||
      !next.name.trim() ||
      typeof next.subtitle !== 'string' ||
      !validateLevelData(next).valid
    )
      throw Error('Dữ liệu sai ở màn ' + order);
    const sig = signature(next);
    if (boards.has(sig)) throw Error(next.name + ' trùng bố cục với ' + boards.get(sig));
    boards.set(sig, next.name);
    const report = analyzeDifficulty(next);
    if (report.status !== 'solvable') throw Error('Chưa xác minh lời giải cho ' + next.name);
    updates.set(id, next);
    rows[order - 1] = {
      id,
      file: '',
      name: next.name,
      subtitle: next.subtitle,
      theme: next.theme,
      labKey: key,
      score: report.score,
    };
  });
  // Score every retained board under the same rules before assigning its final position.
  for (const row of rows) {
    if (updates.has(row.id)) continue;
    const level = JSON.parse(readFileSync(join(dir, row.file), 'utf8')) as LevelData;
    const report = analyzeDifficulty(level);
    if (report.status !== 'solvable') throw Error('Không thể xếp độ khó cho ' + row.name);
    row.score = report.score;
    updates.set(row.id, level);
  }
  rows.sort((a, b) => a.score! - b.score!);
  const files = rows.map((row, i) => {
    const level = updates.get(row.id)!;
    const content = JSON.stringify({ ...level, order: i + 1 }, null, 2) + '\n';
    const file = 'lab-' + createHash('sha256').update(content).digest('hex').slice(0, 24) + '.json';
    row.file = file;
    return { file, content };
  });
  const backup = join(root, '.harness-game', 'memory', 'campaign-backups');
  mkdirSync(backup, { recursive: true });
  const token = randomUUID();
  writeFileSync(join(backup, token + '.json'), raw, { flag: 'wx' });
  for (const { file, content } of files) writeFileSync(join(dir, file), content);
  const temp = join(dir, '.manifest-' + token + '.tmp');
  writeFileSync(temp, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
  renameSync(temp, path);
  // Only retire generated files from the previous manifest. Preserve them for rollback.
  const used = new Set(rows.map((r) => r.file));
  for (const file of previousFiles) {
    if (!used.has(file) && /^lab-[a-f0-9]{24}\.json$/.test(file)) {
      try {
        renameSync(join(dir, file), join(backup, file));
      } catch {
        /* Already committed, retain the old file on disk. */
      }
    }
  }
  return manifest;
}
export function campaignPlugin(): Plugin {
  return {
    name: 'local-campaign',
    apply: 'serve',
    configureServer(server) {
      // Serve freshly published immutable files even before Vite refreshes its public asset index.
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] ?? '';
        if (req.method !== 'GET' || !/^\/levels\/lab-[a-f0-9]{24}\.json$/.test(url)) return next();
        try {
          const file = readFileSync(join(server.config.root, 'public', url));
          res.setHeader('Content-Type', 'application/json');
          res.end(file);
        } catch {
          next();
        }
      });
      server.middlewares.use('/__campaign', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        const host = req.headers.host ?? '';
        if (
          req.method !== 'POST' ||
          !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') ||
          !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
          req.headers.origin !== 'http://' + host ||
          req.headers['content-type'] !== 'application/json'
        ) {
          res.statusCode = 403;
          res.end('{}');
          return;
        }
        try {
          let text = '';
          req.setEncoding('utf8');
          for await (const chunk of req) {
            text += chunk;
            if (text.length > 2000000) throw Error('Gói quá lớn.');
          }
          res.end(JSON.stringify(publish(server.config.root, JSON.parse(text))));
        } catch (error) {
          res.statusCode = 400;
          res.end(
            JSON.stringify({ error: error instanceof Error ? error.message : 'Không thể cập nhật danh sách.' }),
          );
        }
      });
    },
  };
}
