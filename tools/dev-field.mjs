// Dev server for the public-v3 prototype: serves the new UI and proxies the
// catalog API to a running Openoid instance, so the prototype is same-origin.
//   node tools/dev-field.mjs            → http://127.0.0.1:8891
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';

const PORT = Number(process.env.PORT || 8891);
const HOST = process.env.HOST || '127.0.0.1';
const API = process.env.OPENOID_API || 'http://127.0.0.1:8890';
const ROOT = resolve('public-v3');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (/^\/(public|v1|api)\//.test(url.pathname)) {
    const upstream = await fetch(API + url.pathname + url.search, {
      method: req.method,
      headers: { ...(req.headers['content-type'] ? { 'content-type': req.headers['content-type'] } : {}), ...(req.headers.authorization ? { authorization: req.headers.authorization } : {}) },
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : await new Promise((r) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => r(Buffer.concat(c))); }),
    });
    res.writeHead(upstream.status, { 'content-type': upstream.headers.get('content-type') || 'application/json', 'cache-control': 'no-store' });
    return res.end(Buffer.from(await upstream.arrayBuffer()));
  }

  const rel = url.pathname === '/' || !extname(url.pathname) ? '/index.html' : url.pathname;
  const file = resolve(ROOT, '.' + rel);
  if (!file.startsWith(ROOT)) { res.writeHead(403).end('forbidden'); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
  }
});

server.listen(PORT, HOST, () => console.log(`field dev server → http://${HOST}:${PORT}  (api ${API})`));
