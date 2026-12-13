// Assert-based self-check for the catalog core. No network, no HTTP server.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { open, createAccount } from '../src/db.mjs';
import * as core from '../src/core.mjs';

const db = open(':memory:');

const seeded = core.seed(db);
assert.ok(seeded.endpoints >= 11, 'seed inserts at least the native endpoints');
assert.ok(seeded.providers >= 4, 'seed inserts at least the native providers');

// discover ranks by relevance and filters
const hits = core.discover(db, { query: 'page metadata' });
assert.ok(hits.items.length > 0, 'discover returns matches');
assert.equal(hits.items[0].id, 'webgraph--page_meta', 'most relevant endpoint ranks first');
assert.equal(hits.total, hits.items.length, 'total matches the page');
assert.deepEqual(core.discover(db, { category: 'compute' }).items.map((e) => e.category), ['compute', 'compute'], 'category filter');
assert.equal(core.discover(db, { query: 'zzzzzqqqqq' }).items.length, 0, 'no matches for nonsense');
assert.equal(core.discover(db, { limit: 1 }).total, seeded.endpoints, 'total counts the whole catalog, not the page');
assert.equal(core.discover(db, { limit: 1, offset: 1 }).items[0].id !== hits.items[0].id, true, 'offset pages');

// inspect carries the authoritative schema
const e = core.inspect(db, 'webgraph--page_meta');
assert.equal(e.input_schema.required[0], 'url');
assert.equal(e.price_usd, 0.001);
assert.equal(core.inspect(db, 'nope--nope'), null);

// validation rejects bad input before any upstream call
assert.equal(core.validateInput(e.input_schema, { url: 'not-a-url' }).ok, false, 'rejects non-URL');
assert.equal(core.validateInput(e.input_schema, {}).ok, false, 'rejects missing required');
assert.equal(core.validateInput(e.input_schema, { url: 'https://x.com', extra: 1 }).ok, false, 'rejects undeclared field');
assert.equal(core.validateInput(e.input_schema, { url: 'https://x.com' }).ok, true, 'accepts valid input');

// a run costs the caller nothing, whatever the provider charges upstream
const acct = createAccount(db, { email: 'smoke@test' });
const hashRun = await core.run(db, { accountId: acct.id, endpointId: 'compute--hash', input: { text: 'abc' } });
assert.equal(hashRun.status, 'ok');
assert.equal(hashRun.output.digest, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
assert.equal(hashRun.cost_micros, 0, 'cost_micros is 0');

// idempotency: the same key never records a second run
const a = await core.run(db, { accountId: acct.id, endpointId: 'compute--hash', input: { text: 'x' }, idemKey: 'k1' });
const b = await core.run(db, { accountId: acct.id, endpointId: 'compute--hash', input: { text: 'x' }, idemKey: 'k1' });
assert.equal(a.run_id, b.run_id, 'same run id on replay');
assert.equal(b.idempotent_replay, true);
assert.equal(db.prepare('select count(*) c from runs where account_id = ?').get(acct.id).c, 2, 'the replay records nothing');

// free endpoints do not need a key at the core layer either
const freeRun = await core.run(db, { accountId: acct.id, endpointId: 'compute--uuid', input: {} });
assert.equal(freeRun.cost_micros, 0);
assert.equal(freeRun.status, 'ok');

// SSRF guard blocks private targets
await assert.rejects(
  () => core.run(db, { accountId: acct.id, endpointId: 'webgraph--page_meta', input: { url: 'http://127.0.0.1:8787/health' } }),
  (err) => err instanceof core.RunError && ['blocked_target', 'invalid_input'].includes(err.code),
  'loopback fetch is refused'
);

// stats and run history
const s = core.stats(db);
assert.ok(s.runs_total >= 3, 'runs recorded');
assert.equal(s.endpoint_count, seeded.endpoints);
assert.ok(core.runsFor(db, acct.id, 10).length >= 3);

// publish accounts: password hashing verifies without ever storing the password
assert.equal(core.normalizeEmail('  You@Example.com '), 'you@example.com', 'email is trimmed and lowercased');
assert.equal(core.normalizeEmail('no-at-sign'), null);
assert.equal(core.normalizeEmail('a@b@c'), null);
assert.equal(core.validPassword('short'), false, 'a short password is refused');
assert.equal(core.validPassword('long enough to pass'), true);

const publisher = core.createPublisherAccount(db, { email: 'pub@test', password: 'correct horse battery' });
assert.ok(publisher.key.startsWith('ok_'), 'a publisher also gets an API key');
const stored = core.accountByEmail(db, 'pub@test');
assert.equal(stored.password_hash.includes('correct horse'), false, 'the password is never stored');
assert.equal(core.verifyPassword('correct horse battery', stored.password_hash), true);
assert.equal(core.verifyPassword('wrong horse battery', stored.password_hash), false);

// sessions keep only the token hash
const token = core.createSession(db, publisher.id);
const found = core.lookupSession(db, token);
assert.equal(found.account_id, publisher.id);
assert.equal(db.prepare('select count(*) c from sessions where token_hash = ?').get(token).c, 0, 'the raw token is not stored');
assert.ok(core.lookupSession(db, 'not-a-token') === null);
assert.equal(core.revokeSession(db, token), true);
assert.equal(core.lookupSession(db, token), null, 'a revoked session no longer resolves');

// submissions: one pending entry per repo per account
const fields = {
  name: 'Example server', repo_url: 'https://github.com/example/server', transport: 'stdio',
  tools: ['lookup'], needs_provider_key: false, license: 'MIT', notes: null, homepage_url: null,
};
const sub = core.createSubmission(db, publisher.id, fields);
assert.equal(sub.status, 'pending');
assert.throws(() => core.createSubmission(db, publisher.id, fields), (err) => err.code === 'already_pending', 'duplicate pending is refused');
assert.equal(core.submissionsFor(db, publisher.id).length, 1);
assert.equal(core.submissionsFor(db, publisher.id)[0].name, 'Example server');

// The production volume predates publishing: opening it must add the columns in
// place, keep the rows, and stay safe on the second boot.
const LEGACY_DIR = mkdtempSync(join(tmpdir(), 'openoid-legacy-'));
const LEGACY_DB = join(LEGACY_DIR, 'openoid.db');
try {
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
} finally {
  rmSync(LEGACY_DIR, { recursive: true, force: true });
}

console.log(`smoke ok - ${s.endpoint_count} endpoints, ${s.runs_total} runs, sessions and submissions wired`);
db.close();
