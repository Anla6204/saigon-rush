import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const out = '.harness-game/memory/qa/';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync),
  args: ['--use-angle=swiftshader', '--enable-webgl'],
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const url = process.env.GAME_URL ?? 'http://localhost:5186';
  p.on('pageerror', (e) => console.log(e.message));
  const level = JSON.parse(readFileSync('examples/garage.json', 'utf8'));
  const { id, name, subtitle, theme } = level;
  await p.route('**/levels/manifest.json', (r) =>
    r.fulfill({ json: { version: 1, levels: [{ id, name, subtitle, theme, file: 'garage.json' }] } }),
  );
  await p.route('**/levels/garage.json', (r) => r.fulfill({ json: level }));
  await p.addInitScript(() => localStorage.setItem('saigon_rush_tutorial_v1_basic', 'won'));
  const tap = (s) => p.tap(s, { timeout: 18000 });
  const state = () => p.evaluate(() => window.__SAIGON_RUSH__.getState());
  const shot = async (n) => {
    await p.waitForTimeout(1600);
    await p.screenshot({ path: out + 'garage-' + n + '.png' });
  };
  await p.goto(url);
  await tap('#btn-play');
  await p.waitForSelector('#lesson-target:not(.hidden)');
  await shot('tutorial');
  assert.equal((await state()).levelId, 'practice-garage');
  for (let i = 0; i < 3; i++) {
    await tap('#lesson-target');
    if (!i) await shot('second');
    else await p.waitForTimeout(650);
  }
  await p.waitForFunction(() => window.__SAIGON_RUSH__.getState().levelId === 'garage-demo');
  await shot('live');
  await p.evaluate(() => window.__SAIGON_RUSH__.selectVehicle('taxi'));
  assert.equal((await state()).garages[0].remainingQueue.length, 1);
  await tap('#btn-undo');
  assert.equal((await state()).garages[0].remainingQueue.length, 2);
  await shot('undo');
  await tap('#btn-pause');
  await tap('#btn-pause-menu');
  await tap('#btn-lab');
  await p.waitForSelector('[data-lesson="0"]:not(:empty)');
  assert.match(await p.innerText('[data-lesson="0"]'), /Xe trong gara/);
  await tap('#new-level');
  await tap('#lab-garage');
  assert.equal(await p.isVisible('.lab-pop'), false);
  await tap('#lab-mystery');
  assert.ok(await p.isChecked('#lab-mystery'));
  await shot('toolbar');
  await tap('#lab-mystery');
  await tap('#lab-library');
  await tap('#batch');
  await p.fill('#batch-count', '2');
  await tap('[data-preset="2"]');
  await p.selectOption('[name="garage"]', 'auto');
  await shot('batch-options');
  await tap('#lib-batch-form .lib-main');
  await p.waitForSelector('#publish:enabled', { timeout: 90000 });
  assert.equal(await p.locator('.edit-row').filter({ hasText: 'Gara 1 xe' }).count(), 1);
  assert.equal(await p.locator('.edit-row').filter({ hasText: 'Gara 2 xe' }).count(), 2);
  await shot('batch');
  await p.locator('.edit-row').first().tap();
  await tap('[data-piece="taxi"]');
  await tap('#lab-mystery');
  assert.ok(await p.isChecked('#lab-mystery'));
  assert.match(await p.innerText('.lab-solver-msg'), /bạt tự mở/);
  await shot('covered');
  await tap('#lab-mystery');
  await tap('#lab-garage');
  await shot('edit');
  await tap('#garage-move');
  await tap('#garage-back');
  await tap('[data-x="4"][data-y="2"]');
  assert.equal(await p.locator('[data-exit="E"]').count(), 0);
  await tap('[data-exit="W"]');
  await shot('direction');
  await tap('#garage-cancel');
  assert.ok(await p.isVisible('[data-garage][data-x="0"][data-y="2"]'));
  await tap('#lab-garage');
  await tap('#garage-repick');
  for (const id of ['bike1', 'taxi', 'bike2']) await tap('[data-piece="' + id + '"]');
  assert.equal(await p.locator('[data-order]').count(), 5);
  await shot('five');
  await tap('[data-piece="bike3"]');
  assert.equal(await p.locator('[data-order]').count(), 5);
  await tap('#garage-cancel');
  assert.equal(await p.locator('[data-garage]').count(), 1);
  await tap('#lab-garage');
  await tap('[data-up="1"]');
  await tap('#garage-save');
  await tap('[data-garage]');
  await tap('#garage-remove');
  assert.equal(await p.locator('[data-garage]').count(), 0);
  await tap('#lab-garage');
  await tap('[data-piece="taxi"]');
  assert.ok(await p.isEnabled('#garage-confirm'));
  await tap('[data-piece="bike1"]');
  await tap('[data-slot="0"]');
  await tap('[data-piece="taxi"]');
  await shot('pick');
  await tap('#garage-confirm');
  await shot('sites');
  assert.ok(await p.isDisabled('#garage-place'));
  await tap('[data-x="1"][data-y="2"]');
  await tap('[data-exit="E"]');
  await shot('place');
  await tap('#garage-place');
  await p.waitForSelector('#lab-garage');
  assert.ok(await p.isVisible('[data-garage][data-x="1"][data-y="2"]'));
  await tap('[data-garage]');
  assert.match(await p.locator('.garage-car').first().innerText(), /Xanh/);
  assert.match(await p.locator('.garage-car').last().innerText(), /Taxi/);
  await tap('.garage-edit header button');
  await tap('#lab-undo');
  assert.equal(await p.locator('[data-garage]').count(), 0);
  await tap('#lab-undo');
  await tap('[data-garage]');
  await tap('.garage-edit header button');
  await tap('#lab-auto');
  await p.selectOption('#gen-garage', '5');
  await shot('generator');
  await tap('#lab-generate');
  await p.waitForSelector('[data-garage]');
  await shot('generated');
  await tap('#lab-play-btn');
  await p.waitForSelector('#hud-gameplay:not(.hidden)');
  assert.equal((await state()).garages.length, 1);
  assert.equal((await state()).garages[0].remainingQueue.length, 5);
  assert.deepEqual(errors, []);
  console.log('PASS garage practice, game, undo, Lab, generation');
} finally {
  await browser.close();
}
