import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const outDir = path.join(projectRoot, '.harness-game', 'memory', 'qa');
fs.mkdirSync(outDir, { recursive: true });

const vite = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['vite', '--port', '5174', '--strictPort'], {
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
  throw new Error(`Server timeout: ${url}`);
}

let browser;
try {
  const url = 'http://localhost:5174/';
  await waitForServer(url);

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
  page.on('pageerror', (e) => errors.push(`PAGEERROR: ${String(e)}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`CONSOLE_ERROR: ${msg.text()}`);
  });

  // 1. Boot & Main Menu over live 3D Saigon Diorama
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__SAIGON_RUSH__?.ready), { timeout: 20000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(outDir, '01_menu_desktop.png') });

  const levelCount = await page.evaluate(() => window.__SAIGON_RUSH__.getLevelCount());
  if (levelCount < 5) throw new Error(`Expected >= 5 levels, got ${levelCount}`);

  // 2. Level Select Screen
  await page.click('#btn-levels');
  await page.waitForTimeout(420);
  await page.screenshot({ path: path.join(outDir, '02_levels_desktop.png') });

  // 3. Start Level 1 & verify real 3D pointer click (blocked tap + valid taps + Hint + Undo + Win)
  await page.click('[data-level-idx="0"]');
  await page.waitForTimeout(850);
  await page.screenshot({ path: path.join(outDir, '03_level1_gameplay.png') });

  // Test Hint button powered by Solver!
  await page.click('#btn-hint');
  await page.waitForTimeout(400);

  const {blockedPos,l1Order}=await page.evaluate(async()=>{
    const {solveLevel,getLegalMoves}=await import('/src/core/index.ts');
    const game=window.__SAIGON_RUSH__;
    const state=game.getState();
    const blocked=state.boardVehicles.find(v=>!getLegalMoves(state).includes(v.id));
    const manifest=await (await fetch('./levels/manifest.json')).json();
    const level=await (await fetch('./levels/'+manifest.levels[0].file)).json();
    return {blockedPos:blocked?game.getVehicleScreenPos(blocked.id):null,l1Order:solveLevel(level).solutionMoves};
  });
  if(blockedPos){
    await page.mouse.click(blockedPos.x, blockedPos.y);
    await page.waitForTimeout(250);
    const moves=await page.evaluate(()=>window.__SAIGON_RUSH__.getState().movesCount);
    if(moves!==0)throw Error('Blocked tap advanced the board');
  }
  for (const vid of l1Order) {
    const pt = await page.evaluate((id) => window.__SAIGON_RUSH__.getVehicleScreenPos(id), vid);
    if (!pt) throw new Error(`Missing screen position for ${vid}`);
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(220);
    const st = await page.evaluate(() => ({
      moves: window.__SAIGON_RUSH__.getState().movesCount,
      board: window.__SAIGON_RUSH__.getState().boardVehicles.map((v) => v.id),
      status: window.__SAIGON_RUSH__.getState().status,
    }));
    console.log(`Clicked ${vid} at (${pt.x.toFixed(0)},${pt.y.toFixed(0)}) ->`, JSON.stringify(st));
  }
  await page.waitForTimeout(950);
  const l1Status = await page.evaluate(() => window.__SAIGON_RUSH__.getState().status);
  if (l1Status !== 'won') throw new Error(`Expected Level 1 status 'won', got '${l1Status}'`);
  await page.screenshot({ path: path.join(outDir, '04_level1_victory.png') });

  // 4. Level 5 — Sunset Rush Hour (Desktop + Solver Drawer + Intentional Defeat + Undo Recovery)
  await page.evaluate(() => window.__SAIGON_RUSH__.startLevel(4));
  await page.waitForTimeout(900);
  await page.click('#btn-solver-drawer');
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(outDir, '05_level5_sunset_desktop.png') });
  await page.click('#btn-solver-close');

  const l5RenderStats = await page.evaluate(() => window.__SAIGON_RUSH__.getRenderStats());

  const badMoves=await page.evaluate(async()=>{
    const {getLegalMoves,applySelectVehicle}=await import('/src/core/index.ts');
    let state=window.__SAIGON_RUSH__.getState();
    const moves=[];
    while(state.status==='playing'){
      const ids=getLegalMoves(state);
      const options=ids.map(id=>({id,next:applySelectVehicle(state,id).nextState}));
      const pick=options.sort((a,b)=>b.next.dock.length-a.next.dock.length)[0];
      if(!pick)break;
      moves.push(pick.id);
      state=pick.next;
    }
    return moves;
  });
  for (const vid of badMoves) {
    await page.evaluate((id) => window.__SAIGON_RUSH__.selectVehicle(id), vid);
    await page.waitForTimeout(120);
  }
  await page.waitForSelector('#modal-defeat:not(.hidden)', { timeout: 5000 });
  await page.waitForTimeout(350);
  const defeatStatus = await page.evaluate(() => window.__SAIGON_RUSH__.getState().status);
  if (defeatStatus !== 'lost_dock_full') throw new Error(`Expected lost_dock_full, got ${defeatStatus}`);
  await page.screenshot({ path: path.join(outDir, '06_defeat_modal.png') });

  // Recover cleanly from Defeat using Undo button!
  await page.click('#btn-defeat-undo');
  await page.waitForTimeout(350);
  const recoveredStatus = await page.evaluate(() => window.__SAIGON_RUSH__.getState().status);
  if (recoveredStatus !== 'playing') throw new Error(`Expected Undo to recover to playing, got ${recoveredStatus}`);

  // Stress Test: 5 rapid mid-animation restarts (memory/race condition guard!)
  for (let i = 0; i < 5; i++) {
    await page.click('#btn-restart');
    await page.waitForTimeout(140);
  }
  await page.waitForTimeout(400);

  // 5. Mobile Portrait Viewport (390x844) on Level 5 Sunset Rush Hour!
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(outDir, '07_level5_mobile_portrait.png') });

  // 6. Test [P2] Puzzle Lab (Desktop viewport -> open Lab -> Solve Level 6!)
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.click('#btn-pause');
  await page.waitForTimeout(150);
  await page.click('#btn-pause-menu');
  await page.waitForTimeout(200);
  await page.click('#btn-lab');
  await page.click('[data-index="0"] .edit-row');
  await page.waitForTimeout(250);
  await page.click('#lab-solve-btn');
  await page.waitForFunction(
    () => (document.querySelector('.lab-solver-msg')?.textContent ?? '').includes('CÓ LỜI GIẢI'),
    { timeout: 5000 }
  );
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(outDir, '08_puzzle_lab.png') });
  const labMsg = await page.textContent('.lab-solver-msg');
  if (!labMsg || !labMsg.includes('CÓ LỜI GIẢI')) {
    throw new Error(`Expected Puzzle Lab Solver to prove first campaign level solvable, got: ${labMsg}`);
  }

  const report = {
    passed: errors.length === 0,
    levelCount,
    l1Status,
    defeatStatus,
    recoveredStatus,
    l5RenderStats,
    labSolverMessage: labMsg.trim(),
    consoleErrors: errors,
  };
  fs.writeFileSync(path.join(outDir, 'qa_report.json'), JSON.stringify(report, null, 2));
  console.log('QA_PLAYTEST_REPORT:', JSON.stringify(report, null, 2));
  if (errors.length > 0) {
    throw new Error(`Console/page errors detected: ${errors.join(' | ')}`);
  }
} finally {
  if (browser) await browser.close();
  vite.kill('SIGTERM');
  if (process.platform === 'win32' && vite.pid) {
    spawn('taskkill', ['/pid', String(vite.pid), '/f', '/t'], { stdio: 'ignore' });
  }
  setTimeout(() => process.exit(0), 300);
}
