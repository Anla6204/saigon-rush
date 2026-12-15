import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const out = '.harness-game/memory/qa/';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: ['C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync),
  args: ['--use-angle=swiftshader','--enable-webgl'],
});
try {
  const p = await browser.newPage({ viewport:{width:390,height:844}, hasTouch:true, isMobile:true });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  const url = process.env.GAME_URL ?? 'http://localhost:5186';
  const {levels} = JSON.parse(readFileSync('public/levels/manifest.json','utf8'));
  const covered = levels.findIndex(row => JSON.parse(readFileSync('public/levels/'+row.file,'utf8')).vehicles.some(v=>v.mystery));
  const wait = id => p.waitForFunction(id => window.__SAIGON_RUSH__?.getState()?.levelId === id && !document.querySelector('#hud-gameplay').classList.contains('hidden'),id);
  const shot = async name => {
    await p.waitForTimeout(1600);
    await p.screenshot({path:out+'tutorial-'+name+'.png'});
  };
  const learn = async (lesson, count) => {
    await wait('practice-'+lesson);
    await shot(lesson);
    for (let i=0; i<count; i++) {
      await p.tap('#lesson-target');
      await p.waitForFunction(n => window.__SAIGON_RUSH__.getState()?.movesCount === n, i+1);
      if (i===0 && lesson==='covered') await shot('opened');
      else await p.waitForTimeout(300);
    }
  };
  await p.goto(url);
  await p.tap('#btn-play');
  await wait('practice-basic');
  await p.evaluate(()=>window.__SAIGON_RUSH__.selectVehicle('practice-3-2'));
  assert.equal(await p.evaluate(()=>window.__SAIGON_RUSH__.getState().movesCount),0);
  await p.tap('#btn-pause');
  await p.tap('#btn-pause-menu');
  await p.tap('#btn-play');
  await learn('basic',6);
  await wait(levels[0].id);
  assert.equal(await p.evaluate(()=>localStorage.getItem('saigon_rush_progress_v1')),null);
  const moves = await p.evaluate(async () => {
    const {solveLevel} = await import('/src/core/solver.ts');
    const {levels} = await (await fetch('/levels/manifest.json')).json();
    return solveLevel(await (await fetch('/levels/'+levels[0].file)).json()).solutionMoves;
  });
  for (const id of moves) {
    await p.evaluate(id=>window.__SAIGON_RUSH__.selectVehicle(id),id);
    await p.waitForTimeout(350);
  }
  await p.tap('#btn-next-level');
  await learn('mixed',3);
  await wait(levels[1].id);
  await p.reload();
  await p.tap('#btn-levels');
  await p.tap('[data-level-idx="'+covered+'"]');
  await learn('covered',3);
  await wait(levels[covered].id);
  await p.reload();
  await p.tap('#btn-levels');
  await p.tap('[data-level-idx="'+covered+'"]');
  await wait(levels[covered].id);
  await p.tap('#btn-pause');
  await p.tap('#btn-pause-menu');
  await p.tap('#btn-lab');
  await p.waitForSelector('[data-lesson="0"]:not(:empty)',{timeout:90000});
  await shot('lab');
  assert.match(await p.innerText('[data-lesson="1"]'),/khác loại/);
  assert.match(await p.innerText('[data-lesson="'+covered+'"]'),/Mở bạt/);
  assert.deepEqual(errors,[]);
  console.log('PASS tutorial gates at 1, 2,',covered+1,'and persistence');
} finally { await browser.close(); }
