// Control-plane smoke: seed + ingest, catalog, accounts/sessions/publishing, and
// the gateway's run audit through /internal/runs/claim + finish + GET /v1/runs.
// No tool execution and no removed tool routes.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { open, createAccount } from '../src/db.mjs';
import * as core from '../src/core.mjs';
import { ingestCatalog, ingestLocal } from '../src/ingest.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIR = mkdtempSync(join(tmpdir(), 'openoid-smoke-'));
const DB = join(DIR, 'openoid.db');
const TOKEN = 'smoke-internal-token';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const freePort = () => new Promise((res, rej) => {
  const probe = createServer();
  probe.on('error', rej);
  probe.listen(0, '127.0.0.1', () => {
    const { port } = probe.address();
    probe.close(() => res(port));
  });
});

const db = open(DB);
try {
  const seeded = core.seed(db);
  assert.equal(seeded.endpoints, 49, 'seed inserts the 49 native endpoints');
  assert.equal(seeded.providers, 38, 'seed inserts the 38 native providers');
  ingestCatalog(db, { path: join(ROOT, 'data/catalog.json') });
  ingestLocal(db, { path: join(ROOT, 'data/catalog.local.json') });

  // discover ranks by relevance and filters on the seeded + ingested catalog
  const hits = core.discover(db, { query: 'page metadata' });
  assert.ok(hits.items.length > 0, 'discover returns matches');
  assert.equal(hits.items[0].id, 'webgraph--page_meta', 'most relevant endpoint ranks first');
  assert.ok(hits.total >= hits.items.length, 'total counts every match, not only the page');
  const compute = core.discover(db, { category: 'compute', limit: 200 });
  assert.ok(compute.items.length > 0 && compute.items.every((x) => x.category === 'compute'), 'category filter');
  assert.equal(core.discover(db, { query: 'zzzzzqqqqq' }).items.length, 0, 'no matches for nonsense');
  assert.equal(core.discover(db, { limit: 1 }).total, core.listEndpoints(db).length, 'total counts the whole catalog');

  // inspect carries the authoritative schema, and validation still checks it
  const e = core.inspect(db, 'webgraph--page_meta');
  assert.equal(e.input_schema.required[0], 'url');
  assert.equal(e.price_usd, 0.001);
  assert.equal(core.inspect(db, 'nope--nope'), null);
  assert.equal(core.validateInput(e.input_schema, { url: 'not-a-url' }).ok, false, 'rejects non-URL');
  assert.equal(core.validateInput(e.input_schema, {}).ok, false, 'rejects missing required');
  assert.equal(core.validateInput(e.input_schema, { url: 'https://x.com', extra: 1 }).ok, false, 'rejects undeclared field');
  assert.equal(core.validateInput(e.input_schema, { url: 'https://x.com' }).ok, true, 'accepts valid input');

  // publish accounts and sessions
  assert.equal(core.normalizeEmail('  You@Example.com '), 'you@example.com', 'email is trimmed and lowercased');
  assert.equal(core.normalizeEmail('no-at-sign'), null);
  assert.equal(core.normalizeEmail('a@b@c'), null);
  assert.equal(core.validPassword('short'), false, 'a short password is refused');
  assert.equal(core.validPassword('long enough to pass'), true);

  const publisher = core.createPublisherAccount(db, { email: 'pub@smoke', password: 'correct horse battery' });
  assert.ok(publisher.key.startsWith('ok_'), 'a publisher also gets an API key');
  const stored = core.accountByEmail(db, 'pub@smoke');
  assert.equal(stored.password_hash.includes('correct horse'), false, 'the password is never stored');
  assert.equal(core.verifyPassword('correct horse battery', stored.password_hash), true);
  assert.equal(core.verifyPassword('wrong horse battery', stored.password_hash), false);

  const token = core.createSession(db, publisher.id);
  assert.equal(core.lookupSession(db, token).account_id, publisher.id);
  assert.equal(db.prepare('select count(*) c from sessions where token_hash = ?').get(token).c, 0, 'the raw token is not stored');
  assert.equal(core.revokeSession(db, token), true);
  assert.equal(core.lookupSession(db, token), null, 'a revoked session no longer resolves');

  const fields = {
    name: 'Example server', repo_url: 'https://github.com/example/server', transport: 'stdio',
    tools: ['lookup'], needs_provider_key: false, license: 'MIT', notes: null, homepage_url: null,
  };
  const sub = core.createSubmission(db, publisher.id, fields);
  assert.equal(sub.status, 'pending');
  assert.throws(() => core.createSubmission(db, publisher.id, fields), (err) => err.code === 'already_pending', 'duplicate pending is refused');
  assert.equal(core.submissionsFor(db, publisher.id).length, 1);

  // The production volume predates publishing: opening it adds columns in place.
  const LEGACY_DB = join(DIR, 'legacy.db');
  const old = new DatabaseSync(LEGACY_DB);
  old.exec('create table accounts (id text primary key, email text unique, key_hash text unique not null, key_prefix text not null, balance_micros integer not null default 0, created_at text not null)');
  old.prepare('insert into accounts (id, email, key_hash, key_prefix, created_at) values (?,?,?,?,?)')
    .run('acct_legacy', 'legacy@test', 'deadbeef', 'ok_legacy', '2026-01-01T00:00:00.000Z');
  old.close();
  for (const boot of [1, 2]) {
    const upgraded = open(LEGACY_DB);
    const cols = upgraded.prepare('pragma table_info(accounts)').all().map((c) => c.name);
    assert.ok(cols.includes('password_hash'), `boot ${boot}: accounts gains password_hash`);
    assert.ok(cols.includes('publisher_name'), `boot ${boot}: accounts gains publisher_name`);
    assert.ok(upgraded.prepare("select name from sqlite_master where type = 'table' and name = 'sessions'").get(), `boot ${boot}: sessions table exists`);
    assert.equal(upgraded.prepare('select email from accounts where id = ?').get('acct_legacy').email, 'legacy@test', `boot ${boot}: the existing account survives`);
    upgraded.close();
  }

  const acct = createAccount(db, { email: 'smoke@test' });
  const s = core.stats(db);
  assert.ok(s.endpoint_count >= 4000, `the ingested catalog is live (${s.endpoint_count} endpoints)`);
  console.log(`✓ seed + ingest: ${s.endpoint_count} endpoints, ${s.provider_count} providers, ${s.free_endpoints} free`);
  db.close();

  // Claim and finish a run via the internal API, then read it back on /v1/runs.
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ['src/server.mjs'], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      OPENOID_DB: DB,
      OPENOID_INTERNAL_TOKEN: TOKEN,
      OPENOID_GATEWAY_URL: 'http://127.0.0.1:9',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let logs = '';
  child.stdout.on('data', (c) => { logs += c; });
  child.stderr.on('data', (c) => { logs += c; });
  try {
    let up = false;
    for (let i = 0; i < 100 && !up; i++) {
      try { up = (await fetch(`${base}/health`)).ok; } catch { /* still starting */ }
      if (!up) await sleep(100);
    }
    assert.ok(up, `the server booted:\n${logs.slice(-600)}`);

    const internal = (path, body) => fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-openoid-internal': TOKEN },
      body: JSON.stringify(body),
    });
    const claimed = await internal('/internal/runs/claim', {
      account_id: acct.id, endpoint: 'webgraph--page_meta', input: { url: 'https://example.com' }, idem_key: 'smoke-1',
    });
    assert.equal(claimed.status, 200, 'claim answers 200');
    const { run_id } = await claimed.json();
    assert.match(run_id, /^run_[0-9a-f-]{16}$/, 'claim returns a run_id');

    const finished = await internal('/internal/runs/finish', {
      run_id, status: 'ok', elapsed_ms: 12, output: { title: 'Example Domain' },
    });
    assert.equal(finished.status, 200, 'finish answers 200');

    const replay = await (await internal('/internal/runs/claim', {
      account_id: acct.id, endpoint: 'webgraph--page_meta', input: { url: 'https://example.com' }, idem_key: 'smoke-1',
    })).json();
    assert.equal(replay.replay.run_id, run_id, 'repeat claim replays the recorded run');
    assert.equal(replay.replay.output.title, 'Example Domain');

    const auth = { authorization: `Bearer ${acct.key}` };
    const list = await (await fetch(`${base}/v1/runs`, { headers: auth })).json();
    assert.equal(list.items.length, 1, 'GET /v1/runs lists the recorded run');
    const one = await fetch(`${base}/v1/runs/${run_id}`, { headers: auth });
    assert.equal(one.status, 200, 'GET /v1/runs/:id answers 200');
    const oneBody = await one.json();
    assert.equal(oneBody.status, 'ok');
    assert.equal(oneBody.output.title, 'Example Domain');
    assert.equal(oneBody.elapsed_ms, 12);

    for (const [method, path] of [
      ['POST', '/v1/run'], ['POST', '/v1/discover'], ['POST', '/v1/inspect'],
      ['GET', '/SKILL.md'], ['GET', '/llms.txt'], ['GET', '/llms-full.txt'], ['GET', '/openapi.json'],
    ]) {
      const res = await fetch(`${base}${path}`, { method, headers: { 'content-type': 'application/json' }, body: method === 'GET' ? undefined : '{}' });
      assert.equal(res.status, 404, `${method} ${path} is 404 after the cutover`);
    }
    console.log(`✓ run audit: claimed + finished ${run_id}, visible on /v1/runs, tool routes 404`);
  } finally {
    child.kill('SIGTERM');
    await Promise.race([once(child, 'exit'), sleep(3000)]);
  }
  console.log('smoke ok - control plane, accounts, sessions, publishing and run audit');
} finally {
  try { db.close(); } catch { /* already closed */ }
  rmSync(DIR, { recursive: true, force: true });
}
