// Run-log retention and idempotency-key expiry: env fallback, boot-time job,
// window filtering, replay semantics and the unique-index race. Offline, child
// servers on temp DBs. Run: node test/retention.test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, createAccount } from '../src/db.mjs';
import * as core from '../src/core.mjs';
import { retentionConfig, runRetention, RETENTION_DEFAULTS } from '../src/retention.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIR = mkdtempSync(join(tmpdir(), 'openoid-retention-'));
const TOKEN = 'retention-token';
const DAY = 86_400_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const freePort = () => new Promise((res, rej) => {
  const probe = createServer();
  probe.on('error', rej);
  probe.listen(0, '127.0.0.1', () => {
    const { port } = probe.address();
    probe.close(() => res(port));
  });
});

async function startServer(dbPath, envOverrides = {}) {
  const env = {
    ...process.env,
    PORT: String(await freePort()),
    HOST: '127.0.0.1',
    OPENOID_DB: dbPath,
    OPENOID_GATEWAY_URL: 'http://127.0.0.1:1',
  };
  delete env.OPENOID_INTERNAL_TOKEN;
  delete env.OPENOID_SECRET;
  delete env.OPENOID_IDEM_TTL_DAYS;
  delete env.OPENOID_RUN_RETENTION_DAYS;
  delete env.OPENOID_RETENTION_INTERVAL_MINUTES;
  Object.assign(env, envOverrides);
  let logs = '';
  const child = spawn(process.execPath, ['src/server.mjs'], {
    cwd: ROOT,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (c) => { logs += c; });
  child.stderr.on('data', (c) => { logs += c; });
  const exited = { value: null };
  child.on('exit', (code, signal) => { exited.value = `exit ${code}/${signal}`; });
  const base = `http://127.0.0.1:${env.PORT}`;
  const deadline = Date.now() + 20_000;
  let up = false;
  while (!up && !exited.value && Date.now() < deadline) {
    try {
      if ((await fetch(`${base}/health`)).ok) up = true;
    } catch { /* still starting */ }
    if (!up) await sleep(100);
  }
  assert.ok(up, `server on ${dbPath} started (${exited.value}):\n${logs.slice(-800)}`);
  const stop = async () => {
    child.kill('SIGTERM');
    await Promise.race([once(child, 'exit'), sleep(3000)]);
  };
  return { base, stop };
}

const claim = (base, acct, endpoint, idem) => fetch(`${base}/internal/runs/claim`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-openoid-internal': TOKEN },
  body: JSON.stringify({ account_id: acct.id, endpoint, input: { q: 1 }, idem_key: idem }),
});

function makeDb(name) {
  const path = join(DIR, `${name}.db`);
  const db = open(path);
  core.seed(db);
  const endpoint = core.listEndpoints(db)[0].id;
  const acct = createAccount(db, {});
  const daysAgo = (n) => new Date(Date.now() - n * DAY).toISOString();
  const insertRun = (id, { ageDays, idem = null }) => {
    db.prepare(`insert into runs
      (id, account_id, endpoint_id, status, cost_micros, input, output, idem_key, created_at, finished_at, elapsed_ms)
      values (?,?,?,?,?,?,?,?,?,?,?)`).run(
      id, acct.id, endpoint, 'ok', 0, '{}', JSON.stringify({ id }), idem,
      daysAgo(ageDays), daysAgo(ageDays), 5,
    );
  };
  return { path, db, endpoint, acct, insertRun };
}

function readRows(path) {
  const db = open(path);
  try {
    const rows = db.prepare('select id, idem_key from runs order by id').all();
    const meta = Object.fromEntries(db.prepare("select k, v from meta where k like 'retention_%'").all().map((r) => [r.k, r.v]));
    return { rows: Object.fromEntries(rows.map((r) => [r.id, r.idem_key])), meta };
  } finally {
    db.close();
  }
}

