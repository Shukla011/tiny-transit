import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeApi } from './api.ts';
import { Store } from './store.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = resolve(root, 'dist');
const dev = process.argv.includes('--dev');
if (!dev && !existsSync(resolve(dist, 'index.html'))) throw new Error('Run npm run build first.');

const database = process.env.TINY_TRANSIT_DB || resolve(root, '.tiny-transit', 'transit.sqlite');
if (database !== ':memory:') mkdirSync(dirname(database), { recursive: true });
const store = new Store(database);
const api = makeApi(store);
const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
};
const vite = dev ? await (await import('vite')).createServer({ root, server: { middlewareMode: true, ws: false }, appType: 'spa' }) : null;
const server = createServer((request, response) => {
  const path = request.url?.split('?')[0] ?? '/';
  if (path.startsWith('/api/')) return void api(request, response);
  if (vite) return vite.middlewares(request, response);
  const file = resolve(dist, path === '/' ? './index.html' : '.' + path);
  if (!file.startsWith(dist + sep) || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404).end('Page unavailable');
    return;
  }
  response.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
});
const port = Number(process.env.PORT || 5173);
server.listen(port, '127.0.0.1', () => {
  const address = server.address();
  if (address && typeof address === 'object') console.log(`Tiny Transit is ready at http://127.0.0.1:${address.port}`);
});
