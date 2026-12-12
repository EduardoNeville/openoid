// The shipped image must boot. Loads src/server.mjs as a real child process on a
// fresh temp DB, so a missing import (a runtime ReferenceError that node --check
// cannot see) fails here instead of in the container.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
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

  const llms = await fetch(`${base}/llms.txt`);
  const llmsBody = await llms.text();
  assert.equal(llms.status, 200, 'GET /llms.txt is 200');
  assert.ok(llmsBody.trim().length > 0, 'GET /llms.txt is not empty');
  console.log(`✓ /llms.txt 200, ${llmsBody.length} bytes`);

  const openapiRes = await fetch(`${base}/openapi.json`);
  const openapi = await openapiRes.json();
  assert.equal(openapiRes.status, 200, 'GET /openapi.json is 200');
  assert.ok(openapi.openapi, 'GET /openapi.json carries an openapi field');
  console.log(`✓ /openapi.json 200 openapi ${openapi.openapi}`);

  const statsRes = await fetch(`${base}/public/v1/stats`);
  const stats = await statsRes.json();
  assert.equal(statsRes.status, 200, 'GET /public/v1/stats is 200');
  assert.ok(stats.endpoint_count >= 4000, `the catalog is live (${stats.endpoint_count} endpoints)`);
  console.log(`✓ /public/v1/stats 200, ${stats.endpoint_count} endpoints`);
} finally {
  if (child) {
    child.kill('SIGTERM');
    await Promise.race([once(child, 'exit'), sleep(3000)]);
  }
  rmSync(DIR, { recursive: true, force: true });
}

console.log('boot ok — server.mjs loads, binds, and serves / /llms.txt /openapi.json /public/v1/stats');
