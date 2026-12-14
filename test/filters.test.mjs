// The catalog filter contract: run, max_price, disjunctive facets and 400 bad_filter.
//
// Hermetic on purpose: it seeds its own database from the tracked catalog files and
// checks the API's facet counts against counts computed straight from that same
// database. The first version of this test asserted absolute numbers read off
// data/openoid.db, which is gitignored - it passed here and would have failed in CI
// on the missing file. Deriving the expectation from the data is both portable and a
// stronger check: it verifies the facet logic against ground truth instead of against
// a number somebody pasted in.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open as openDb } from '../src/db.mjs';
import { ingestCatalog, ingestLocal } from '../src/ingest.mjs';
import { providerFacts, runState, seed } from '../src/core.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => {
  const probe = createServer();
  probe.on('error', rej);
  probe.listen(0, '127.0.0.1', () => { const { port } = probe.address(); probe.close(() => res(port)); });
});

// ---------------------------------------------------------------- seed
const DIR = mkdtempSync(join(tmpdir(), 'openoid-filters-'));
const DB = join(DIR, 'openoid.db');
const db = openDb(DB);
seed(db);
ingestCatalog(db, { path: join(ROOT, 'data/catalog.json') });
ingestLocal(db, { path: join(ROOT, 'data/catalog.local.json') });

// ---------------------------------------------------------------- ground truth
const rows = db.prepare('select id, provider_id, price_micros from endpoints where coalesce(retired, 0) = 0').all();
const providers = db.prepare('select id, base_url, auth from providers').all();
const facts = new Map(providers.map((p) => [p.id, providerFacts(p)]));
const stateOf = (e) => runState(facts.get(e.provider_id) || {});
const truth = {
  total: rows.length,
  run: {
    configured: rows.filter((e) => stateOf(e) === 'configured').length,
    key: rows.filter((e) => stateOf(e) === 'key').length,
    'no-connector': rows.filter((e) => stateOf(e) === 'no-connector').length,
  },
  // Cumulative INCLUDING the zero-priced rows: the band for 1000 is every row at or
  // under $0.001, zeros included. Getting this wrong is how a facet count stops
  // matching its own filter, so the test states the rule rather than a number.
  bands: [0, 1000, 10000, 100000].map((b) => ({
    value: b,
    count: rows.filter((e) => e.price_micros <= b).length,
  })),
};
// The honesty check the whole price facet turns on: "price 0" is not "free".
truth.zeroPriced = rows.filter((e) => e.price_micros === 0).length;
truth.freeFlag = db.prepare("select count(*) c from endpoints where coalesce(retired,0) = 0 and price_micros = 0 and price_type = 'fixed'").get().c;
db.close();

// ---------------------------------------------------------------- server
const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ['src/server.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', OPENOID_DB: DB },
  stdio: 'ignore',
});
const getJson = async (path) => {
  const res = await fetch(base + path);
  return { status: res.status, body: await res.json() };
};
const facet = (body, key) => new Map((body.facets?.[key] || []).map((f) => [String(f.value), f.count]));

try {
  let up = false;
  for (let i = 0; i < 80 && !up; i++) {
    try { await fetch(base + '/health'); up = true; } catch { await sleep(100); }
  }
  assert.ok(up, 'the server booted');

  // 1. Unfiltered facets equal the ground truth, and the run states partition the catalog.
  const all = await getJson('/public/v1/endpoints?limit=1&facets=1');
  assert.equal(all.status, 200, 'the endpoint list answers');
  assert.equal(all.body.total, truth.total, 'the total matches the database');
  const run = facet(all.body, 'run');
  for (const v of ['configured', 'key', 'no-connector']) {
    assert.equal(run.get(v), truth.run[v], `run=${v} matches a direct count of the database`);
  }
  assert.equal(run.get('configured') + run.get('key') + run.get('no-connector'), truth.total,
    'every row is in exactly one run state');

  const bands = facet(all.body, 'max_price');
  for (const b of truth.bands) assert.equal(bands.get(String(b.value)), b.count, `max_price=${b.value} matches a direct count`);
  assert.ok(bands.get('0') < bands.get('1000') && bands.get('1000') < bands.get('10000'), 'the bands are cumulative and increasing');

  // 2. The distinction the UI labels depend on.
  assert.equal(truth.zeroPriced, bands.get('0'), 'the zero band is exactly the price_micros=0 rows');
  assert.ok(truth.freeFlag < truth.zeroPriced,
    `only ${truth.freeFlag} of ${truth.zeroPriced} zero-priced rows are free to run, so the band must not be labelled "free"`);

  // 3. Disjunctive: a facet's own counts ignore its own filter, and the others do not.
  const one = await getJson('/public/v1/endpoints?limit=1&run=configured&facets=1');
  assert.equal(one.body.total, truth.run.configured, 'the run filter narrows the total');
  const runAfter = facet(one.body, 'run');
  for (const v of ['configured', 'key', 'no-connector']) {
    assert.equal(runAfter.get(v), truth.run[v], `run=${v} is unchanged by its own filter (disjunctive)`);
  }
  const bandsAfter = facet(one.body, 'max_price');
  assert.ok(bandsAfter.get('1000') < bands.get('1000'), 'the price counts DID narrow under the run filter');

  // 4. max_price semantics.
  const zero = await getJson('/public/v1/endpoints?limit=1&max_price=0');
  assert.equal(zero.body.total, truth.zeroPriced, 'max_price=0 selects exactly the zero-priced rows');
  const cap = await getJson('/public/v1/endpoints?limit=1&max_price=1000');
  assert.equal(cap.body.total, truth.bands[1].count, 'max_price=1000 selects the cumulative band');

  // 5. Bad values are rejected by name.
  for (const [q, field] of [['run=nonsense', 'run'], ['max_price=abc', 'max_price'], ['max_price=-5', 'max_price'], ['facets=maybe', 'facets']]) {
    const bad = await getJson(`/public/v1/endpoints?${q}`);
    assert.equal(bad.status, 400, `${q} is a 400`);
    assert.equal(bad.body.error?.code, 'bad_filter', `${q} reports bad_filter`);
    // The field rides in error.details.field (the shape /v1/* already uses for per-field
    // validation); accept either location so moving it does not silently pass.
    const named = bad.body.error?.field ?? bad.body.error?.details?.field;
    assert.equal(named, field, `${q} names the offending field`);
  }
} finally {
  child.kill('SIGKILL');
  rmSync(DIR, { recursive: true, force: true });
}

console.log(`filters ok - ${truth.total} rows, run ${truth.run.configured}/${truth.run.key}/${truth.run['no-connector']}, zero-priced ${truth.zeroPriced} of which free ${truth.freeFlag}`);
