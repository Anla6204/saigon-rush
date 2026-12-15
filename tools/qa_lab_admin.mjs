import { chromium } from 'playwright';
import { createServer } from 'vite';
import { existsSync, cpSync, mkdtempSync, readFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
const out = resolve('.harness-game/memory/qa');
mkdirSync(out, { recursive: true });
const root = mkdtempSync(resolve('.harness-game', 'memory', 'qa', 'admin-'));
for (const file of [
  'index.html',
  'src',
  'public',
  'tools/campaignPlugin.ts',
  'vite.config.ts',
  'package.json',
  'tsconfig.json',
])
  cpSync(file, join(root, file), { recursive: true, filter: (path) => !path.includes('__tests__') });
const server = await createServer({
  root,
  server: { port: 0, strictPort: false, host: '127.0.0.1', fs: { allow: [process.cwd()] } },
});
await server.listen();
const browser = await chromium.launch({
  executablePath: [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync),
  args: ['--use-angle=swiftshader', '--enable-webgl'],
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  p.on('framenavigated', (f) => console.log('nav', f.url()));
  p.on('response', (r) => {
    if (r.url().includes('levels/lab-')) console.log(r.status(), r.headers()['content-type']);
  });
  p.on('pageerror', (e) => {
    console.log(e);
    errors.push(e.message);
  });
  p.on('dialog', (d) => d.accept());
  const click = (s) => p.tap(s, { timeout: 20000 });
  const shot = async (name) => {
    await p.screenshot({ path: join(out, 'admin-' + name + '.png') });
  };
  const manifest = () => JSON.parse(readFileSync(join(root, 'public/levels/manifest.json'), 'utf8')).levels;
  let n = manifest().length;
  await p.goto(server.resolvedUrls.local[0]);
  await click('#btn-lab');
  if (n > 0) {
    await p.waitForSelector('[data-grade="' + (n - 1) + '"] b');
    await shot('list');
    await click('[data-index="0"] .discard');
    await click('#confirm-action');
    await p.waitForFunction((expected) => document.querySelectorAll('article').length === expected, n - 1);
    if (n > 1) {
      await click('#files');
      await click('#delete-all');
    await click('#confirm-action');
      await p.waitForFunction(() => document.querySelectorAll('article').length === 0);
    }
    await p.reload();
    await click('#btn-lab');
  }
  n = 0;
  assert.equal(manifest().length, 0);
  await p.waitForSelector('#batch');
  await shot('empty');
  await click('#batch');
  await shot('batch');
  assert.equal(await p.inputValue('[name=start]'), '15');
  await p.fill('#batch-count', '51');
  assert.match(await p.innerText('#batch-error'), /50/);
  assert.ok(await p.isDisabled('#lib-batch-form .lib-main'));
  await p.fill('#batch-count', '5');
  await p.fill('[name=start]', '73');
  assert.ok(await p.isDisabled('#lib-batch-form .lib-main'));
  await click('[data-preset="0"]');
  await click('#lib-batch-form .lib-main');
  await p.waitForSelector('#publish:enabled', { timeout: 90000 });
  await shot('review');
  await click('#discard-selected');
  await shot('cancel-delete');
  await click('.lab-confirm [value=cancel]');
  assert.equal(await p.locator('article input:checked').count(), 5);
  const max = Math.max(...(await p.locator('[data-grade] b').allTextContents()).map(x => parseInt(x)));
  await click('#batch');
  assert.equal(await p.inputValue('[name=start]'), String(Math.min(100, max+1)));
  await click('#back');
  assert.match(await p.innerText('[data-grade="0"]'), /^15/);
  assert.match(await p.innerText('[data-grade="1"]'), /^17/);
  assert.equal(manifest().length, n);
  const count = await p.locator('article input:checked').count();
  assert.ok(count > 0);
  const publish = async () => {
    const result = p.waitForResponse((r) => r.url().endsWith('/__campaign'));
    await click('#publish');
    await click('#confirm-action');
    const res = await result;
    if (!res.ok()) throw Error(await res.text());
    await p.waitForSelector('.admin .lib-status:not(:empty)');
    await p.waitForFunction(() => !document.querySelector('.lib-status')?.textContent.includes('Đang xác minh'));
    console.log(
      await p
        .locator('body')
        .innerText()
        .then((t) => t.slice(0, 250)),
    );
    assert.match(await p.innerText('.lib-status'), /Đã áp dụng/);
  };
  await publish();
  assert.equal(manifest().length, n + count);
  await click('[data-index="0"] .edit-row');
  await click('#lab-save');
  await p.fill('.lab-save-sheet input', 'Tên thử');
  await click('.lab-save-sheet .primary');
  await p.waitForSelector('#publish:enabled');
  await publish();
  assert.equal(manifest().length, n + count);
  assert.equal(manifest()[0].name, 'Tên thử');
  assert.deepEqual(
    manifest().map((r) => r.score),
    manifest()
      .map((r) => r.score)
      .sort((a, b) => a - b),
  );
  await click('#lib-close');
  await click('#btn-levels');
  await shot('game');
  assert.equal(await p.locator('.level-tile').count(), n + count);
  await p.reload();
  await click('#btn-levels');
  assert.equal(await p.locator('.level-tile h3').first().innerText(), 'Tên thử');
  await click('[data-level-idx="' + (count - 1) + '"]');
  await p.waitForSelector('#hud-gameplay:not(.hidden)');
  await shot('playing');
  assert.deepEqual(errors, []);
  console.log('PASS', n, count, root);
} finally {
  await browser.close();
  await server.close();
}
