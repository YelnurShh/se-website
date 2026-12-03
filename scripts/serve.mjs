// Tiny static file server for local development (node:http only, no dependencies).
// Usage: npm run serve   (PORT=8080 by default)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '127.0.0.1';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

// Only files the hosting would serve; never docs, tests, scripts or dotfiles.
const PUBLIC = [/^\/[\w-]+\.html$/, /^\/assets\//, /^\/content\/i18n\/[\w-]+\.json$/];

async function send(res, status, file) {
  const body = await readFile(file);
  res.writeHead(status, {
    'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
    'Content-Length': body.length,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

const server = createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(`http://localhost${req.url}`).pathname).replace(/\/{2,}/g, '/');
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Bad request');
      return;
    }
    if (pathname.endsWith('/')) pathname += 'index.html';

    const file = normalize(join(ROOT, pathname));
    // The allow-list is checked against the normalised path inside ROOT, not the raw request path: "%2f" survives
    // URL parsing, so "/assets/..%2fdocs%2fx.md" would match /^\/assets\// but resolve to ROOT/docs/x.md.
    const inside = file === ROOT || file.startsWith(ROOT + sep);
    const rel = '/' + relative(ROOT, file).split(sep).join('/');
    const allowed = inside && PUBLIC.some((re) => re.test(rel));
    if (allowed && (await stat(file).catch(() => null))?.isFile()) {
      await send(res, 200, file);
    } else {
      await send(res, 404, join(ROOT, '404.html'));
    }
  } catch (error) {
    console.error(error);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Internal server error');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Serving ${ROOT} at http://${HOST}:${PORT}/`);
});
