import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { buildSync } from 'esbuild';
const qa = '.harness-game/memory/qa/',
  root = qa + 'device-v3/',
  out = qa + 'wifi/';
fs.mkdirSync(out, { recursive: true });
const [ip, port = '5197'] = process.argv.slice(2);
if (!/^192\.168\.1\.\d+$/.test(ip)) throw Error('Expected Wi-Fi address');
const prior = process.argv.includes('--resume') ? JSON.parse(fs.readFileSync(out+'session.json','utf8')) : null;
const expires = prior ? new Date(prior.expires) : new Date(Date.now()+7200000);
if (!(expires.getTime()>Date.now())) throw Error('Expired session');
const origin = 'http://' + ip + ':' + port,
  base = prior ? new URL(prior.url).pathname : '/' + randomBytes(12).toString('hex') + '/';
const read = (f) => fs.readFileSync(f, 'utf8'),
  json = (f) => JSON.parse(read(f));
const manifest = json(root + 'levels/manifest.json');
const stress = json('examples/saigon-50.json').levels.at(-1);
const levels = manifest.levels.map((l) => json(root + 'levels/' + l.file)).concat(stress);
const mod = { exports: {} };
new Function(
  'module',
  buildSync({ entryPoints: ['src/core/index.ts'], bundle: true, write: false, format: 'cjs' }).outputFiles[0]
    .text,
)(mod);
const routes = levels.map((l) => {
  const r = mod.exports.solveLevel(l, { maxStates: 100000, timeoutMs: 5000 });
  if (r.status !== 'solvable') throw Error(l.id);
  return { id: l.id, name: l.name, moves: r.solutionMoves };
});
const extended = {
  ...manifest,
  levels: [
    ...manifest.levels,
    { id: stress.id, name: stress.name, theme: stress.theme, subtitle: '15 xe', file: 'stress.json' },
  ],
};
const types = {
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
  '.css': 'text/css',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
};
const files = new Map();
for (const f of fs.readdirSync(root, { recursive: true })) {
  if (types[path.extname(f)] && fs.lstatSync(root + f).isFile()) files.set(f.replaceAll('\\', '/'), root + f);
}
const client = read('tools/device-session.js');
const server = http.createServer(async (req, res) => {
  const send = (code, type, content) => {
    res.writeHead(code, {
      'Content-Type': type + '; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(content);
  };
  const fail = () => send(404, 'text/plain', 'Unavailable');
  if (
    !req.socket.remoteAddress.startsWith('192.168.1.') ||
    req.headers.host !== ip + ':' + port ||
    !req.url.startsWith(base)
  )
    return fail();
  let file;
  try {
    file = decodeURIComponent(req.url.slice(base.length).split('?')[0]);
  } catch {
    return fail();
  }
  const auto = file.startsWith('auto/');
  if (auto) file = file.slice(5);
  const local = req.socket.remoteAddress === ip;
  if (
    req.method === 'POST' &&
    file === 'report' &&
    req.headers.origin === origin &&
    req.headers['content-type'] === 'application/json'
  ) {
    if (!(Number(req.headers['content-length']) <= 16384)) return fail();
    try {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 16384) return fail();
      }
      const data = JSON.parse(body);
      const dest = out + (local ? 'desktop-check' : 'phone') + '.jsonl';
      if (fs.existsSync(dest) && fs.statSync(dest).size > 4e6) return fail();
      fs.appendFileSync(dest, JSON.stringify({ at: new Date(), auto, data }) + '\n');
      return send(200, 'application/json', '{}');
    } catch {
      return fail();
    }
  }
  if (req.method !== 'GET') return fail();
  if (file === '') {
    const html = read(root + 'index.html').replace(
      '</head>',
      '<script defer src="./session.js"></script></head>',
    );
    return send(200, 'text/html', html);
  }
  if (file === 'session.js')
    return send(200, 'text/javascript', 'run(' + JSON.stringify(auto ? routes : null) + ');\n' + client);
  if (auto && file === 'levels/manifest.json') return send(200, 'application/json', JSON.stringify(extended));
  if (auto && file === 'levels/stress.json') return send(200, 'application/json', JSON.stringify(stress));
  const name = files.get(file);
  if (!name) return fail();
  const size = fs.statSync(name).size;
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  const start = range ? +range[1] : 0,
    end = range && range[2] ? Math.min(size - 1, +range[2]) : size - 1;
  if (start > end) return fail();
  res.writeHead(range ? 206 : 200, {
    'Content-Type': types[path.extname(name)],
    'Accept-Ranges': 'bytes',
    'Content-Length': end - start + 1,
    ...(range ? { 'Content-Range': 'bytes ' + start + '-' + end + '/' + size } : {}),
  });
  fs.createReadStream(name, { start, end }).pipe(res);
});
server.listen(+port, ip, () => {
  const session = { url: origin + base, expires, pid: process.pid };
  fs.writeFileSync(out + 'session.json', JSON.stringify(session));
  console.log(session);
  setTimeout(() => {
    server.close();
    server.closeAllConnections();
  }, expires.getTime()-Date.now());
});
