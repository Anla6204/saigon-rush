import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const level = JSON.parse(readFileSync('src/core/__tests__/fixtures/level-05.json', 'utf8'));
for (const car of level.vehicles) {
  if (['l5-a1','l5-c1','l5-i3','l5-o3'].includes(car.id)) car.mystery = true;
}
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
  const { id, name, subtitle, theme } = level;
  await p.route('**/levels/manifest.json', r => r.fulfill({ json: { version:1, levels:[
    { id, name, subtitle, theme, file:'tarp-test.json' }
  ] } }));
  await p.route('**/levels/tarp-test.json', r => r.fulfill({ json: level }));
  await p.addInitScript(() => {
    for (const key of ['basic','mixed','covered']) localStorage.setItem('saigon_rush_tutorial_v1_' + key,'won');
  });
  await p.goto(process.env.GAME_URL ?? 'http://localhost:5186');
  await p.waitForFunction(() => window.__SAIGON_RUSH__?.ready);
  await p.evaluate(async () => {
    const moduleUrl = performance.getEntriesByType('resource').find(e => e.name.includes('/src/render/VehicleAssets.ts')).name;
    const {VehicleAssets} = await import(moduleUrl);
    const make = VehicleAssets.prototype.createVehicleInstance;
    window.rigs = new Map();
    VehicleAssets.prototype.createVehicleInstance = function (...args) {
      const rig = make.apply(this,args);
      window.rigs.set(args[0],rig);
      return rig;
    };
    await window.__SAIGON_RUSH__.startLevel(0);
  });
  const check = async (hidden, name) => {
    await p.waitForFunction(h => window.__SAIGON_RUSH__.getState().boardVehicles.find(v=>v.id==='l5-a1').isMysteryHidden === h, hidden);
    await p.waitForFunction(() => [...window.rigs.values()].every(r => Math.abs(r.root.scale.x - 1) < 0.001 || !r.root.parent || !r.directionArrow.visible));
    await p.waitForTimeout(1100);
    const result = await p.evaluate(async () => {
      const { VEHICLE_DEFAULT_LENGTH } = await import('/src/core/types.ts');
      const { VehicleAssets } = await import('/src/render/VehicleAssets.ts');
      const assets = new VehicleAssets();
      await assets.loadAll();
      let count = 0;
      for (const [type,length] of Object.entries(VEHICLE_DEFAULT_LENGTH)) {
        for (let i=0;i<4;i++) {
          const rig = assets.createVehicleInstance('test',type,'ruby',length,true,true);
          rig.root.rotation.y = i * Math.PI/2;
          rig.root.updateMatrixWorld();
          if (rig.model.parent || rig.colorblindBadge.visible || rig.mysteryTarp.children[0].userData.vehicleId !== 'test') throw Error(type);
          count++;
        }
      }
      assets.dispose();
      for (const v of window.__SAIGON_RUSH__.getState().boardVehicles) {
        const rig = window.rigs.get(v.id);
        if (!rig || !!rig.model.parent === v.isMysteryHidden || !!rig.mysteryTarp !== v.isMysteryHidden) throw Error([v.id,!!rig,!!rig?.model?.parent,!!rig?.mysteryTarp,v.isMysteryHidden].join(','));
      }
      return count;
    });
    assert.equal(result,20);
    await p.screenshot({path:out+'tarp-'+name+'.png'});
  };
  await check(true,'covered');
  await p.evaluate(() => window.__SAIGON_RUSH__.selectVehicle('l5-o1'));
  await check(false,'revealed');
  await p.tap('#btn-undo');
  await check(true,'undo');
  assert.deepEqual(errors,[]);
  console.log('PASS 5 models x 4 directions, reveal + undo');
} finally {
  await browser.close();
}
