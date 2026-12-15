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
  p.on('pageerror', e=>console.error(e.message));
  const shot = name => p.screenshot({path:out+'curve-'+name+'.png'});
  await p.goto(url);
  await p.tap('#btn-lab');
  await p.waitForSelector('#curve input', {timeout:60000});
  assert.match(await p.innerText('#curve summary'), /Biểu đồ độ khó/);
  assert.doesNotMatch(await p.innerText('#curve'), /điểm/i);
  assert.equal(await p.locator('.admin-list').evaluate(el=>getComputedStyle(el).scrollbarWidth),'none');
  await shot('current');
  if (!(await p.locator('#fill-gaps').count())) {
    // Use the original five-board sample only in this browser session.
    const levels=JSON.parse(readFileSync('public/levels/manifest.json','utf8')).levels.filter(r=>![28,55].includes(r.score));
    await p.route('**/levels/manifest.json', r=>r.fulfill({json:{version:1,levels}}));
    await p.reload();
    await p.tap('#btn-lab');
    await p.waitForSelector('#fill-gaps',{timeout:60000});
  }
  await shot('before');
  const chart = p.locator('#curve input');
  const count = Number(await chart.getAttribute('max'));
  const fill = parseInt((await p.innerText('#fill-gaps')).match(/\d+/)[0]);
  await chart.focus();
  await p.keyboard.press('Home');
  assert.match(await p.innerText('.curve-info strong'), /Màn 1 ·/);
  await p.tap('#fill-gaps');
  await p.waitForSelector('#publish:enabled', {timeout:120000});
  await shot('preview');
  const kept = await p.locator('article input:checked').count();
  assert.ok(kept>0 && kept<=fill);
  assert.equal(Number(await chart.getAttribute('max')), count+kept);
  await p.tap('#select-all');
  assert.equal(Number(await chart.getAttribute('max')), count);
  await p.tap('#select-all');
  await p.setViewportSize({width:1280,height:720});
  await p.tap('#range button');
  await shot('wide');
  await p.tap('#batch');
  await p.tap('[data-preset="0"]');
  assert.match(await p.innerText('#pace-note'), /8 màn/);
  await p.fill('[name=count]','50');
  assert.equal(await p.innerText('#pace-note'),'');
  await p.tap('#back');
  await p.tap('#discard-selected');
  await p.tap('#confirm-action');
  await p.waitForSelector('#queued',{state:'detached'});
  await p.setInputFiles('#lib-file','examples/saigon-50.json');
  await p.waitForSelector('#publish:enabled',{timeout:90000});
  assert.equal(Number(await chart.getAttribute('max')),count+50);
  await p.setViewportSize({width:360,height:760});
  await shot('long');
  assert.deepEqual(errors,[]);
  console.log('PASS preview, deselect, batch, discard, import',count,kept);
} finally { await browser.close(); }