try {
  // ---------------------------------------------------------------- config parsing
  assert.deepEqual(retentionConfig({}), { idemTtlDays: 7, runRetentionDays: 0, intervalMinutes: 60 });
  assert.deepEqual(
    retentionConfig({ OPENOID_IDEM_TTL_DAYS: '0', OPENOID_RUN_RETENTION_DAYS: '30', OPENOID_RETENTION_INTERVAL_MINUTES: '15' }),
    { idemTtlDays: 0, runRetentionDays: 30, intervalMinutes: 15 },
    'valid env values are parsed',
  );
  assert.deepEqual(
    retentionConfig({ OPENOID_IDEM_TTL_DAYS: 'abc', OPENOID_RUN_RETENTION_DAYS: '-5', OPENOID_RETENTION_INTERVAL_MINUTES: '0' }),
    RETENTION_DEFAULTS,
    'malformed env falls back to defaults',
  );
  assert.deepEqual(
    retentionConfig({ OPENOID_IDEM_TTL_DAYS: '7.5', OPENOID_RUN_RETENTION_DAYS: '', OPENOID_RETENTION_INTERVAL_MINUTES: 'soon' }),
    RETENTION_DEFAULTS,
  );
  console.log('✓ config: defaults, valid values and malformed fallback');

  // Idem TTL 0 disables expiry entirely.
  {
    const off = makeDb('idem-off');
    try {
      off.insertRun('run_old_idem', { ageDays: 400, idem: 'idem-old' });
      const result = runRetention(off.db, retentionConfig({ OPENOID_IDEM_TTL_DAYS: '0' }));
      assert.equal(result.idem_expired, 0);
      assert.equal(result.runs_pruned, 0);
      assert.equal(off.db.prepare('select idem_key from runs where id = ?').get('run_old_idem').idem_key, 'idem-old',
        'OPENOID_IDEM_TTL_DAYS=0 keeps even old keys');
    } finally {
      off.db.close();
    }
  }
  console.log('✓ idem TTL 0 disables expiry');

  // ---------------------------------------------------------------- retention + expiry on boot
  const main = makeDb('main');
  main.insertRun('run_young_idem', { ageDays: 1, idem: 'idem-young' });
  main.insertRun('run_old_kept', { ageDays: 20, idem: 'idem-expired' });
  main.insertRun('run_old_pruned', { ageDays: 40 });
  main.insertRun('run_young_plain', { ageDays: 2 });
  main.db.close();

  const server = await startServer(main.path, {
    OPENOID_INTERNAL_TOKEN: TOKEN,
    OPENOID_IDEM_TTL_DAYS: '7',
    OPENOID_RUN_RETENTION_DAYS: '30',
  });
  try {
    const { rows, meta } = readRows(main.path);
    assert.deepEqual(Object.keys(rows).sort(), ['run_old_kept', 'run_young_idem', 'run_young_plain'],
      'boot job prunes the 40-day row and keeps the 20-day, 2-day and 1-day rows');
    assert.equal(rows.run_old_kept, null, 'old idempotency key is cleared without deleting its run row');
    assert.equal(rows.run_young_idem, 'idem-young', 'young idempotency key survives');
    assert.ok(!Number.isNaN(Date.parse(meta.retention_last_run_at)), 'retention_last_run_at recorded');
    assert.equal(meta.retention_last_idem_expired, '1', 'meta records expired key count');
    assert.equal(meta.retention_last_runs_pruned, '1', 'meta records pruned run count');

    // A young key still replays the recorded run.
    const youngBody = await (await claim(server.base, main.acct, main.endpoint, 'idem-young')).json();
    assert.equal(youngBody.replay?.run_id, 'run_young_idem', 'young idem key replays');
    assert.equal(youngBody.replay?.idempotent_replay, true);
    assert.deepEqual(youngBody.replay?.output, { id: 'run_young_idem' });

    // An expired key executes fresh and returns a new run_id.
    const fresh = await claim(server.base, main.acct, main.endpoint, 'idem-expired');
    assert.equal(fresh.status, 200);
    const freshBody = await fresh.json();
    assert.ok(freshBody.run_id, 'expired idem key executes fresh');
    assert.notEqual(freshBody.run_id, 'run_old_kept', 'fresh claim gets a new run id');
    assert.match(freshBody.run_id, /^run_[0-9a-f-]{16}$/);
    const freshReplay = await (await claim(server.base, main.acct, main.endpoint, 'idem-expired')).json();
    assert.equal(freshReplay.replay?.run_id, freshBody.run_id, 'the new key replays while it is young');

    // Concurrent claims with the same young key still agree on one run.
    const [aRes, bRes] = await Promise.all([
      claim(server.base, main.acct, main.endpoint, 'idem-race'),
      claim(server.base, main.acct, main.endpoint, 'idem-race'),
    ]);
    const [a, b] = [await aRes.json(), await bRes.json()];
    const winners = [a, b].filter((x) => x.run_id);
    const replays = [a, b].filter((x) => x.replay);
    assert.equal(winners.length, 1, 'one concurrent claim inserts the run');
    assert.equal(replays.length, 1, 'the other replays under the unique index');
    assert.equal(replays[0].replay.idempotent_replay, true);
    assert.equal(replays[0].replay.run_id, winners[0].run_id, 'replay names the winning run');
  } finally {
    await server.stop();
  }
  console.log('✓ boot job: old pruned, old idem expired, young replays, expired fresh, race unique index');

  // Repeating the job changes nothing.
  {
    const db = open(main.path);
    try {
      const first = runRetention(db, { idemTtlDays: 7, runRetentionDays: 30 });
      const before = db.prepare('select count(*) c from runs').get().c;
      const second = runRetention(db, { idemTtlDays: 7, runRetentionDays: 30 });
      assert.deepEqual([first.idem_expired, first.runs_pruned], [0, 0]);
      assert.deepEqual([second.idem_expired, second.runs_pruned], [0, 0]);
      assert.equal(db.prepare('select count(*) c from runs').get().c, before, 'repeat job is idempotent');
      assert.equal(before, 5, 'kept rows plus the fresh and race runs remain');
    } finally {
      db.close();
    }
  }
  console.log('✓ repeated job: no further changes');

  // ---------------------------------------------------------------- default config keeps all history
  const defaults = makeDb('defaults');
  defaults.insertRun('run_default_old', { ageDays: 400 });
  defaults.insertRun('run_default_ten', { ageDays: 10, idem: 'idem-ten' });
  defaults.insertRun('run_default_young', { ageDays: 1, idem: 'idem-one' });
  defaults.db.close();
  const defaultServer = await startServer(defaults.path, { OPENOID_INTERNAL_TOKEN: TOKEN });
  try {
    const { rows, meta } = readRows(defaults.path);
    assert.deepEqual(Object.keys(rows).sort(), ['run_default_old', 'run_default_ten', 'run_default_young'],
      'default OPENOID_RUN_RETENTION_DAYS=0 leaves every run row intact');
    assert.equal(rows.run_default_ten, null, 'default 7-day TTL still expires a 10-day key');
    assert.equal(rows.run_default_young, 'idem-one', 'default TTL keeps a 1-day key');
    assert.equal(meta.retention_last_runs_pruned, '0');
    assert.equal(meta.retention_last_idem_expired, '1');
  } finally {
    await defaultServer.stop();
  }
  console.log('✓ default config: all run history kept, 7-day idem TTL expires old keys');

  // ---------------------------------------------------------------- invalid env falls back to defaults
  const invalid = makeDb('invalid');
  invalid.insertRun('run_invalid_old', { ageDays: 400 });
  invalid.insertRun('run_invalid_ten', { ageDays: 10, idem: 'idem-ten' });
  invalid.db.close();
  const invalidServer = await startServer(invalid.path, {
    OPENOID_INTERNAL_TOKEN: TOKEN,
    OPENOID_IDEM_TTL_DAYS: 'abc',
    OPENOID_RUN_RETENTION_DAYS: '-5',
    OPENOID_RETENTION_INTERVAL_MINUTES: 'never',
  });
  try {
    const { rows, meta } = readRows(invalid.path);
    assert.deepEqual(Object.keys(rows).sort(), ['run_invalid_old', 'run_invalid_ten'],
      'malformed retention env falls back to 0 and keeps history');
    assert.equal(rows.run_invalid_ten, null, 'malformed idem TTL falls back to 7 days');
    assert.equal(meta.retention_last_runs_pruned, '0');
    assert.equal(meta.retention_last_idem_expired, '1');
  } finally {
    await invalidServer.stop();
  }
  console.log('✓ invalid env: server boots and falls back to defaults');
} finally {
  rmSync(DIR, { recursive: true, force: true });
}

console.log('retention ok - config fallback, idem expiry, run pruning, replay and idempotent job');
