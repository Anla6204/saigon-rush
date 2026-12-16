import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = process.env.GAME_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 4291 } });
const url = process.env.GAME_URL || server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => {
    if (r.method() !== 'GET') errors.push(r.method() + ' ' + r.url());
  });
  const read = async (name) => {
    const res = await p.request.get(new URL('levels/' + name, url).href);
    assert(res.ok());
    return res.text();
  };
  const campaign = async () => {
    const manifest = await read('manifest.json');
    return [manifest, ...(await Promise.all(JSON.parse(manifest).levels.map((l) => read(l.file))))];
  };
  const before = await campaign();
  const tap = (selector) => p.locator(selector).first().tap();
  const checkLab = async () => {
    await tap('#btn-lab');
    await p.locator('#new-level').waitFor();
    assert.equal(await p.locator('#publish,#delete-all,[title="Xóa màn"]').count(), 0);
  };
  await p.goto(url);
  await checkLab();
  await tap('#new-level');
  await tap('[data-type=taxi]');
  if ((await p.innerText('#lab-turn')).includes('↑')) await tap('#lab-turn');
  for (const y of [0, 1, 2]) await tap('.lab-cell[data-x="1"][data-y="' + y + '"]');
  assert.equal(await p.locator('.lab-piece').count(), 3);
  await tap('#lab-save');
  await p.fill('.lab-save-sheet input', 'Bàn thử ba taxi');
  await tap('.lab-save-sheet .primary');
  await p.waitForSelector('#queued');
  await p.reload();
  await checkLab();
  await p.getByText('Bàn thử ba taxi', { exact: true }).tap();
  await tap('#lab-play-btn');
  await p.locator('#hud-gameplay:not(.hidden)').waitFor();
  await p.waitForTimeout(1000);
  for (let n = 0; n < 3; n++) {
    const point = await p.evaluate(() => {
      const game = window.__SAIGON_RUSH__;
      return game.getVehicleScreenPos(game.getState().boardVehicles[0].id);
    });
    await p.touchscreen.tap(point.x, point.y);
    await p.waitForTimeout(680);
  }
  await p.locator('#modal-victory:not(.hidden)').waitFor();
  assert.equal(await p.innerText('#victory-title'), 'Bàn thử ba taxi');
  await tap('#btn-next-level');
  await p.waitForSelector('#lab-save');
  await p.reload();
  await checkLab();
  await tap('.edit-row');
  await tap('#lab-save');
  await p.fill('.lab-save-sheet input', 'Bản sao cục bộ');
  await tap('.lab-save-sheet .primary');
  await p.getByText('Bản sao cục bộ', { exact: true }).waitFor();
  assert.equal(await p.locator('article').count(), before.length + 1);
  assert.equal(await p.locator('#publish,#delete-all,[title="Xóa màn"]').count(), 0);
  await tap('#lib-close');
  await tap('#btn-levels');
  assert.equal(await p.locator('.level-tile').count(), before.length - 1);
  assert.deepEqual(await campaign(), before);
  assert.deepEqual(errors, []);
  console.log('PASS public Lab: create, save, reload, win, return, copy, no writes, campaign unchanged', url);
} finally {
  await browser.close();
  server?.httpServer.close();
}
