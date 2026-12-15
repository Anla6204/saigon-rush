import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  executablePath: [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync),
  args: ['--use-angle=swiftshader', '--enable-webgl'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => {
    throw e;
  });
  await page.goto(process.env.GAME_URL ?? 'http://localhost:5186');
  await page.click('#btn-menu-settings');
  await page.check('#toggle-reduced-motion');
  await page.click('#btn-resume');
  await page.evaluate(() => window.__SAIGON_RUSH__.startLevel(4));
  assert.equal(await page.locator('#dock-hud-wrap, #dock-slots, #dock-hud-count').count(), 0);
  const order = ['l5-i1', 'l5-c2', 'l5-r1', 'l5-o1', 'l5-o2', 'l5-r2', 'l5-i2'];
  // Wait until each car has parked before making the next move.
  for (const [i, id] of order.entries()) {
    await page.evaluate((id) => window.__SAIGON_RUSH__.selectVehicle(id), id);
    await page.waitForFunction(
      (count) => {
        const g = window.__SAIGON_RUSH__;
        const spots = g.getState().dock.map((car) => g.getVehicleScreenPos(car.id));
        return (
          spots.length === count &&
          spots.every(
            (p, n) =>
              p && p.y > innerHeight * 0.80 && Math.abs(p.y - spots[0].y) < 0.5 && (!n || p.x - spots[n - 1].x > 40),
          )
        );
      },
      i + 1,
      { timeout: 60000 },
    );
    console.log('Parked', id, await page.evaluate(id => window.__SAIGON_RUSH__.getVehicleScreenPos(id), id));
    if (i === 5) await page.screenshot({ path: '.harness-game/memory/qa/parking-six.png' });
  }
  await page.waitForSelector('#modal-defeat:not(.hidden)');
  // Inspect only the underlying camera after the normal end-of-game dialog appears.
  await page.locator('#modal-defeat').evaluate((modal) => modal.classList.add('hidden'));
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
    [375, 667],
    [844, 390],
    [1600, 680],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const points = await page.evaluate(() => {
      const g = window.__SAIGON_RUSH__;
      return g.getState().dock.map((car) => {
        const p = g.getVehicleScreenPos(car.id);
        return { ...p, visible: document.elementFromPoint(p.x, p.y)?.id === 'game-canvas' };
      });
    });
    assert.equal(points.length, 7);
    const step = (points[6].x - points[0].x) / 6;
    console.log(width, height, JSON.stringify(points));
    assert.ok(step > 0);
    points.forEach((p, i) => {
      assert.ok(p.visible && Math.abs(p.y - points[0].y) < 0.5);
      assert.ok(Math.abs(p.x - points[0].x - i * step) < 1);
    });
    await page.screenshot({ path: '.harness-game/memory/qa/parking-full-' + width + '.png' });
  }
} finally {
  await browser.close();
}

