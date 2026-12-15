import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const server = await preview({ preview: { host:'127.0.0.1', port:4197, strictPort:false } });
const browser = await chromium.launch({
  executablePath: ['C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync),
  args: ['--use-angle=swiftshader','--enable-webgl'],
});
try {
  for (const active of [false,true]) {
    const p = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    await p.addInitScript(() => {
      for (const key of ['basic','mixed','covered']) localStorage.setItem('saigon_rush_tutorial_v1_'+key,'won');
    });
    await p.goto(server.resolvedUrls.local[0]+(active?'?playtest=1':''));
    await p.tap('#btn-play');
    await p.tap('#btn-pause');
    await p.tap('#btn-pause-menu');
    const rows = await p.evaluate(()=>JSON.parse(localStorage.getItem('saigon_rush_playtest_v1')??'[]'));
    assert.equal(rows.length, active ? 1 : 0);
    await p.tap('#btn-menu-settings');
    const download=p.getByRole('button',{name:'Xuất lượt chơi thử'});
    assert.equal(await download.count(),active?1:0);
    if(active) {
      const event=p.waitForEvent('download');
      await download.tap();
      assert.equal((await event).suggestedFilename(),'saigon-rush-playtest.json');
    }
    await p.close();
  }
  console.log('PASS release opt-in and export');
} finally {
  await browser.close();
  server.httpServer.close();
}
