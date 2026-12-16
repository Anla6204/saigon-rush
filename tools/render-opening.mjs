import { mixOpening } from './opening-sound.mjs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const draft = process.argv.includes('--draft');
const dir = '.harness-game/memory/qa/opening' + (draft ? '-draft' : '');
fs.mkdirSync(dir, { recursive: true });
if (!process.argv.includes('--encode')) {
  const server = await createServer({
    configFile: false,
    server: { host: '127.0.0.1', port: 5267, strictPort: true, watch: null, hmr: false },
  });
  await server.listen();

  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
  });

  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    page.on('pageerror', console.error);
    page.on('console', (m) => {
      if (['error', 'log'].includes(m.type())) console.log(m.text());
    });
    await page.route('**/shot.html', (r) =>
      r.fulfill({ contentType: 'text/html', body: '<body style="margin:0"><canvas></canvas></body>' }),
    );
    await page.goto(server.resolvedUrls.local[0] + 'shot.html');
    await page.evaluate(async (draft) => {
      const { start } = await import('/tools/opening-camera.js');
      window.frame = await start(draft);
    }, draft);
    for (let f = 0; f < 180; f++) {
      const jpeg = await page.evaluate((f) => window.frame(f), f);
      if (jpeg) fs.writeFileSync(dir + '/' + f + '.jpg', Buffer.from(jpeg, 'base64'));
    }
  } finally {
    await browser.close();
    await server.close();
  }
}
if (!draft && !process.argv.includes('--frames')) {
  mixOpening(dir);
  const res = spawnSync(
    process.env.FFMPEG || 'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-framerate',
      '30',
      '-i',
      dir + '/%d.jpg',
      '-f',
      'f32le',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-i',
      dir + '/mix.f32',
      '-af',
      'loudnorm=I=-16:TP=-1.5:LRA=8,aresample=48000,aformat=channel_layouts=stereo,atrim=end=5.972',
      '-c:v',
      'libx264',
      '-crf',
      '16',
      '-preset',
      'fast',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      '-t',
      '6',
      'artifacts/saigon-rush-opening-v1.mp4',
    ],
    { stdio: 'inherit' },
  );
  if (res.status !== 0) throw res.error || Error('Encoding failed');
}
