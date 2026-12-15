import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
const b = await chromium.launch({
  executablePath: [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync),
  args: ['--use-angle=swiftshader', '--enable-webgl'],
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept('Phố mới'));
  const click = (s) => p.click(s, { timeout: 18000 });
  const output = '.harness-game/memory/qa/';
  mkdirSync(output, { recursive: true });
  const shot = (n) => p.screenshot({ path: output + 'p1-' + n + '.png' });
  await p.goto(process.env.GAME_URL ?? 'http://localhost:5186');
  await click('#btn-lab');
  await p.waitForSelector('.admin-list');
  const n = await p.locator('article').count();
  await p.setInputFiles('#lib-file', 'examples/saigon-50.json');
  await p.waitForSelector('#queued');
  assert.equal(await p.locator('article').count(), n + 50);
  await shot('import');
  await click('#files');
  const download = p.waitForEvent('download');
  await click('#lib-export');
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  assert.equal(data.levels.length, n + 50);
  await click('#select-all');
  assert.equal(await p.locator('article input:checked').count(), 0);
  await p.reload();
  await click('#btn-lab');
  await p.waitForSelector('#queued');
  assert.equal(await p.locator('article').count(), n + 50);
  await click('#select-all');
  assert.equal(await p.locator('article input:checked').count(), 50);
  await click('article input');
  await click('#discard-selected');
  await click('#confirm-action');
  await p.waitForFunction(() => document.querySelectorAll('article input').length === 1);
  await click('#select-all');
  await click('#discard-selected');
  await click('#confirm-action');
  await p.waitForSelector('#queued', { state: 'detached' });
  await p.reload();
  await click('#btn-lab');
  await p.waitForSelector('.admin-list');
  assert.equal(await p.locator('article').count(), n);
  assert.deepEqual(errors, []);
  console.log('Import and export passed');
} finally {
  await b.close();
}
