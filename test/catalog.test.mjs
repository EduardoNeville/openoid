// Independent QA of the harvested catalog at scale. Offline: in-memory DB, no HTTP.
// Run: node test/catalog.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open, createAccount, topUp } from '../src/db.mjs';
import * as core from '../src/core.mjs';
import { ingestCatalog } from '../src/ingest.mjs';

const CATALOG = fileURLToPath(new URL('../data/catalog.json', import.meta.url));

const db = open(':memory:');
const catalog = JSON.parse(readFileSync(CATALOG, 'utf8'));

// Deterministic sampling so a failure is reproducible from the seed alone.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function sampleOf(rows, n, seed) {
  const rnd = mulberry32(seed);
  const picked = new Set();
  while (picked.size < n) picked.add(Math.floor(rnd() * rows.length));
  return [...picked].map((i) => rows[i]);
}
function collect(query, pageSize = 200) {
  const all = [];
  let offset = 0;
  let total = Infinity;
  while (all.length < total) {
    const page = core.discover(db, { ...query, limit: pageSize, offset });
    total = page.total;
    if (!page.items.length) break;
    all.push(...page.items);
    offset += page.items.length;
    assert.ok(offset <= total + pageSize, 'discover pagination terminated');
  }
  assert.equal(all.length, total, 'every discover page was collected');
  return all;
}
function validValue(spec = {}) {
  if (Array.isArray(spec.enum) && spec.enum.length) return spec.enum[0];
  switch (spec.type) {
    case 'integer': return 1;
    case 'number': return 1.5;
    case 'boolean': return true;
    case 'array': return [];
    case 'object': return {};
    default: return 'x';
  }
}
function wrongValue(type) {
  switch (type) {
    case 'string': return 123;
    case 'integer': return 1.5;
    case 'number': return 'not-a-number';
    case 'boolean': return 'not-a-boolean';
    case 'array': return 'not-an-array';
    case 'object': return [];
    default: return 123;
  }
}

// ---------------------------------------------------------------- 1. ingest twice
const seeded = core.seed(db);
const first = ingestCatalog(db, { path: CATALOG, verbose: true });
const idsAfterFirst = db.prepare('select id from endpoints order by id').all().map((r) => r.id);
const second = ingestCatalog(db, { path: CATALOG, verbose: true });
const idsAfterSecond = db.prepare('select id from endpoints order by id').all().map((r) => r.id);

assert.equal(second.catalog_total, first.catalog_total, 'row count is stable across ingests');
assert.deepEqual(idsAfterSecond, idsAfterFirst, 'ids are identical across ingests');
assert.equal(second.inserted, first.inserted, 'ingest inserts the same number of catalog rows');
assert.equal(first.skipped, 0, 'no catalog endpoint is skipped');
assert.equal(first.inserted, catalog.endpoints.length, 'every catalog endpoint became a row');
const duplicateIds = db.prepare('select id from endpoints group by id having count(*) > 1').all();
assert.deepEqual(duplicateIds, [], 'no duplicate endpoint ids');

// ---------------------------------------------------------------- 2. counts and shape
const endpoints = core.listEndpoints(db);
const providerCount = db.prepare('select count(*) c from providers').get().c;
const categoryCount = db.prepare('select count(*) c from categories').get().c;
const httpCount = endpoints.filter((e) => e.kind === 'http').length;
const nativeCount = endpoints.filter((e) => e.kind === 'native').length;

assert.ok(endpoints.length > 3000, `expected >3000 endpoints, got ${endpoints.length}`);
assert.ok(providerCount > 100, `expected >100 providers, got ${providerCount}`);
assert.ok(categoryCount > 50, `expected >50 categories, got ${categoryCount}`);
assert.equal(httpCount, catalog.endpoints.length, 'every catalog row is an http connector');
assert.equal(nativeCount, seeded.endpoints, 'native rows survive ingest');

