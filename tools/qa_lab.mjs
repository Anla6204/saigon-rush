import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
const b = await chromium.launch({
  executablePath: [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync),
  args: ['--use-angle=swiftshader', '--enable-webgl'],
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  const click = (s) => p.click(s, { timeout: 20000 });
  const capture = async (s) => p.screenshot({ path: '.harness-game/memory/qa/lab-' + s + '.png' });
  await p.goto(process.env.GAME_URL ?? 'http://localhost:5186');
  await click('#btn-lab');
  await capture('desktop');
  await p.setViewportSize({ width: 390, height: 844 });
  await capture('mobile');
  await p.setViewportSize({ width: 1280, height: 720 });
  const bike = p.locator('[data-piece="l6-v2"]');
  const before = await bike.getAttribute('style');
  await bike.dragTo(p.locator('[data-x="2"][data-y="0"]'));
  assert.notEqual(await bike.getAttribute('style'), before);
  await click('#lab-undo');
  assert.equal(await bike.getAttribute('style'), before);
  await click('[data-piece="l6-v1"]');
  await click('[data-dir=E]');
  await capture('edit');
  await click('#lab-delete');
  assert.equal(await p.locator('.lab-piece').count(), 6);
  assert.equal(await p.isDisabled('#lab-play-btn'), true);
  await click('#lab-undo');
  await click('#lab-undo');
  await click('#lab-arrange');
  assert.equal(await p.locator('.lab-piece.first').count(), 1);
  await click('#lab-solve-btn');
  await p.waitForFunction(() => document.querySelector('.lab-solver-msg')?.textContent.includes('CÓ LỜI GIẢI'));
  await capture('arranged');
  await click('#lab-clear-btn');
  await click('[data-type=taxi]');
  await click('[data-dir=E]');
  for (const y of [0, 1, 2]) await click('[data-x="1"][data-y="' + y + '"]');
  assert.equal(await p.locator('.lab-piece').count(), 3);
  await click('[data-x="4"][data-y="0"]');
  assert.equal(await p.locator('.lab-piece').count(), 3);
  await click('#lab-settings');
  await p.fill('#lab-capacity', '4');
  await p.press('#lab-capacity', 'Tab');
  const download = p.waitForEvent('download');
  await click('#lab-export-btn');
  const file = await (await download).path();
  await p.setInputFiles('#lab-file-input', {
    name: 'board.json',
    mimeType: 'application/json',
    buffer: await (await import('node:fs/promises')).readFile(file),
  });
  await p.waitForTimeout(400);
  await click('#lab-solve-btn');
  await p.waitForFunction(() => document.querySelector('.lab-solver-msg')?.textContent.includes('3/4'));
  await click('#lab-settings');
  await click('#lab-auto');
  await click('[data-difficulty=hard]');
  await p.selectOption('#gen-cars', '6');
  assert.equal(await p.inputValue('#gen-colors'), '2');
  await p.selectOption('#gen-cars', '15');
  await p.selectOption('#gen-colors', '5');
  await p.selectOption('#gen-capacity', '5');
  await click('#lab-generate');
  assert.equal(await p.locator('.lab-piece').count(), 17);
  await capture('generator');
  await p.setViewportSize({ width: 390, height: 844 });
  await capture('generator-mobile');
  await click('#lab-undo');
  assert.equal(await p.locator('.lab-piece').count(), 3);
  await click('#lab-generate');
  await click('#lab-play-btn');
  await p.waitForSelector('#hud-gameplay:not(.hidden)');
  assert.equal(await p.evaluate(() => window.__SAIGON_RUSH__.getState().boardVehicles.length), 15);
  await click('#btn-pause');
  await click('#btn-pause-menu');
  await click('#btn-lab');
  await click('#lab-close-btn');
  assert.ok(await p.isVisible('#btn-play'));
  assert.deepEqual(errors, []);
  console.log('lab checks passed');
} finally {
  await b.close();
}
