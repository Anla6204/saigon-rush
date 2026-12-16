import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'vite';

// Run from the repo root. Isolate rendering changes by replacing just the
// three original renderer files with the versions in the Garage release.
for (const variant of ['before', 'after']) {
  const server = await createServer({
    configFile: false,
    cacheDir: 'node_modules/.vite-perf',
    server: { host: '127.0.0.1', port: 5308, strictPort: false, hmr: false },
    plugins: [
      {
        name: 'garage-render-baseline',
        enforce: 'pre',
        load(id) {
          const file = id.match(/\/(src\/render\/(?:VehicleAssets|GameSceneController|DioramaBuilder)\.ts)$/)?.[1];
          if (variant === 'before' && file) {
            return execFileSync('git', ['show', 'b3afe62:' + file], { encoding: 'utf8' });
          }
        },
      },
    ],
  });
  try {
    await server.listen();
    const test = spawn(process.execPath, ['tools/qa_performance.mjs', 'ab-' + variant], {
      env: { ...process.env, GAME_URL: server.resolvedUrls.local[0] },
      stdio: 'inherit',
    });
    await new Promise((resolve, reject) => {
      test.on('error', reject);
      test.on('exit', (code) => (code === 0 ? resolve() : reject(new Error('Benchmark failed: ' + code))));
    });
  } finally {
    await server.close();
  }
}
