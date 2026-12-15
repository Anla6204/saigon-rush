import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync),
  args: ['--use-angle=swiftshader', '--enable-webgl'],
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const click = (id) => p.click('#lab-' + id);
  const shot = (name) => p.screenshot({ path: '.harness-game/memory/qa/balance-' + name + '.png' });
  mkdirSync('.harness-game/memory/qa', { recursive: true });
  await p.goto(process.env.GAME_URL ?? 'http://localhost:5186');
  await p.click('#btn-lab');
  for (const i of [0, 1, 2, 3, 4]) {
    if (i === 3) await p.setViewportSize({ width: 390, height: 844 });
    await click('settings');
    await p.selectOption('#lab-campaign', String(i));
    await p.waitForSelector('.lab-pop', { state: 'hidden' });
    await click('solve-btn');
    await p.waitForSelector('.lab-grade');
    const score = await p.innerText('.lab-grade strong');
    console.log(i + 1, score);
    assert.equal(await p.locator('.lab-rate').count(), 3);
    assert.equal(parseInt(score), [13, 35, 47, 53, 70][i]);
    if (i === 1 || i === 4) await shot(i + 1);
    if (i === 1) {
      await p.click('[data-bay="1"]');
      await p.waitForSelector('.lab-tune strong');
      assert.equal(await p.innerText('.lab-tune strong'), '6 ô chờ');
    }
    await click('collapse');
    if (i === 1) {
      await click('undo');
      assert.match(await p.innerText('#lab-settings'), /5 ô chờ/);
    }
  }
  await click('play-btn');
  await p.waitForSelector('#hud-gameplay:not(.hidden)');
  assert.equal(await p.evaluate(() => window.__SAIGON_RUSH__.getState().boardVehicles.length), 18);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