for (const e of endpoints) {
  assert.ok(typeof e.id === 'string' && e.id.trim(), `empty id: ${JSON.stringify(e.id)}`);
  assert.ok(typeof e.provider_id === 'string' && e.provider_id.trim(), `empty provider_id on ${e.id}`);
  assert.ok(typeof e.name === 'string' && e.name.trim(), `empty name on ${e.id}`);
  assert.ok(typeof e.category === 'string' && e.category.trim(), `empty category on ${e.id}`);
  assert.ok(['native', 'http'].includes(e.kind), `bad kind on ${e.id}: ${e.kind}`);
  assert.equal(typeof e.input_schema, 'object', `schema is not an object on ${e.id}`);
  assert.equal(e.input_schema.type, 'object', `schema type is not object on ${e.id}`);
  assert.ok(
    e.input_schema.properties && typeof e.input_schema.properties === 'object' && !Array.isArray(e.input_schema.properties),
    `schema has no properties object on ${e.id}`
  );
  if (e.input_schema.required !== undefined) assert.ok(Array.isArray(e.input_schema.required), `required is not an array on ${e.id}`);
}
assert.equal(
  db.prepare('select count(*) c from endpoints e left join categories c on c.id = e.category where c.id is null').get().c,
  0,
  'every endpoint category exists in categories'
);

// ---------------------------------------------------------------- 3. validation
const validationSample = sampleOf(endpoints, 200, 0x0c0ffee);
let sampledRequired = 0;
let requiredFieldsChecked = 0;
let unionFieldsSkipped = 0;
let wrongTypeRejected = 0;
for (const e of validationSample) {
  let empty;
  assert.doesNotThrow(() => { empty = core.validateInput(e.input_schema, {}); }, `validateInput threw on ${e.id}`);
  const required = e.input_schema.required || [];
  if (!required.length) continue;
  sampledRequired += 1;
  assert.equal(empty.ok, false, `empty input accepted by ${e.id} despite required fields`);

  const valid = {};
  for (const name of required) {
    if (e.input_schema.properties?.[name]) valid[name] = validValue(e.input_schema.properties[name]);
  }
  for (const field of required) {
    const spec = e.input_schema.properties?.[field];
    assert.ok(spec, `required field ${field} of ${e.id} is absent from properties`);
    // Union-typed parameters carry no type by design (presence enforced, member
    // type not), so there is nothing to assert about a wrong type.
    if (!spec.type) { unionFieldsSkipped += 1; continue; }
    const type = spec.type;
    const result = core.validateInput(e.input_schema, { ...valid, [field]: wrongValue(type) });
    assert.ok(
      (result.issues || []).some((i) => i.path === field && i.message === `must be ${type}`),
      `${e.id} accepted ${type} field ${field} as ${JSON.stringify(wrongValue(type))}`
    );
    requiredFieldsChecked += 1;
    wrongTypeRejected += 1;
  }
}
assert.ok(validationSample.length === 200, 'validation sample is 200 endpoints');
assert.ok(sampledRequired > 0, 'sample contains endpoints with required fields');
assert.ok(requiredFieldsChecked >= sampledRequired, 'every sampled required field was exercised');
assert.equal(wrongTypeRejected, requiredFieldsChecked, 'every sampled required field rejects a wrong type');

// ---------------------------------------------------------------- 4. discover pagination
const total = core.discover(db, { limit: 50 }).total;
assert.equal(total, endpoints.length, 'unfiltered discover total equals the catalog');
const seen = new Set();
for (let page = 0; page < 5; page += 1) {
  const result = core.discover(db, { limit: 50, offset: page * 50 });
  assert.equal(result.total, total, `total is stable on page ${page + 1}`);
  assert.equal(result.items.length, 50, `page ${page + 1} has 50 items`);
  for (const e of result.items) {
    assert.ok(!seen.has(e.id), `duplicate id across pages: ${e.id}`);
    seen.add(e.id);
  }
}
assert.equal(seen.size, 250, 'five pages return 250 distinct ids');

