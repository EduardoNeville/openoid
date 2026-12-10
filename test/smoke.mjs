// Assert-based self-check for the metering core. No network, no HTTP server.
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { open, createAccount, topUp } from '../src/db.mjs';
import * as core from '../src/core.mjs';

const path = '/tmp/openoid-smoke.db';
for (const suffix of ['', '-wal', '-shm']) rmSync(path + suffix, { force: true });
const db = open(path);

const seeded = core.seed(db);
assert.equal(seeded.endpoints, 11, 'seed inserts every endpoint');
assert.equal(seeded.providers, 4, 'seed inserts every provider');

// discover ranks by relevance and filters
const hits = core.discover(db, { query: 'page metadata' });
assert.ok(hits.items.length > 0, 'discover returns matches');
assert.equal(hits.items[0].id, 'webgraph--page_meta', 'most relevant endpoint ranks first');
assert.equal(hits.total, hits.items.length, 'total matches the page');
assert.deepEqual(core.discover(db, { category: 'compute' }).items.map((e) => e.category), ['compute', 'compute'], 'category filter');
assert.equal(core.discover(db, { query: 'zzzzz-no-such-tool' }).items.length, 0, 'no matches for nonsense');
assert.equal(core.discover(db, { limit: 1 }).total, 11, 'total counts the whole catalog, not the page');
assert.equal(core.discover(db, { limit: 1, offset: 1 }).items[0].id !== hits.items[0].id, true, 'offset pages');

// inspect carries the authoritative schema
const e = core.inspect(db, 'webgraph--page_meta');
assert.equal(e.input_schema.required[0], 'url');
assert.equal(e.price_usd, 0.001);
assert.equal(core.inspect(db, 'nope--nope'), null);

// validation rejects bad input before any charge
assert.equal(core.validateInput(e.input_schema, { url: 'not-a-url' }).ok, false, 'rejects non-URL');
assert.equal(core.validateInput(e.input_schema, {}).ok, false, 'rejects missing required');
assert.equal(core.validateInput(e.input_schema, { url: 'https://x.com', extra: 1 }).ok, false, 'rejects undeclared field');
assert.equal(core.validateInput(e.input_schema, { url: 'https://x.com' }).ok, true, 'accepts valid input');

// a paid run charges exactly the price
const acct = createAccount(db, { email: 'smoke@test', balanceMicros: 10_000 });
const hashRun = await core.run(db, { accountId: acct.id, endpointId: 'compute--hash', input: { text: 'abc' } });
assert.equal(hashRun.status, 'ok');
assert.equal(hashRun.output.digest, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
assert.equal(core.wallet(db, acct.id).balance_micros, 10_000 - 100, 'charged 100 micros');

// idempotency: the same key never bills twice
const a = await core.run(db, { accountId: acct.id, endpointId: 'compute--hash', input: { text: 'x' }, idemKey: 'k1' });
const b = await core.run(db, { accountId: acct.id, endpointId: 'compute--hash', input: { text: 'x' }, idemKey: 'k1' });
assert.equal(a.run_id, b.run_id, 'same run id on replay');
assert.equal(b.idempotent_replay, true);
assert.equal(core.wallet(db, acct.id).balance_micros, 9_800, 'only one charge for two calls');

// free endpoints do not touch the balance
const freeRun = await core.run(db, { accountId: acct.id, endpointId: 'compute--uuid', input: {} });
assert.equal(freeRun.cost_micros, 0);
assert.equal(core.wallet(db, acct.id).balance_micros, 9_800, 'free run is free');

// insufficient balance is a typed 402, not a 500
const poor = createAccount(db, { email: 'poor@test', balanceMicros: 0 });
await assert.rejects(
  () => core.run(db, { accountId: poor.id, endpointId: 'webgraph--tech_fingerprint', input: { url: 'https://example.com' } }),
  (err) => err instanceof core.RunError && err.status === 402 && err.code === 'insufficient_balance'
);

// SSRF guard blocks private targets and refunds the charge
const before = core.wallet(db, acct.id).balance_micros;
await assert.rejects(
  () => core.run(db, { accountId: acct.id, endpointId: 'webgraph--page_meta', input: { url: 'http://127.0.0.1:8787/health' } }),
  (err) => err instanceof core.RunError && ['blocked_target', 'invalid_input'].includes(err.code),
  'loopback fetch is refused'
);
assert.equal(core.wallet(db, acct.id).balance_micros, before, 'failed run is refunded');

// stats and run history
topUp(db, acct.id, 1_000_000);
assert.equal(core.wallet(db, acct.id).balance_micros, before + 1_000_000);
const s = core.stats(db);
assert.ok(s.runs_total >= 3, 'runs recorded');
assert.equal(s.endpoint_count, 11);
assert.ok(core.runsFor(db, acct.id, 10).length >= 3);

console.log(`smoke ok — ${s.endpoint_count} endpoints, ${s.runs_total} runs, balance ${core.wallet(db, acct.id).balance_micros}`);
db.close();
