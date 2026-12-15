import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const outDir = path.join(projectRoot, '.harness-game', 'memory', 'benchmarks', 'saigon-taxi', 'threejs');
fs.mkdirSync(outDir, { recursive: true });

// Start Vite dev server
const vite = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['vite', '--port', '5173', '--strictPort'], {
  cwd: projectRoot,
  stdio: 'pipe',
  shell: process.platform === 'win32',
});

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Vite server did not start within ${timeoutMs}ms`);
}

let browser;
try {
  const url = 'http://localhost:5173/benchmark-taxi.html';
  await waitForServer(url);

  // Prefer system Chrome/Edge if available; fall back to Playwright chromium
  const chromePaths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  const executablePath = chromePaths.find((p) => fs.existsSync(p));

  browser = await chromium.launch({
    headless: true,
    executablePath,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });

  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__TAXI_BENCHMARK__?.loaded), { timeout: 15000 });
  // Let a few animation frames run to prove live wheel rotation + engine bounce!
  await page.waitForTimeout(600);

  const report = await page.evaluate(() => window.__TAXI_BENCHMARK__);
  await page.screenshot({ path: path.join(outDir, 'threejs_desktop_ortho.png') });

  // Also test Mobile Portrait viewport (390x844)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__TAXI_BENCHMARK__?.loaded), { timeout: 15000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, 'threejs_mobile_portrait.png') });

  const fullReport = { ...report, consoleErrors: errors };
  fs.writeFileSync(path.join(outDir, 'threejs_report.json'), JSON.stringify(fullReport, null, 2));
  console.log('THREEJS_BENCHMARK_REPORT:', JSON.stringify(fullReport, null, 2));
} finally {
  if (browser) await browser.close();
  vite.kill('SIGTERM');
  if (process.platform === 'win32' && vite.pid) {
    spawn('taskkill', ['/pid', String(vite.pid), '/f', '/t'], { stdio: 'ignore' });
  }
  setTimeout(() => process.exit(0), 300);
}
