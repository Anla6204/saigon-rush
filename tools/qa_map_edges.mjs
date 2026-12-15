// Run after qa_streets.mjs. Check all four sides for runs of exposed sky
// in the cached Chromium captures (not individual antialiased pixels).
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const browser = await chromium.launch({
  executablePath: [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync),
});
const sky = Array.from(readFileSync('src/render/palette.ts', 'utf8').matchAll(/\bskyHex:\s*(0x[\da-f]+)/gi), (m) =>
  Number(m[1]),
);
if (!sky.length) throw new Error('No sky palette found');
try {
  const page = await browser.newPage();
  for (const width of [390, 1100, 1600]) {
    for (let level = 1; level <= 5; level++) {
      const name = 'street-' + level + '-' + width + '.png';
      await page.goto(pathToFileURL('.harness-game/memory/qa/' + name).href);
      const count = await page.evaluate(
        async ({ sky, width }) => {
          const img = document.images[0];
          await img.decode();
          const h = img.naturalHeight;
          if (img.naturalWidth !== width) throw Error('Wrong capture size');
          const ctx = new OffscreenCanvas(width, h).getContext('2d');
          ctx.drawImage(img, 0, 0);
          const pixels = ctx.getImageData(0, 0, width, h).data;
          const isSky = (x, y) => {
            const i = (y * width + x) * 4;
            return sky.includes((pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2]);
          };
          let exposed = 0;
          for (let y = 0; y < h - 4; y += 3) {
            for (let x = 0; x < width - 4; x += 3) {
              if (x > width * 0.22 && x < width * 0.78 && y > h * 0.22 && y < h * 0.78) continue;
              if (isSky(x, y) && isSky(x + 4, y) && isSky(x, y + 4) && isSky(x + 4, y + 4)) exposed++;
            }
          }
          return exposed;
        },
        { sky, width },
      );
      if (count) throw Error(name + ': ' + count + ' sky patches');
    }
    console.log(width + 'px: 5 scenes, no exposed sky patches');
  }
} finally {
  await browser.close();
}
