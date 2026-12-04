// Tiny static server for local use and the headless checks. `node scripts/serve.mjs [port]`
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png',
};
const SERVED = new Set(['index.html', 'styles.css', 'manifest.webmanifest', 'icon.svg']);

export function startServer(port = 0) {
  const server = createServer(async (req, res) => {
    try {
      let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
      rel = normalize(rel).replace(/\\/g, '/');
      const ok = SERVED.has(rel) || /^src\/[a-z]+\.js$/.test(rel);
      if (!ok) { res.writeHead(404).end('not found'); return; }
      const file = join(ROOT, rel);
      await stat(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(await readFile(file));
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = await startServer(Number(process.argv[2]) || 5181);
  console.log(`Previsit on http://127.0.0.1:${server.address().port}/`);
}