const clamped = core.discover(db, { limit: 1000 });
assert.equal(clamped.limit, 200, 'limit is clamped to 200');
assert.equal(clamped.items.length, 200, 'clamped response carries 200 items');
assert.equal(clamped.total, total, 'clamped total is unchanged');

// ---------------------------------------------------------------- 5. filters
const topCategory = db.prepare('select category, count(*) c from endpoints group by category order by c desc limit 1').get();
const categoryResult = core.discover(db, { category: topCategory.category, limit: 200 });
assert.ok(categoryResult.items.length > 0, 'category filter returns rows');
assert.ok(categoryResult.items.every((e) => e.category === topCategory.category), 'category filter leaks another category');
assert.equal(categoryResult.total, topCategory.c, 'category filter total matches the row count');

const topProvider = db.prepare('select provider_id, count(*) c from endpoints group by provider_id order by c desc limit 1').get();
const providerResult = core.discover(db, { provider: topProvider.provider_id, limit: 200 });
assert.ok(providerResult.items.length > 0, 'provider filter returns rows');
assert.ok(providerResult.items.every((e) => e.provider_id === topProvider.provider_id), 'provider filter leaks another provider');
assert.equal(providerResult.total, topProvider.c, 'provider filter total matches the row count');

const query = 'scrape';
const queryCategory = 'scrapers';
const queryAll = collect({ query });
const queryCategoryAll = collect({ query, category: queryCategory });
const queryIds = new Set(queryAll.map((e) => e.id));
assert.ok(queryAll.length > 0, 'q returns rows');
assert.ok(queryCategoryAll.length > 0, 'q+category returns rows');
assert.ok(queryCategoryAll.every((e) => e.category === queryCategory), 'q+category leaks another category');
assert.ok(queryCategoryAll.every((e) => queryIds.has(e.id)), 'q+category is not a subset of q');

// ---------------------------------------------------------------- 6. inspect
const inspectSample = sampleOf(endpoints, 200, 0x1a5bec7);
for (const e of inspectSample) {
  const got = core.inspect(db, e.id);
  assert.ok(got, `inspect failed for ${e.id}`);
  assert.equal(got.id, e.id, `inspect returned a different id for ${e.id}`);
  assert.ok(['native', 'http'].includes(got.kind), `inspect kind is ${got.kind} for ${e.id}`);
  assert.equal(got.provider?.id, e.provider_id, `inspect provider mismatch for ${e.id}`);
  if (got.kind === 'http') {
    assert.ok(got.request, `http endpoint ${e.id} has no request spec`);
    assert.ok(typeof got.request.method === 'string' && got.request.method.length > 0, `empty method for ${e.id}`);
    assert.ok(typeof got.request.path === 'string' && got.request.path.length > 0, `empty path for ${e.id}`);
  } else {
    assert.equal(got.request, null, `native endpoint ${e.id} has a request spec`);
  }
}
assert.equal(inspectSample.length, 200, 'inspect sample is 200 endpoints');

// ---------------------------------------------------------------- 7. metering
const acct = createAccount(db, { email: 'catalog-qa@test', balanceMicros: 0 });
topUp(db, acct.id, 10_000_000);

const candidates = db.prepare(`
  select e.id, e.price_micros, p.auth
  from endpoints e join providers p on p.id = e.provider_id
  where e.kind = 'http' and e.price_micros > 0 and p.base_url is not null and p.auth is not null
  order by e.id
`).all();
let metered = null;
let meteredInput = null;
for (const row of candidates) {
  const auth = JSON.parse(row.auth);
  if (!auth.env || process.env[auth.env]) continue;
  const schema = core.inspect(db, row.id).input_schema;
  const input = {};
  for (const name of schema.required || []) {
    const spec = schema.properties?.[name] || {};
    input[name] = spec.default !== undefined ? spec.default : spec.format === 'uri' ? 'https://example.com' : validValue(spec);
  }
  if (!core.validateInput(schema, input).ok) continue;
  metered = row;
  meteredInput = input;
  break;
}
assert.ok(metered, 'no paid connector with an unset credential env var to test the failure path');

