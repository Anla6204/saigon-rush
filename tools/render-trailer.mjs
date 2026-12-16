import { chromium } from 'playwright';
import { createServer } from 'vite';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const draft = process.argv.includes('--draft');
const dir = '.harness-game/memory/qa/trailer45' + (draft ? '-draft' : '');
fs.mkdirSync(dir, { recursive: true });
if (!process.argv.includes('--encode')) {
  const server = await createServer({
    configFile: false,
    server: { host: '127.0.0.1', port: 5271, strictPort: true, watch: null, hmr: false },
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
      const { start } = await import('/tools/trailer-camera.js');
      window.frame = await start(draft);
    }, draft);
    for (let f = 180; f < 1350; f++) {
      const jpeg = await page.evaluate((f) => window.frame(f), f);
      if (jpeg) fs.writeFileSync(dir + '/' + f + '.jpg', Buffer.from(jpeg, 'base64'));
    }
    fs.writeFileSync(dir + '/events.json', JSON.stringify(await page.evaluate(() => window.timeline)));
  } finally {
    await browser.close();
    await server.close();
  }
}
if (!draft && !process.argv.includes('--frames')) {
  const { mixTrailer } = await import('./trailer-sound.mjs');
  const opening = '.harness-game/memory/qa/opening/';
  if (!fs.existsSync(opening + '179.jpg')) {
    const render = spawnSync(process.execPath, ['tools/render-opening.mjs', '--frames'], {
      stdio: 'inherit',
    });
    if (render.status !== 0) throw Error('Opening failed');
  }
  for (let i = 0; i < 180; i++) fs.copyFileSync(opening + i + '.jpg', dir + '/' + i + '.jpg');
  mixTrailer(dir);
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
      'loudnorm=I=-16:TP=-1.5:LRA=8,aresample=48000,aformat=channel_layouts=stereo,atrim=end=44.972',
      '-c:v',
      'libx264',
      '-crf',
      '17',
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
      '45',
      'artifacts/saigon-rush-gameplay-45s.mp4',
    ],
    { stdio: 'inherit' },
  );
  if (res.status !== 0) throw res.error || Error('Encoding failed');
}
