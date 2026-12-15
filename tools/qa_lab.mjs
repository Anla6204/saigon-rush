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
  await click('#new-level');
  await click('#lab-settings');
  await p.fill('#lab-w', '6');
  await p.press('#lab-w', 'Tab');
  await p.fill('#lab-h', '5');
  await p.press('#lab-h', 'Tab');
  await click('#lab-collapse');
  await capture('desktop');
  await p.setViewportSize({ width: 390, height: 844 });
  await capture('mobile');
  await p.setViewportSize({ width: 844, height: 390 });
  await capture('wide');
  await p.setViewportSize({ width: 1280, height: 720 });
  await click('[data-cycle=map][data-step="1"]');
  await p.waitForTimeout(550);
  await p.locator('[data-type=taxi]').dragTo(p.locator('[data-x="3"][data-y="2"]'));
  assert.equal(await p.locator('.lab-piece').count(), 1);
  await click('#lab-undo');
  assert.equal(await p.locator('.lab-piece').count(), 0);
  await click('[data-type=taxi]');
  if ((await p.innerText('#lab-turn')).includes('↑')) await click('#lab-turn');
  for (const y of [0, 1, 2]) await click('[data-x="1"][data-y="' + y + '"]');
  assert.equal(await p.locator('.lab-piece').count(), 3);
  await click('[data-x="5"][data-y="0"]');
  assert.equal(await p.locator('.lab-piece').count(), 3);
  await click('#lab-settings');
  await p.fill('#lab-capacity', '4');
  await p.press('#lab-capacity', 'Tab');
  const download = p.waitForEvent('download');
  await click('.lab-settings summary');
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
  await click('#lab-collapse');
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
  await click('#lab-redo');
  await click('#lab-play-btn');
  await p.waitForSelector('#hud-gameplay:not(.hidden)');
  assert.equal(await p.evaluate(() => window.__SAIGON_RUSH__.getState().boardVehicles.length), 15);
  await click('#btn-pause');
  await click('#btn-pause-menu');
  await click('#btn-lab');
  await click('#lib-close');
  await p.waitForSelector('#btn-play',{state:'visible'});
  assert.deepEqual(errors, []);
  console.log('lab checks passed');
} finally {
  await b.close();
}