const balanceBefore = core.wallet(db, acct.id).balance_micros;
const runsBefore = db.prepare('select count(*) c from runs where account_id = ?').get(acct.id).c;
await assert.rejects(
  () => core.run(db, { accountId: acct.id, endpointId: metered.id, input: meteredInput }),
  (err) => {
    assert.ok(err instanceof core.RunError, 'missing credentials must throw RunError');
    assert.equal(err.status, 422, 'missing credentials is a 422');
    assert.equal(err.code, 'provider_not_configured', 'missing credentials is provider_not_configured');
    return true;
  }
);
assert.equal(core.wallet(db, acct.id).balance_micros, balanceBefore, 'failed connector run leaves the balance unchanged');
assert.equal(db.prepare('select count(*) c from runs where account_id = ?').get(acct.id).c, runsBefore + 1, 'failed run is recorded');
const failedRun = db.prepare('select status, error, cost_micros from runs where account_id = ? order by created_at desc limit 1').get(acct.id);
assert.equal(failedRun.status, 'error', 'failed run row is status error');
assert.equal(failedRun.cost_micros, 0, 'failed run row costs 0');
assert.match(failedRun.error, /provider_not_configured/, 'failed run row carries the code');

const runsBeforeUnknown = db.prepare('select count(*) c from runs where account_id = ?').get(acct.id).c;
await assert.rejects(
  () => core.run(db, { accountId: acct.id, endpointId: 'qa--no_such_endpoint', input: {} }),
  (err) => {
    assert.ok(err instanceof core.RunError, 'unknown endpoint must throw RunError');
    assert.equal(err.status, 404, 'unknown endpoint is a 404');
    assert.equal(err.code, 'endpoint_not_found', 'unknown endpoint is endpoint_not_found');
    return true;
  }
);
assert.equal(core.wallet(db, acct.id).balance_micros, balanceBefore, 'unknown endpoint does not touch the balance');
assert.equal(db.prepare('select count(*) c from runs where account_id = ?').get(acct.id).c, runsBeforeUnknown, 'unknown endpoint creates no run row');

// ---------------------------------------------------------------- 8. pricing
let zeroPriced = 0;
for (const e of endpoints) {
  assert.ok(Number.isInteger(e.price_micros), `price_micros is not an integer on ${e.id}: ${e.price_micros}`);
  assert.ok(e.price_micros >= 0, `negative price_micros on ${e.id}: ${e.price_micros}`);
  if (e.price_micros === 0) zeroPriced += 1;
}
assert.equal(zeroPriced, core.stats(db).free_endpoints, '$0 count matches stats.free_endpoints');

// ---------------------------------------------------------------- 9. typography
// Upstream descriptions ship with em dashes; the catalog prints commas.
const rawDashes = db.prepare("select count(*) c from endpoints where description like '%' || char(8212) || '%'").get().c;
assert.ok(rawDashes > 0, `the fixture still carries ${rawDashes} descriptions with typographic dashes to strip`);
const dirty = core.listEndpoints(db).filter((e) => (e.description || '').includes('\u2014') || (e.name || '').includes('\u2014'));
assert.equal(dirty.length, 0, `every served description and name is dash-free (${dirty.length} left, e.g. ${dirty[0]?.id})`);

const s = core.stats(db);
console.log(
  `catalog ok — ${s.endpoint_count} endpoints (${httpCount} http, ${nativeCount} native), ` +
  `${s.provider_count} providers, ${s.category_count} categories, ` +
  `200 validation samples (${sampledRequired} required, ${requiredFieldsChecked} fields), 5x50 discover pages, 0 duplicate ids, ${zeroPriced} free`
);
db.close();
