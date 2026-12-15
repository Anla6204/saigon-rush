import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const browser = await chromium.launch({
  executablePath: [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync),
  args: ['--use-angle=swiftshader', '--enable-webgl'],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(process.env.GAME_URL ?? 'http://localhost:5186');
  await page.click('#btn-menu-settings');
  await page.check('#toggle-reduced-motion');
  await page.click('#btn-resume');
  for (const [width, height] of [
    [390, 844],
    [1100, 680],
    [1600, 680],
  ]) {
    await page.setViewportSize({ width, height });
    for (const n of process.argv[2] ?? '12345') {
      await page.evaluate((i) => window.__SAIGON_RUSH__.startLevel(i), Number(n) - 1);
      await page.waitForSelector('#hud-toast', { state: 'hidden' });
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      const stats = await page.evaluate(() => {
        const g = window.__SAIGON_RUSH__;
        const obscured = g
          .getState()
          .boardVehicles.filter((v) => {
            const p = g.getVehicleScreenPos(v.id);
            return document.elementFromPoint(p.x, p.y)?.id !== 'game-canvas';
          })
          .map((v) => v.id);
        return { ...g.getRenderStats(), obscured };
      });
      console.log(width, n, JSON.stringify(stats));
      if (stats.obscured.length) errors.push('HUD overlaps ' + stats.obscured.join(','));
      await page.screenshot({ path: '.harness-game/memory/qa/street-' + n + '-' + width + '.png' });
    }
  }
  if (errors.length) throw Error(errors.join('\n'));
} finally {
  await browser.close();
}
