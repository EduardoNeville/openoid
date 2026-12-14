// The curated MobyRick provider. Offline: no upstream calls, fetch is stubbed
// for the URL-shape tests.
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open } from '../src/db.mjs';
import * as core from '../src/core.mjs';
import { ingestLocal, ingestCatalog } from '../src/ingest.mjs';
import { PROVIDER_CONFIG } from '../src/providers.config.mjs';
import { executeHttp } from '../src/executor.mjs';

const DB = `/tmp/openoid-mobyrick-${process.pid}.db`;
const clean = (path) => { for (const suffix of ['', '-wal', '-shm']) rmSync(path + suffix, { force: true }); };

// ---------------------------------------------------------------- 2. provider spec
const conf = PROVIDER_CONFIG.mobyrick;
assert.equal(conf.base_url, 'https://mobyrick.eduardoneville.com');
assert.equal(conf.auth.in, 'none');
assert.match(conf.docs_url, /^https:\/\//);

const overlay = JSON.parse(readFileSync(new URL('../data/catalog.local.json', import.meta.url), 'utf8'));
const expected = new Map([
  ['mobyrick--search', { method: 'GET', path: '/api/search', price: 1000 }],
  ['mobyrick--person', { method: 'GET', path: '/api/person/{cik}', price: 2000 }],
  ['mobyrick--entity_graph', { method: 'GET', path: '/api/entity-graph/{cik}', price: 3000 }],
  ['mobyrick--changes', { method: 'GET', path: '/api/changes/{cik}', price: 1000 }],
  ['mobyrick--moves', { method: 'GET', path: '/api/moves/{cik}', price: 1500 }],
  ['mobyrick--walk', { method: 'GET', path: '/api/walk', price: 3000 }],
  ['mobyrick--coverage', { method: 'GET', path: '/api/health', price: 0 }],
]);
assert.equal(overlay.endpoints.length, 7, 'the local overlay carries seven MobyRick endpoints');
assert.deepEqual(new Set(overlay.endpoints.map((e) => e.id)), new Set(expected.keys()), 'overlay ids match the provider spec');

clean(DB);
const db = open(DB);
core.seed(db);
const local = ingestLocal(db);
assert.equal(local.inserted, 7, 'local overlay inserts seven endpoints');
assert.equal(db.prepare("select count(*) c from endpoints where source = 'local'").get().c, 7, 'local rows are tagged source local');

const provider = db.prepare('select * from providers where id = ?').get('mobyrick');
assert.equal(provider.base_url, 'https://mobyrick.eduardoneville.com');
assert.equal(provider.auth, '{"in":"none"}');
assert.equal(provider.docs_url, conf.docs_url);

for (const [id, want] of expected) {
  const e = core.inspect(db, id);
  assert.ok(e, `${id} exists after ingest`);
  assert.equal(e.kind, 'http', `${id} is a connector endpoint`);
  assert.equal(e.source, 'local', `${id} has local provenance`);
  assert.equal(e.price_micros, want.price, `${id} price`);
  assert.equal(e.request.method, want.method, `${id} method`);
  assert.equal(e.request.path, want.path, `${id} path`);
  assert.equal(e.provider.id, 'mobyrick', `${id} provider`);
}

assert.equal(core.validateInput(core.inspect(db, 'mobyrick--search').input_schema, {}).ok, false, 'search needs a query');
assert.equal(core.validateInput(core.inspect(db, 'mobyrick--search').input_schema, { query: 'thiel' }).ok, true, 'search accepts a query');
assert.equal(core.validateInput(core.inspect(db, 'mobyrick--person').input_schema, { cik: 'nope' }).ok, false, 'person CIK is digits only');
assert.equal(core.validateInput(core.inspect(db, 'mobyrick--walk').input_schema, { id: '0001211060', direction: 'sideways' }).ok, false, 'walk direction is an enum');
assert.equal(core.validateInput(core.inspect(db, 'mobyrick--coverage').input_schema, {}).ok, true, 'coverage takes no input');

// ---------------------------------------------------------------- 3. URL shape
const realFetch = globalThis.fetch;
const calls = [];
globalThis.fetch = async (url) => {
  calls.push(String(url));
  return new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } });
};
const providerOverride = { id: 'mobyrick', base_url: 'https://93.184.216.34', auth: { in: 'none' } };
const runSpec = async (id, input) => {
  const { spec } = db.prepare('select spec from endpoints where id = ?').get(id);
  return executeHttp({ spec: JSON.parse(spec), provider: providerOverride, input });
};
try {
  await runSpec('mobyrick--search', { query: 'thiel', limit: 2 });
  let url = new URL(calls.at(-1));
  assert.equal(url.pathname, '/api/search');
  assert.equal(url.searchParams.get('q'), 'thiel', 'query maps to upstream q');
  assert.equal(url.searchParams.get('query'), null, 'the tool name does not leak upstream');
  assert.equal(url.searchParams.get('limit'), '2');

  await runSpec('mobyrick--person', { cik: '0001211060' });
  url = new URL(calls.at(-1));
  assert.equal(url.pathname, '/api/person/0001211060', 'path parameter substitutes');

  await runSpec('mobyrick--entity_graph', { cik: '0001211060', deep: true });
  url = new URL(calls.at(-1));
  assert.equal(url.pathname, '/api/entity-graph/0001211060');
  assert.equal(url.searchParams.get('deep'), 'true');

  await runSpec('mobyrick--changes', { cik: '0001211060', since: '2026-01-01' });
  url = new URL(calls.at(-1));
  assert.equal(url.pathname, '/api/changes/0001211060');
  assert.equal(url.searchParams.get('since'), '2026-01-01');

  await runSpec('mobyrick--moves', { cik: '0001211060', limit: 5 });
  url = new URL(calls.at(-1));
  assert.equal(url.pathname, '/api/moves/0001211060');
  assert.equal(url.searchParams.get('limit'), '5');

  await runSpec('mobyrick--walk', { id: '0001211060', depth: 3, direction: 'both', max_nodes: 10 });
  url = new URL(calls.at(-1));
  assert.equal(url.pathname, '/api/walk');
  assert.equal(url.searchParams.get('id'), '0001211060');
  assert.equal(url.searchParams.get('direction'), 'both');

  await runSpec('mobyrick--coverage', {});
  url = new URL(calls.at(-1));
  assert.equal(url.pathname, '/api/health');
  assert.equal(url.search, '');
} finally {
  globalThis.fetch = realFetch;
}

