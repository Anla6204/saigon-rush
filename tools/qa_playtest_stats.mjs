import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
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
  await p.addInitScript(() => {
    for (const key of ['basic', 'mixed', 'covered']) localStorage.setItem('saigon_rush_tutorial_v1_' + key, 'won');
  });
  const tap = (selector) => p.tap(selector, { timeout: 20000 });
  const shot = (name) => p.screenshot({ path: out + 'playtest-' + name + '.png' });
  const rows = () => p.evaluate(() => JSON.parse(localStorage.getItem('saigon_rush_playtest_v1') ?? '[]'));
  await p.goto(url + '/?playtest=1');
  await tap('#btn-play');
  await tap('#btn-hint');
  await p.waitForSelector('#btn-hint:enabled');
  await tap('#btn-restart');
  await p.evaluate(async () => {
    const g = window.__SAIGON_RUSH__;
    const { solveLevel } = await import('/src/core/solver.ts');
    const { levels } = await (await fetch('/levels/manifest.json')).json();
    const result = solveLevel(await (await fetch('/levels/' + levels[0].file)).json());
    for (const id of result.solutionMoves) {
      g.selectVehicle(id);
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  });
  await tap('#btn-victory-menu');
  assert.deepEqual(
    (await rows()).map((x) => x.result),
    ['restart', 'won'],
  );
  assert.equal((await rows())[1].retry, true);
  await tap('#btn-play');
  await tap('#btn-pause');
  await tap('#btn-pause-menu');
  assert.equal((await rows())[2].result, 'quit');
  await tap('#btn-lab');
  await tap('[data-index="0"] .edit-row');
  await tap('#lab-play-btn');
  await tap('#btn-pause');
  await tap('#btn-pause-menu');
  assert.equal((await rows())[3].source, 'lab');
  await tap('#btn-lab');
  await tap('#playtest-stats');
  await tap('.pt-row summary');
  await shot('game');
  assert.match(await p.innerText('.pt-total'), /100%/);
  await tap('[data-source=lab]');
  await shot('lab');
  assert.match(await p.innerText('.pt-breakdown'), /1 bỏ dở/);
  const download = p.waitForEvent('download');
  await tap('#pt-export');
  const path = await (await download).path();
  await p.setInputFiles('.pt-files input', path);
  await p.waitForFunction(() =>
    document.querySelector('.playtest [role=status]').textContent.includes('Không có lượt mới'),
  );
  await tap('#pt-clear');
  await tap('#pt-cancel');
  assert.equal((await rows()).length, 4);
  await tap('#pt-clear');
  await tap('#pt-remove');
  assert.equal((await rows()).length, 0);
  await p.setInputFiles('.pt-files input', path);
  await p.waitForFunction(() =>
    document.querySelector('.playtest [role=status]').textContent.includes('4 lượt mới'),
  );
  assert.equal((await rows()).length, 4);
  assert.deepEqual(errors, []);
  console.log('PASS mobile analytics', JSON.stringify(await rows()));
} finally {
  await browser.close();
}
