// Tests of the local development server scripts/serve.mjs (review finding R-07).
// The server must serve only what the host would serve; encoded "../" must not reach docs/, tests/ or dotfiles.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { request } from 'node:http';
import { join } from 'node:path';
import { ROOT } from './helpers.mjs';

let server;
let port;

function freePort() {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const { port: p } = s.address(); s.close(() => resolve(p)); });
  });
}

/** Sends the raw request path unchanged (no client-side URL normalisation). */
function get(path) {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, method: 'GET' }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.once('error', reject);
    req.end();
  });
}

before(async () => {
  port = await freePort();
  server = spawn(process.execPath, [join(ROOT, 'scripts/serve.mjs')], {
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('server did not start in 10 s')), 10_000);
    server.stdout.on('data', (chunk) => { if (String(chunk).includes('Serving')) { clearTimeout(timer); resolve(); } });
    server.once('exit', (code) => reject(new Error(`server exited with ${code}`)));
  });
});

after(() => server?.kill());

test('NFR-05 R-07: the dev server serves the public files with status 200', async () => {
  for (const path of ['/', '/index.html', '/contact.html', '/assets/css/style.css', '/assets/js/main.js', '/content/i18n/kk.json']) {
    const res = await get(path);
    assert.equal(res.status, 200, path);
  }
});

test('NFR-05 R-07: docs, tests, scripts, dotfiles and encoded "../" paths return the 404 page', async () => {
  const blocked = [
    '/docs/context.md',
    '/AGENTS.md',
    '/package.json',
    '/.htaccess',
    '/tests/helpers.mjs',
    '/scripts/serve.mjs',
    '/assets/..%2fdocs%2fcontext.md',
    '/assets/..%2F..%2Fsite%2FAGENTS.md',
    '/assets/..%2f.htaccess',
    '/assets/%2e%2e%2fdocs%2frequirements.md',
    '/content/i18n/..%2f..%2fpackage.json',
    '/assets/..%5cdocs%5ccontext.md',
    '/..%2f..%2fetc%2fpasswd'
  ];
  for (const path of blocked) {
    const res = await get(path);
    assert.equal(res.status, 404, path);
    assert.match(res.body, /data-page="notFound"/, `${path}: body is the 404 page`);
  }
});