// Issue 5's failure mode: a field we declare to the caller but never put on the
// request. The spec is derived from the schema, so this pins that derivation for
// every curated row, and a query_map key must name a declared query parameter
// (MobyRick's HTTP search reads `q` while the tool input says `query`).
for (const id of expected.keys()) {
  const spec = JSON.parse(db.prepare('select spec from endpoints where id = ?').get(id).spec);
  const sent = [...spec.query, ...spec.pathParams].sort();
  assert.deepEqual(sent, Object.keys(core.inspect(db, id).input_schema.properties ?? {}).sort(), `${id} sends every field it declares`);
  for (const [from, to] of Object.entries(spec.queryMap ?? {})) {
    assert.ok(spec.query.includes(from) && to, `${id} query_map ${from} -> ${to} renames a declared query parameter`);
  }
}
const searchSpec = JSON.parse(db.prepare("select spec from endpoints where id = 'mobyrick--search'").get().spec);
assert.deepEqual(searchSpec.queryMap, { query: 'q' }, 'search sends the tool query as upstream q');

// A re-harvest must not retire or replace the curated rows.
const harvested = ingestCatalog(db, { path: fileURLToPath(new URL('../data/catalog.json', import.meta.url)) });
const harvestedCatalog = JSON.parse(readFileSync(new URL('../data/catalog.json', import.meta.url), 'utf8'));
assert.equal(harvested.inserted, harvestedCatalog.endpoints.length, 'the harvest still ingests every catalog row');
const localAfter = db.prepare("select count(*) c from endpoints where source = 'local' and coalesce(retired, 0) = 0").get().c;
assert.equal(localAfter, 7, 'local endpoints survive a re-harvest');
assert.ok(core.inspect(db, 'mobyrick--search'), 'a curated endpoint is still inspectable after a re-harvest');
db.close();
clean(DB);

console.log('mobyrick ok - 7 MobyRick endpoints, provider spec and URL shapes verified');
