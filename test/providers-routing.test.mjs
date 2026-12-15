// Curated provider routing (DefiLlama free hosts, api.kadec0.xyz retirement).
// Offline: in-memory DB, fetch is stubbed. The live status of every routed path
// was verified against the four free hosts when data/providers.curation.json was
// written; this suite guards the ingest contract around that data.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open } from '../src/db.mjs';
import * as core from '../src/core.mjs';
import { ingestCatalog } from '../src/ingest.mjs';
import { executeHttp } from '../src/executor.mjs';

const CATALOG = fileURLToPath(new URL('../data/catalog.json', import.meta.url));
const CURATION = JSON.parse(readFileSync(new URL('../data/providers.curation.json', import.meta.url), 'utf8')).providers;
const DEFILLAMA = CURATION.defillama;
const FREE_HOSTS = new Set(DEFILLAMA.hosts.map((h) => h.base_url));

const db = open(':memory:');
core.seed(db);

const rows = (providerId) => db.prepare('select id, price_micros, price_type, retired, spec from endpoints where provider_id = ? order by id').all(providerId);
const catalog = JSON.parse(readFileSync(CATALOG, 'utf8'));

// ---------------------------------------------------------------- 1. ingest, twice
const first = ingestCatalog(db, { path: CATALOG });
const snapshot = rows('defillama');
const second = ingestCatalog(db, { path: CATALOG });

assert.equal(first.inserted, catalog.endpoints.length, 'every catalog row is stored, retired or not');
assert.deepEqual(rows('defillama'), snapshot, 'a re-harvest is idempotent');
assert.equal(second.retired, first.retired, 'retired count is stable across ingests');

// ---------------------------------------------------------------- 2. DefiLlama splits
const defillama = rows('defillama');
const active = defillama.filter((r) => !r.retired);
const retired = defillama.filter((r) => r.retired);

assert.equal(defillama.length, 130, 'the catalog carries 130 DefiLlama paths');
assert.equal(active.length, 74, '74 are served by a free host');
assert.equal(retired.length, 56, '56 Pro-only or unserved paths are retired');
assert.equal(core.discover(db, { provider: 'defillama', limit: 1 }).total, 74, 'retired rows are not advertised');

// The split is derived from the curation data, so a re-harvest that adds or drops
// a DefiLlama path does not turn a correct build red.
const curated = DEFILLAMA.hosts.reduce((n, h) => n + h.paths.length, 0);
assert.equal(active.length, curated, 'every curated path is routed');
assert.equal(retired.length, defillama.length - curated, 'everything else is retired');

// A retired row is a tombstone, not a hidden tool: it still resolves (run history
// and page links) but it cannot be inspected as a live endpoint or run at all.
const tombstone = retired[0];
const inspected = core.inspect(db, tombstone.id);
assert.equal(inspected.retired, true, 'a retired row is marked retired');
assert.equal(core.inspect(db, active[0].id).retired, false, 'a live row is not');
await assert.rejects(
  () => core.run(db, { accountId: 'nobody', endpointId: tombstone.id, input: {} }),
  (err) => err instanceof core.RunError && err.status === 404 && err.code === 'endpoint_not_found',
  'running a retired endpoint is a 404, not a wasted call'
);

// Every runnable row is $0 fixed and pinned to a free host that serves its path.
for (const row of active) {
  const spec = JSON.parse(row.spec);
  const host = DEFILLAMA.hosts.find((h) => h.base_url === spec.base_url);
  assert.ok(FREE_HOSTS.has(spec.base_url), `${row.id} runs on a free host, not ${spec.base_url}`);
  assert.equal(row.price_micros, 0, `${row.id} is free`);
  assert.equal(row.price_type, 'fixed', `${row.id} is a fixed price`);
  assert.ok(host.paths.includes(spec.path), `${row.id} path ${spec.path} is served by ${spec.base_url}`);
  assert.equal(spec.path.startsWith(`${host.strip}/`), false, `${row.id} drops the paid-host prefix`);
}
assert.ok(active.every((r) => core.inspect(db, r.id).free), 'the catalog flags every routed row as free');

// The paid-host prefixes land on the right free host.
const byPath = new Map(active.map((r) => [JSON.parse(r.spec).path, JSON.parse(r.spec)]));
assert.deepEqual(byPath.get('/protocols'), {
  method: 'GET', path: '/protocols', base_url: 'https://api.llama.fi', query: [], body: [], pathParams: [], header: [],
});
assert.deepEqual([byPath.get('/prices/current/{coins}').base_url, byPath.get('/prices/current/{coins}').path], ['https://coins.llama.fi', '/prices/current/{coins}']);
assert.deepEqual([byPath.get('/stablecoins').base_url, byPath.get('/stablecoins').path], ['https://stablecoins.llama.fi', '/stablecoins']);
assert.deepEqual([byPath.get('/pools').base_url, byPath.get('/pools').path], ['https://yields.llama.fi', '/pools']);
assert.deepEqual([byPath.get('/poolsBorrow').base_url, byPath.get('/poolsBorrow').path], ['https://yields.llama.fi', '/poolsBorrow']);
assert.deepEqual([byPath.get('/stablecoindominance/{chain}').base_url, byPath.get('/stablecoindominance/{chain}').path], ['https://stablecoins.llama.fi', '/stablecoindominance/{chain}']);

// Pro-only and unserved families are retired, not advertised.
const retiredPaths = new Set(retired.map((r) => JSON.parse(r.spec).path));
for (const path of ['/categories', '/raises', '/emissions', '/v2/metrics/financial-statement/protocol/{protocol}', '/historicalLiquidity/{token}', '/yields/v2/earn', '/yields/v2/loops', '/equities/v1/summary', '/rwa/current', '/dat/institutions', '/etfs/flows', '/pre-ipo/v1/summary', '/fdv/performance/{period}']) {
  assert.ok(retiredPaths.has(path), `${path} cannot run free and is retired`);
}
for (const path of retiredPaths) {
  assert.equal(active.some((r) => JSON.parse(r.spec).path === path), false, `${path} is not also advertised`);
}

