import { chromium } from 'playwright';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { cpus, totalmem, release } from 'node:os';
const label = process.argv[2] ?? 'current';
const out = '.harness-game/memory/qa';
mkdirSync(out, { recursive: true });
const level = JSON.parse(readFileSync('examples/saigon-50.json', 'utf8')).levels.at(-1);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 500));
  });
  await p.route('**/levels/manifest.json', (r) =>
    r.fulfill({ json: { version: 1, levels: [{ ...level, file: 'perf.json' }] } }),
  );
  await p.route('**/levels/perf.json', (r) => r.fulfill({ json: level }));
  await p.addInitScript(() => {
    for (const l of ['basic', 'mixed', 'covered', 'garage'])
      localStorage.setItem('saigon_rush_tutorial_v1_' + l, 'won');
  });
  await p.goto(process.env.GAME_URL ?? 'http://localhost:5186');
  await p.tap('#btn-play');
  await p.waitForFunction((id) => window.__SAIGON_RUSH__.getState()?.levelId === id, level.id);
  const runs = [];
  for (let i = 0; i < 2; i++) {
    if (i) await p.evaluate(() => window.__SAIGON_RUSH__.startLevel(0));
    await p.waitForTimeout(3200);
    const report = await p.evaluate(async () => {
      const gl = document.querySelector('#game-canvas').getContext('webgl2');
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const rows = [];
      let prev;
      for (let n = 0; n < 121; n++) {
        const now = await new Promise(requestAnimationFrame);
        if (prev) rows.push({ ...window.__SAIGON_RUSH__.getRenderStats(), ms: now - prev });
        prev = now;
      }
      const sorted = (key) => rows.map((r) => r[key]).sort((a, b) => a - b);
      return {
        gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
        calls: sorted('calls')[60],
        p50: sorted('ms')[60],
        p95: sorted('ms')[113],
        geometries: sorted('geometries')[60],
        textures: sorted('textures')[60],
        triangles: sorted('triangles')[60],
        rows,
      };
    });
    console.log({ ...report, rows: undefined });
    runs.push(report);
    if (!i) await p.screenshot({ path: out + '/perf-' + label + '.png' });
  }
  // Exercise picking through instanced panels, rolling wheels and trio removal on the live scene.
  if (process.env.PERF_MOVES === '1') {
    const path = await p.evaluate(async (level) => {
      const { solveLevel } = await import('/src/core/index.ts');
      return solveLevel(level).solutionMoves;
    }, level);
    assert.equal(path.length, level.vehicles.length);
    for (let step = 0; step < path.length; step++) {
      const id = path[step];
      const pos = await p.evaluate((id) => window.__SAIGON_RUSH__.getVehicleScreenPos(id), id);
      await p.touchscreen.tap(pos.x, pos.y);
      await p.waitForFunction(
        (id) => !window.__SAIGON_RUSH__.getState().boardVehicles.some((v) => v.id === id),
        id,
        { timeout: 3000 },
      );
      await p.waitForTimeout(750);
      if (step === 2) await p.screenshot({ path: out + '/perf-traffic.png' });
    }
    await p.waitForTimeout(1900);
    assert.equal(await p.evaluate(() => window.__SAIGON_RUSH__.getState().status), 'won');
    await p.screenshot({ path: out + '/perf-win.png' });
  }
  assert.deepEqual(errors, []);
  writeFileSync(
    out + '/perf-' + label + '.json',
    JSON.stringify(
      {
        level: level.id,
        browser: browser.version(),
        platform: process.platform,
        os: release(),
        cpu: cpus()[0]?.model,
        ram: totalmem(),
        viewport: p.viewportSize(),
        warmupMs: 3200,
        samplesPerRun: 120,
        runs,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
