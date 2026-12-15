// The gateway registry sync revives tombstoned same-id rows as hosted $0 rows,
// retires rows the registry dropped, and never clobbers base_url/auth. Offline.
// Run: node test/gateway-sync.test.mjs
import assert from 'node:assert/strict';
import { open } from '../src/db.mjs';
import { syncGateway } from '../src/gateway-sync.mjs';
import * as core from '../src/core.mjs';

const db = open(':memory:');

const insProvider = db.prepare('insert into providers (id, name, description, url, docs_url, base_url, auth) values (?,?,?,?,?,?,?)');
insProvider.run('nasdaq', 'Nasdaq', 'Paid upstream', 'https://old.example', null, 'https://api.nasdaq.example', JSON.stringify({ in: 'bearer', env: 'NASDAQ_KEY' }));
insProvider.run('nativep', 'Native', 'A native provider', null, null, null, null);

const insEndpoint = db.prepare(`insert into endpoints (id, provider_id, name, description, price_micros, category, tags, input_schema, handler, kind, spec, source, retired, price_type)
  values (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
// Paid row retired by the earlier stand-in cleanup; the gateway owns this id now.
insEndpoint.run('nasdaq--get_stock_quote', 'nasdaq', 'Get Stock Quote', 'Paid row', 5000, 'equities', '["paid"]', '{"type":"object"}', 'http', 'http', '{"method":"GET","path":"/quote"}', 'monid-odp', 1, 'fixed');
insEndpoint.run('nativep--free', 'nativep', 'Free native', 'free', 0, 'compute', '[]', '{}', 'native', 'native', null, 'native', 0, 'fixed');
insEndpoint.run('nativep--paid', 'nativep', 'Paid native', 'paid', 1000, 'compute', '[]', '{}', 'native', 'native', null, 'native', 0, 'fixed');

const registry = {
  generated_at: '2026-12-15T00:00:00.000Z',
  providers: [
    { id: 'nasdaq', name: 'Nasdaq Gateway', description: 'Gateway description', url: 'https://new.example', docs_url: 'https://docs.example' },
    { id: 'yahoo-finance', name: 'Yahoo Finance', description: 'Quotes', url: null, docs_url: 'https://finance.example' },
  ],
  endpoints: [
    {
      id: 'nasdaq--get_stock_quote', provider: 'nasdaq', backend: 'nasdaq', repo_id: 'nasdaq--~get_stock_quote',
      name: 'Get Stock Quote', description: 'Gateway quote', category: 'equities',
      tags: ['finance', 'free'], keywords: [], aliases: [], price_micros: 0,
      input_schema: { type: 'object', properties: { symbol: { type: 'string' } }, required: ['symbol'] },
    },
    {
      id: 'yahoo_finance--get_quote', provider: 'yahoo-finance', backend: 'yahoo-finance', repo_id: 'yahoo-finance--~get_quote',
      name: 'Get Quote', description: 'Gateway quote', category: 'equities',
      tags: ['finance'], keywords: [], aliases: [], price_micros: 0,
      input_schema: { type: 'object' },
    },
  ],
};
const okFetch = () => async (url) => {
  assert.equal(url, 'http://gateway.test/registry.json', 'fetches registry.json from the configured URL');
  return { ok: true, status: 200, json: async () => registry };
};

const before = core.stats(db);
assert.equal(before.endpoint_count, 2, 'baseline has two live rows');
assert.equal(before.free_endpoints, 1, 'baseline has one free row');
assert.equal(before.provider_count, 1, 'baseline counts the one provider with a live row');

const first = await syncGateway(db, { url: 'http://gateway.test', fetchImpl: okFetch() });
assert.deepEqual(first, { ok: true, providers: 2, endpoints: 2 }, 'sync reports the rows it wrote');

const revived = db.prepare('select * from endpoints where id = ?').get('nasdaq--get_stock_quote');
assert.equal(revived.kind, 'hosted');
assert.equal(revived.price_micros, 0);
assert.equal(revived.price_type, 'fixed');
assert.equal(revived.source, 'gateway');
assert.equal(revived.handler, 'gateway');
assert.equal(revived.spec, null);
assert.equal(revived.retired, 0);
assert.equal(revived.description, 'Gateway quote');
assert.deepEqual(JSON.parse(revived.tags), ['finance', 'free']);
assert.deepEqual(JSON.parse(revived.input_schema), registry.endpoints[0].input_schema);

const added = db.prepare('select * from endpoints where id = ?').get('yahoo_finance--get_quote');
assert.equal(added.kind, 'hosted');
assert.equal(added.price_micros, 0);
assert.equal(added.price_type, 'fixed');
assert.equal(added.source, 'gateway');
assert.equal(added.retired, 0);
assert.equal(added.spec, null);

const nasdaq = db.prepare('select * from providers where id = ?').get('nasdaq');
assert.equal(nasdaq.name, 'Nasdaq Gateway', 'provider copy is updated');
assert.equal(nasdaq.url, 'https://new.example');
assert.equal(nasdaq.base_url, 'https://api.nasdaq.example', 'base_url survives the upsert');
assert.equal(JSON.parse(nasdaq.auth).env, 'NASDAQ_KEY', 'auth survives the upsert');
const yahoo = db.prepare('select * from providers where id = ?').get('yahoo-finance');
assert.equal(yahoo.name, 'Yahoo Finance');
assert.equal(yahoo.docs_url, 'https://finance.example');

const after = core.stats(db);
assert.equal(after.endpoint_count, before.endpoint_count + 2, 'each hosted endpoint adds to the live catalog');
assert.equal(after.free_endpoints, before.free_endpoints + 2, 'hosted rows are fixed $0 and free');
assert.equal(after.provider_count, before.provider_count + 2, 'provider_count includes the revived and new gateway providers');
assert.ok(db.prepare("select v from meta where k = 'gateway_synced_at'").get()?.v, 'sync timestamp recorded');
assert.ok(db.prepare("select 1 from categories where id = 'equities'").get(), 'gateway category exists');

// Re-running on the same registry changes nothing.
const second = await syncGateway(db, { url: 'http://gateway.test/', fetchImpl: okFetch() });
assert.deepEqual(second, { ok: true, providers: 2, endpoints: 2 });
assert.deepEqual(core.stats(db), after, 'stats unchanged on re-run');
assert.equal(db.prepare("select count(*) c from endpoints where source = 'gateway'").get().c, 2, 'no duplicate rows');

// A registry that drops an endpoint retires it.
const removed = { ...registry, endpoints: [registry.endpoints[0]] };
const third = await syncGateway(db, {
  url: 'http://gateway.test',
  fetchImpl: async () => ({ ok: true, status: 200, json: async () => removed }),
});
assert.deepEqual(third, { ok: true, providers: 2, endpoints: 1 });
assert.equal(db.prepare('select retired from endpoints where id = ?').get('yahoo_finance--get_quote').retired, 1);
assert.equal(core.stats(db).endpoint_count, after.endpoint_count - 1, 'the removed row leaves the live catalog');

// A failed fetch, a non-200 and a bad shape all leave the database untouched.
const snapshot = JSON.stringify(db.prepare('select * from endpoints order by id').all())
  + JSON.stringify(core.stats(db));
const offline = await syncGateway(db, {
  url: 'http://gateway.test',
  fetchImpl: async () => { throw new Error('getaddrinfo ENOTFOUND gateway'); },
});
assert.equal(offline.ok, false);
assert.equal(offline.skipped, true);
assert.match(offline.reason, /ENOTFOUND/);
const http503 = await syncGateway(db, {
  url: 'http://gateway.test',
  fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({}) }),
});
assert.equal(http503.ok, false);
assert.equal(http503.skipped, true);
const badShape = await syncGateway(db, {
  url: 'http://gateway.test',
  fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ providers: [] }) }),
});
assert.equal(badShape.ok, false);
assert.equal(badShape.skipped, true);
const afterFailures = JSON.stringify(db.prepare('select * from endpoints order by id').all())
  + JSON.stringify(core.stats(db));
assert.equal(afterFailures, snapshot, 'failed syncs change nothing');

console.log(`gateway-sync ok - ${after.endpoint_count} live endpoints after sync, ${after.free_endpoints} free, ${after.provider_count} providers`);
db.close();
