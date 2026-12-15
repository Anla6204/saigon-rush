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
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const out = '.harness-game/memory/qa/';
  mkdirSync(out, { recursive: true });
  const shot = async (name) => {
    await p.waitForTimeout(450);
    await p.screenshot({ path: out + 'touch-' + name + '.png' });
    const clipped = await p.evaluate(() =>
      [
        ...document.querySelectorAll(
          '.lab-tools button,.lab-header button,.lab-bays button,.lab-library[open] button',
        ),
      ]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.width &&
            (r.left < -1 ||
              r.right > innerWidth + 1 ||
              r.bottom > innerHeight + 1 ||
              r.top < -1 ||
              el.scrollWidth > el.clientWidth + 2)
          );
        })
        .map((el) => el.id || el.outerHTML.slice(0, 60)),
    );
    assert.deepEqual(clipped, [], name + ' ' + clipped);
  };
  await p.goto(process.env.GAME_URL ?? 'http://localhost:5186');
  await p.tap('#btn-lab');
  await p.tap('[data-index="0"] .edit-row');
  await shot('editor');
  await p.tap('#lab-auto');
  await p.tap('[data-difficulty=hard]');
  await shot('generate');
  await p.tap('#lab-collapse');
  await p.setViewportSize({ width: 844, height: 390 });
  await shot('landscape');
  await p.setViewportSize({ width: 320, height: 568 });
  await shot('small');
  await p.tap('#lab-library');
  await p.waitForSelector('.admin-row');
  assert.ok(await p.locator('.admin-list').evaluate((el) => el.scrollWidth <= el.clientWidth));
  await p.screenshot({ path: out + 'admin-small.png' });
  assert.deepEqual(errors, []);
  console.log('Touch QA passed');
} finally {
  await browser.close();
}
