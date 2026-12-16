import { chromium } from 'playwright';
import { preview } from 'vite';
import { build } from 'esbuild';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const out = '.harness-game/memory/qa/film';
fs.mkdirSync(out, { recursive: true });
fs.mkdirSync('artifacts', { recursive: true });
const json = (file) => JSON.parse(fs.readFileSync('dist/levels/' + file, 'utf8'));
const levels = json('manifest.json').levels.map((row) => json(row.file));
await build({
  entryPoints: ['src/core/index.ts'],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: out + '/solver.mjs',
});
const { solveLevel } = await import(pathToFileURL(out + '/solver.mjs'));
const orders = levels.map((l) => solveLevel(l).solutionMoves);
const server = await preview({ preview: { port: 5259 } });
const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--force-device-scale-factor=1.666666667',
    '--enable-gpu',
    '--use-angle=d3d11',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
  ],
});
const p = await browser.newPage({
  viewport: { width: 432, height: 768 },
  deviceScaleFactor: 5 / 3,
  hasTouch: true,
  isMobile: true,
});
const frames = [];
const wait = (ms) => p.waitForTimeout(ms);
let sound, end;
try {
  await p.addInitScript(() => {
    // Capture the game's own Web Audio mix, independent of the system speakers.
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination) {
        if (!window.mix) {
          window.mix = this.context.createMediaStreamDestination();
          const chunks = [];
          const rec = new MediaRecorder(window.mix.stream, {
            mimeType: 'audio/webm;codecs=opus',
            audioBitsPerSecond: 160000,
          });
          rec.ondataavailable = (e) => chunks.push(e.data);
          window.captureStart = Date.now();
          rec.start();
          window.finishAudio = () =>
            new Promise((resolve) => {
              rec.onstop = () => {
                const reader = new FileReader();
                reader.onload = () => resolve({ start: window.captureStart, data: reader.result.split(',')[1] });
                reader.readAsDataURL(new Blob(chunks));
              };
              rec.stop();
            });
        }
        connect.call(this, window.mix);
      }
      return connect.call(this, target, ...args);
    };
    window.marker = (x, y) => {
      const dot = document.createElement('div');
      dot.style.cssText =
        'pointer-events:none;position:fixed;z-index:999999;border-radius:50%;border:3px solid white;box-shadow:0 0 0 2px #08655b99;background:#ffda6144;width:36px;height:36px;left:' +
        (x - 18) +
        'px;top:' +
        (y - 18) +
        'px';
      document.body.append(dot);
      dot.animate(
        [
          { transform: 'scale(.5)', opacity: 1 },
          { transform: 'scale(1.65)', opacity: 0 },
        ],
        { duration: 500, easing: 'ease-out' },
      ).onfinish = () => dot.remove();
    };
  });
  p.on('pageerror', console.error);
  await p.goto(server.resolvedUrls.local[0]);
  await p.waitForFunction(() => window.__SAIGON_RUSH__?.ready);
  await p.evaluate(() => document.fonts.ready);
  await wait(1100);
  const c = await p.context().newCDPSession(p);
  c.on('Page.screencastFrame', ({ sessionId, metadata, data }) => {
    c.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    const t = metadata.timestamp * 1000;
    if (!frames.length || t - frames.at(-1).t > 21) frames.push({ t, buf: Buffer.from(data, 'base64') });
  });
  await c.send('Page.startScreencast', { format: 'jpeg', quality: 94 });
  const state = () => p.evaluate(() => window.__SAIGON_RUSH__.getState());
  const press = async (selector) => {
    const point = await p.locator(selector).evaluate((b) => {
      const r = b.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    });
    await p.evaluate(([x, y]) => window.marker(x, y), point);
    await p.touchscreen.tap(...point);
  };
  const until = async (t) => wait(Math.max(1, t - Date.now()));
  async function play(i) {
    await p.waitForFunction(() => window.__SAIGON_RUSH__.getState()?.status === 'playing');
    for (let n = 0; n < 4; n++) {
      const s = await state();
      console.log(s.levelId, Date.now() - frames[0].t);
      if (s.levelId === levels[i].id) break;
      assert.ok(s.levelId.startsWith('practice-'));
      const count = s.levelId === 'practice-basic' ? 6 : 3;
      const t = Date.now();
      for (let k = 0; k < count; k++) {
        await until(t + 1300 + k * 1200);
        await press('#lesson-target');
      }
      await p.waitForFunction((id) => window.__SAIGON_RUSH__.getState()?.levelId !== id, s.levelId, {
        timeout: 4500,
      });
    }
    assert.equal((await state()).levelId, levels[i].id);
    const t = Date.now();
    for (const [k, id] of orders[i].entries()) {
      await until(t + 1200 + k * (i === 4 ? 900 : 810));
      const point = await p.evaluate((id) => window.__SAIGON_RUSH__.getVehicleScreenPos(id), id);
      assert.ok(point);
      await p.evaluate(({ x, y }) => window.marker(x, y), point);
      await p.touchscreen.tap(point.x, point.y);
      await wait(90);
      if ((await state()).movesCount === k) throw Error('Missed touch ' + id);
      assert.equal((await state()).movesCount, k + 1);
    }
    assert.equal((await state()).status, 'won');
    await wait(i === 4 ? 3050 : 2050);
  }
  await wait(1900);
  await press('#btn-play');
  await play(0);
  await press('#btn-next-level');
  await play(1);
  await press('#btn-victory-menu');
  await wait(760);
  await press('#btn-levels');
  await wait(1440);
  await press('[data-level-idx="4"]');
  await play(4);
  end = Date.now();
  await c.send('Page.stopScreencast');
  sound = await p.evaluate(() => window.finishAudio());
} finally {
  await browser.close();
  server.httpServer.close();
}
const start = frames[0].t,
  dur = (end - start) / 1000;
console.log({ frames: frames.length, dur, audio: (sound.start - start) / 1000 });
fs.writeFileSync(out + '/mix.webm', Buffer.from(sound.data, 'base64'));
const ff = spawn(
  process.env.FFMPEG || 'ffmpeg',
  [
    '-loglevel',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-framerate',
    '30',
    '-vcodec',
    'mjpeg',
    '-i',
    'pipe:0',
    '-i',
    out + '/mix.webm',
    '-vf',
    'scale=720:1280:flags=lanczos,setsar=1,fade=in:d=0.3,fade=out:st=' + (dur - 0.55) + ':d=0.55,format=yuv420p',
    '-af',
    'aresample=async=1000:first_pts=0,adelay=' +
      Math.max(0, Math.round(sound.start - start)) +
      ':all=1,apad=whole_dur=' + dur + ',atrim=duration=' + dur + ',loudnorm=I=-16:TP=-1.5:LRA=9,afade=t=out:st=' +
      (dur - 0.8) +
      ':d=0.8',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '18',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    '-ar',
    '48000',
    '-movflags',
    '+faststart',
    'artifacts/saigon-rush.mp4',
  ],
  { stdio: ['pipe', 'inherit', 'inherit'] },
);
let j = 0;
for (let n = 0; n < dur * 30; n++) {
  while (j + 1 < frames.length && frames[j + 1].t <= start + (n * 1000) / 30) j++;
  if (n % 90 === 30) fs.writeFileSync(out + '/' + n + '.jpg', frames[j].buf);
  if (!ff.stdin.write(frames[j].buf)) await once(ff.stdin, 'drain');
}
ff.stdin.end();
assert.equal((await once(ff, 'exit'))[0], 0);