// ---------------------------------------------------------------- 3. api.kadec0.xyz
const kadec0 = rows('api.kadec0.xyz');
assert.equal(kadec0.filter((r) => !r.retired).length, 0, 'no kadec0 row is advertised');
assert.equal(kadec0.filter((r) => r.retired).length, 57, 'all 57 kadec0 rows are retired');

const kadec0Provider = () => ({ ...db.prepare('select base_url, auth from providers where id = ?').get('api.kadec0.xyz') });
assert.deepEqual(kadec0Provider(), { base_url: null, auth: null }, 'kadec0 has no base_url and no auth');
// src/server.mjs reports connector = !!(base_url && auth), so this is the exact
// condition that used to make it look configured and runnable.
assert.equal(!!(kadec0Provider().base_url && kadec0Provider().auth), false, 'kadec0 is not a configured connector');

// A database written by the previous config keeps the stale columns unless the
// re-harvest clears them; put them back and prove the next ingest does.
db.prepare("update providers set base_url = 'https://api.kadec0.xyz', auth = '{\"in\":\"none\"}' where id = 'api.kadec0.xyz'").run();
ingestCatalog(db, { path: CATALOG });
assert.deepEqual(kadec0Provider(), { base_url: null, auth: null }, 'a re-harvest clears a stale kadec0 base_url');

// ---------------------------------------------------------------- 3b. stand-in providers
// The 14 providers whose paid rows are served by the gateway's free stand-ins:
// every row is a retired, $0 tombstone, the provider is not advertised, and its
// connector columns are cleared. yahoo-finance-free is a separate native provider.
const STANDIN_PROVIDERS = [
  'aaa-gas-prices', 'artificial-analysis', 'carfax', 'edmunds', 'finviz', 'idealist', 'iqair', 'nasdaq',
  'secform4', 'the-companies-api', 'weather-underground', 'web3.career', 'yahoo-finance', 'ycombinator',
];
for (const id of STANDIN_PROVIDERS) {
  const providerRows = rows(id);
  assert.ok(providerRows.length > 0, `${id} has catalog rows`);
  assert.ok(providerRows.every((r) => r.retired === 1), `${id} rows are all retired`);
  assert.ok(providerRows.every((r) => r.price_micros === 0), `${id} retired rows carry no price`);
  assert.equal(core.discover(db, { provider: id, limit: 1 }).total, 0, `${id} is not advertised`);
  const p = db.prepare('select base_url, auth from providers where id = ?').get(id);
  assert.deepEqual([p.base_url, p.auth], [null, null], `${id} has no base_url and no auth`);
}
const nasdaqId = 'nasdaq--get_market_indices';
assert.equal(core.inspect(db, nasdaqId).retired, true, 'a Nasdaq row is retired');
await assert.rejects(
  () => core.run(db, { accountId: 'nobody', endpointId: nasdaqId, input: {} }),
  (err) => err instanceof core.RunError && err.status === 404 && err.code === 'endpoint_not_found',
  'running a retired Nasdaq row is a 404'
);
assert.equal(core.inspect(db, 'yahoo-finance-free--chart').retired, false, 'yahoo-finance-free stays live');

// ---------------------------------------------------------------- 4. executor
// A spec-pinned host beats the provider row, which is how one provider now
// reaches four origins.
const realFetch = globalThis.fetch;
const calls = [];
globalThis.fetch = async (url) => {
  calls.push(String(url));
  return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
};
try {
  await executeHttp({
    spec: { method: 'GET', path: '/prices/current/coingecko:bitcoin', base_url: 'https://coins.llama.fi' },
    provider: { id: 'defillama', base_url: 'https://api.llama.fi', auth: { in: 'none' } },
    input: {},
  });
  assert.equal(new URL(calls.at(-1)).origin, 'https://coins.llama.fi', 'spec.base_url wins');

  await executeHttp({
    spec: { method: 'GET', path: '/chains' },
    provider: { id: 'defillama', base_url: 'https://api.llama.fi', auth: { in: 'none' } },
    input: {},
  });
  assert.equal(new URL(calls.at(-1)).origin, 'https://api.llama.fi', 'without a pinned host the provider base_url still applies');
} finally {
  globalThis.fetch = realFetch;
}

// ---------------------------------------------------------------- 5. curation shape
for (const [id, cur] of Object.entries(CURATION)) {
  for (const host of cur.hosts) {
    assert.match(host.base_url, /^https:\/\//, `${id} host is https`);
    assert.ok(host.strip.startsWith('/'), `${id} host strip is a path prefix`);
    assert.equal(new Set(host.paths).size, host.paths.length, `${id} host paths are unique`);
    assert.ok(host.paths.every((p) => p.startsWith('/')), `${id} host paths are absolute`);
  }
}
assert.deepEqual(CURATION['api.kadec0.xyz'].hosts, [], 'kadec0 has no free host');

// A curated provider's blurb must describe what it serves, not the paid upstream
// the harvest described: the catalog now calls four free hosts, never the Pro API.
const blurb = db.prepare("select description from providers where id = 'defillama'").get().description;
assert.equal(blurb, DEFILLAMA.description, 'the curated blurb replaces the harvested one');
assert.equal(/Pro API/.test(blurb), false, 'the blurb does not advertise an API we do not call');

console.log(`providers-routing ok - ${active.length} DefiLlama rows routed, ${retired.length} retired, 57 kadec0 rows retired`);
db.close();
