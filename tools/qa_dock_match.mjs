import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('saigon_rush_tutorial_v1_basic', 'won'));
  // Fixed, unobstructed fixture independent of the admin's published campaign.
  const level = {
    id: 'qa-row', name: 'Dock', order: 1, subtitle: 'Dock', theme: 'morning',
    gridWidth: 6, gridHeight: 5, dockCapacity: 4, maxUndos: 3,
    vehicles: Array.from({length: 6}, (_, x) => ({
      id: 'v' + x, x, y: 2, direction: 'N',
      type: x < 3 ? 'motorbike' : 'taxi', color: x < 3 ? 'amber' : 'cyan',
    })),
    obstacles: [], garages: [], parPeakDock: 4,
  };
  await page.route('**/levels/manifest.json*', route => route.fulfill({
    json: { version: 1, levels: [{...level, file: 'qa-row.json'}] },
  }));
  await page.route('**/levels/qa-row.json*', route => route.fulfill({ json: level }));
  await page.goto(process.env.GAME_URL ?? 'http://localhost:5186');
  await page.waitForFunction(() => window.__SAIGON_RUSH__?.ready);
  for (const reduced of [false, true]) {
    if (reduced) {
      await page.click('#btn-pause');
      await page.check('#toggle-reduced-motion');
      await page.click('#btn-resume');
    }
    await page.evaluate(() => window.__SAIGON_RUSH__.startLevel(0));
    await page.waitForTimeout(800);
    const result = await page.evaluate(async () => {
      const game = window.__SAIGON_RUSH__;
      const pos = n => game.getVehicleScreenPos('v' + n);
      const tap = n => game.selectVehicle('v' + n);
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      [0, 3, 1].forEach(tap);
      const until = performance.now() + 10000;
      while (performance.now() < until && !(pos(0).y > innerHeight * .65 &&
        Math.abs(pos(0).y - pos(3).y) < 1 && Math.abs(pos(0).y - pos(1).y) < 1)) await frame();
      const first = pos(0), second = pos(1), next = pos(3);
      tap(2);
      tap(4);
      let overlap = false;
      while (performance.now() < until) {
        await frame();
        if (pos(0) || pos(1) || pos(2)) {
          // v3 may slide RIGHT to admit the third amber vehicle, never left into the trio.
          const pitch = next.x - second.x;
          if (pos(3).x < next.x - pitch * .25 || pos(4).y > first.y - pitch * .4) overlap = true;
        } else if (Math.abs(pos(4).y - first.y) < 1 && Math.abs(pos(4).x - second.x) < 1 &&
                   Math.abs(pos(3).x - first.x) < 1) return { overlap, settled: true };
      }
      return { overlap, settled: false };
    });
    console.log({ reduced, result });
    assert.deepEqual(result, { overlap: false, settled: true });
  }
  await page.click('#btn-pause');
  await page.uncheck('#toggle-reduced-motion');
  await page.click('#btn-resume');
  await page.evaluate(() => window.__SAIGON_RUSH__.startLevel(0));
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const game = window.__SAIGON_RUSH__;
    ['v0', 'v1', 'v2'].forEach(game.selectVehicle);
    document.getElementById('btn-undo').click();
  });
  await page.waitForTimeout(1200);
  assert.deepEqual(await page.evaluate(() => {
    const game = window.__SAIGON_RUSH__;
    return game.getState().dock.filter(car => game.getVehicleScreenPos(car.id)).map(car => car.id);
  }), ['v0', 'v1']);
  await page.evaluate(() => ['v2', 'v3', 'v4', 'v5'].forEach(window.__SAIGON_RUSH__.selectVehicle));
  await page.waitForSelector('#modal-victory', { timeout: 12000 });
  assert.ok(await page.evaluate(() =>
    [0,1,2,3,4,5].every(i => !window.__SAIGON_RUSH__.getVehicleScreenPos('v' + i))));
  console.log('PASS undo during arrivals and two consecutive matches before victory');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
