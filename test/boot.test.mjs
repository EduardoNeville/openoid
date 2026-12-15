// The shipped image must boot. Loads src/server.mjs as a real child process on a
// fresh temp DB, so a missing import (a runtime ReferenceError that node --check
// cannot see) fails here instead of in the container.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, copyFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open } from '../src/db.mjs';
import { ingestCatalog, ingestLocal } from '../src/ingest.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIR = mkdtempSync(join(tmpdir(), 'openoid-boot-'));
const DB = join(DIR, 'openoid.db');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// net hands out a port nobody holds; the server then binds it for real.
const freePort = () => new Promise((res, rej) => {
  const probe = createServer();
  probe.on('error', rej);
  probe.listen(0, '127.0.0.1', () => {
    const { port } = probe.address();
    probe.close(() => res(port));
  });
});

// A first boot ingests data/catalog.json before starting the server
// (deploy/entrypoint.sh does this); mirror it so the routes see a real catalog.
const seeded = open(DB);
ingestCatalog(seeded, { path: join(ROOT, 'data/catalog.json') });
ingestLocal(seeded, { path: join(ROOT, 'data/catalog.local.json') });
seeded.close();

let child;
let logs = '';
try {
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ['src/server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', OPENOID_DB: DB },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (c) => { logs += c; });
  child.stderr.on('data', (c) => { logs += c; });
  let exited = null;
  child.on('exit', (code, signal) => { exited = `exit ${code}/${signal}`; });

  const deadline = Date.now() + 20_000;
  let health = null;
  while (!health && !exited && Date.now() < deadline) {
    try {
      const res = await fetch(`${base}/health`);
      if (res.ok) health = await res.json();
    } catch { /* still starting */ }
    if (!health) await sleep(150);
  }
  assert.ok(!exited, `the server stayed up while booting (${exited}):\n${logs.slice(-800)}`);
  assert.ok(health, `GET /health answered 200 within 20s:\n${logs.slice(-800)}`);
  console.log(`✓ /health 200 ${JSON.stringify(health)}`);

  const home = await fetch(`${base}/`);
  const homeBody = await home.text();
  assert.equal(home.status, 200, 'GET / is 200');
  assert.match(home.headers.get('content-type') || '', /text\/html/, 'GET / is HTML');
  assert.ok(homeBody.includes('Openoid'), 'GET / contains Openoid');
  console.log(`✓ / 200 html ${homeBody.length} bytes, contains Openoid`);

  const statsRes = await fetch(`${base}/public/v1/stats`);
  const stats = await statsRes.json();
  assert.equal(statsRes.status, 200, 'GET /public/v1/stats is 200');
  assert.ok(stats.endpoint_count >= 4000, `the catalog is live (${stats.endpoint_count} endpoints)`);
  console.log(`✓ /public/v1/stats 200, ${stats.endpoint_count} endpoints`);

  const endpoints = await fetch(`${base}/public/v1/endpoints?limit=1`);
  assert.equal(endpoints.status, 200, 'GET /public/v1/endpoints is 200');
  const catalogPage = await fetch(`${base}/e/webgraph--page_meta`);
  assert.equal(catalogPage.status, 200, 'a catalog page is 200');
  console.log('✓ /public/v1/endpoints and /e/:id 200');

  // The tool plane moved to the gateway: these routes are gone from Node.
  for (const path of ['/SKILL.md', '/llms.txt', '/llms-full.txt', '/openapi.json']) {
    const res = await fetch(`${base}${path}`);
    assert.equal(res.status, 404, `GET ${path} is 404 after the cutover`);
  }
  const runRes = await fetch(`${base}/v1/run`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(runRes.status, 404, 'POST /v1/run is 404 after the cutover');
  console.log('✓ /SKILL.md, /llms.txt, /openapi.json and /v1/run 404');

  const cats = await fetch(`${base}/categories`, { redirect: 'manual' });
  assert.equal(cats.status, 301, 'GET /categories is a 301');
  assert.equal(cats.headers.get('location'), '/', '/categories redirects to /');
  console.log('✓ /categories 301 -> /');

  // /docs and /blog belong to the built docs-site: 200 when it is present, a
  // clean non-500 response when the build output is absent.
  const docsRes = await fetch(`${base}/docs`);
  const blogRes = await fetch(`${base}/blog`);
  assert.ok(docsRes.status < 500, `GET /docs does not 500 (got ${docsRes.status})`);
  assert.ok(blogRes.status < 500, `GET /blog does not 500 (got ${blogRes.status})`);
  if (existsSync(join(ROOT, 'docs-site'))) {
    assert.equal(docsRes.status, 200, 'GET /docs serves the built docs-site');
    assert.equal(blogRes.status, 200, 'GET /blog serves the built docs-site');
  }
  console.log(`✓ /docs ${docsRes.status}, /blog ${blogRes.status} (docs-site ${existsSync(join(ROOT, 'docs-site')) ? 'present' : 'absent'})`);
} finally {
  if (child) {
    child.kill('SIGTERM');
    await Promise.race([once(child, 'exit'), sleep(3000)]);
  }
  rmSync(DIR, { recursive: true, force: true });
}

