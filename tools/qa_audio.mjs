import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const output = '.harness-game/memory/qa';
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync),
  args: ['--enable-gpu', '--use-angle=d3d11', '--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    // Isolate the street bus without modifying the game's settings outside this profile.
    localStorage.setItem('saigon_rush_sfx', '0');
    localStorage.setItem('saigon_rush_music', '0');
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dest, ...args) {
      if (dest === this.context.destination) {
        if (!window.analyser) {
          window.analyser = this.context.createAnalyser();
          window.audioOut = this.context.createMediaStreamDestination();
          window.rec = new MediaRecorder(window.audioOut.stream);
          window.rec.start();
        }
        connect.call(this, window.analyser);
        connect.call(this, window.audioOut);
      }
      return connect.call(this, dest, ...args);
    };
    window.peak = () => {
      const data = new Float32Array(2048);
      window.analyser.getFloatTimeDomainData(data);
      return Math.max(...data.map(Math.abs));
    };
  });
  await p.goto(process.env.GAME_URL ?? 'http://localhost:5186');
  const tap = (s) => p.tap(s, { timeout: 30000 });
  await tap('#btn-play');
  await p.waitForFunction(() => window.analyser && window.peak() > 0.035);
  const clips = await p.evaluate(async () => {
    const levels = [];
    for (const key of ['scrap', 'market', 'corn', 'eggs', 'drums']) {
      const response = await fetch('/audio/street/' + key + '.mp3');
      const clip = await window.analyser.context.decodeAudioData(await response.arrayBuffer());
      levels.push([key, clip.duration, clip.getChannelData(0).reduce((m, v) => Math.max(m, Math.abs(v)), 0)]);
    }
    return levels;
  });
  assert.ok(clips.every(([, duration, peak]) => duration > 1.5 && peak > 0.25));
  await p.waitForTimeout(8200);
  const capture = await p.evaluate(
    () =>
      new Promise((resolve) => {
        window.rec.ondataavailable = async (e) => resolve(Array.from(new Uint8Array(await e.data.arrayBuffer())));
        window.rec.stop();
      }),
  );
  writeFileSync(output + '/audio-street.webm', Buffer.from(capture));
  await tap('#btn-pause');
  await p.waitForFunction(() => window.peak() === 0);
  await p.screenshot({ path: output + '/audio-settings.png' });
  await p.uncheck('#toggle-street');
  await tap('#btn-resume');
  await p.waitForTimeout(1000);
  assert.equal(await p.evaluate(() => window.peak()), 0);
  assert.equal(await p.evaluate(() => localStorage.getItem('saigon_rush_street')), '0');
  await tap('#btn-pause');
  await p.check('#toggle-street');
  await tap('#btn-resume');
  await p.waitForFunction(() => window.peak() > 0.02);
  await tap('#btn-pause');
  await tap('#btn-pause-menu');
  await p.waitForFunction(() => window.peak() === 0);
  assert.deepEqual(errors, []);
  console.log('PASS engine, MP3 decode, pause, street toggle, resume and menu', clips);
} finally {
  await browser.close();
}