// The shell carries {{TITLE}}/{{DESCRIPTION}}/{{CANONICAL}}. Serve a stand-in
// public/index.html that has them and check one file answers per-route SEO.
const SEO_DIR = mkdtempSync(join(tmpdir(), 'openoid-seo-'));
const SEO_DB = join(SEO_DIR, 'openoid.db');
mkdirSync(join(SEO_DIR, 'public'));
mkdirSync(join(SEO_DIR, 'data'));
copyFileSync(join(ROOT, 'data/catalog.local.json'), join(SEO_DIR, 'data/catalog.local.json'));
writeFileSync(join(SEO_DIR, 'public/index.html'), [
  '<!doctype html><html><head>',
  '<title>{{TITLE}}</title>',
  '<meta name="description" content="{{DESCRIPTION}}" />',
  '<link rel="canonical" href="{{CANONICAL}}" />',
  '<meta name="openoid-gateway" content="{{GATEWAY}}" />',
  '</head><body><main id="app">shell</main></body></html>',
].join('\n'));

let seoChild;
try {
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  seoChild = spawn(process.execPath, [join(ROOT, 'src/server.mjs')], {
    cwd: SEO_DIR,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', OPENOID_DB: SEO_DB },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let seoLogs = '';
  seoChild.stdout.on('data', (c) => { seoLogs += c; });
  seoChild.stderr.on('data', (c) => { seoLogs += c; });
  const deadline = Date.now() + 20_000;
  let up = false;
  while (!up && Date.now() < deadline) {
    try {
      if ((await fetch(`${base}/health`)).ok) up = true;
    } catch { /* still starting */ }
    if (!up) await sleep(150);
  }
  assert.ok(up, `the server started with a placeholder shell:\n${seoLogs.slice(-800)}`);

  // /docs belongs to the built docs-site now: 200 when docs-site exists, a valid
  // non-500 response (the 404 shell here) when it does not.
  const docs = await fetch(`${base}/docs`);
  const docsHtml = await docs.text();
  if (existsSync(join(SEO_DIR, 'docs-site'))) {
    assert.equal(docs.status, 200, 'GET /docs is 200 with docs-site present');
  } else {
    assert.equal(docs.status, 404, 'GET /docs without docs-site is a clean 404');
    assert.doesNotMatch(docsHtml, /\{\{/, 'no placeholder survives the render');
  }

  const gone = await fetch(`${base}/mcp`);
  assert.equal(gone.status, 410, 'GET /mcp is 410');
  assert.match(await gone.text(), /<title>Gone<\/title>/, 'a removed page says Gone');

  const missing = await fetch(`${base}/no-such-page`);
  assert.equal(missing.status, 404, 'an unknown page is 404');
  const missingHtml = await missing.text();
  assert.match(missingHtml, /<title>Not found<\/title>/, 'an unknown page says Not found');
  assert.match(missingHtml, /<meta name="openoid-gateway" content="https:\/\/gateway\.openoid\.eduardoneville\.com" \/>/, '{{GATEWAY}} is substituted for the meta tag');
  console.log('✓ placeholder shell renders a per-route title, description, canonical, gateway and status');
} finally {
  if (seoChild) {
    seoChild.kill('SIGTERM');
    await Promise.race([once(seoChild, 'exit'), sleep(3000)]);
  }
  rmSync(SEO_DIR, { recursive: true, force: true });
}

console.log('boot ok - server.mjs loads, binds, and serves / /public/v1/stats /e/:id, 404s the moved tool routes, and renders the shell per route');
