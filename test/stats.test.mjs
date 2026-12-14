// stats.free_endpoints must count exactly the rows the API serves as free.
// Run: node test/stats.test.mjs
import assert from 'node:assert/strict';
import { open } from '../src/db.mjs';
import * as core from '../src/core.mjs';

const db = open(':memory:');
db.prepare('insert into providers (id, name, description) values (?,?,?)').run('p', 'P', 'a provider');
const ins = db.prepare(`insert into endpoints (id, provider_id, name, description, price_micros, category, tags, input_schema, handler, kind, source, price_type, retired)
  values (?, 'p', ?, ?, ?, 'test', '[]', '{}', 'http', 'http', 'test', ?, ?)`);
const rows = [
  // A $0 amount means free only when the price is a fixed zero.
  ['fixed-free', 0, 'fixed', 0],
  ['fixed-paid', 1000, 'fixed', 0],
  ['quote', 0, 'quote', 0],
  ['metered', 0, 'metered', 0],
  ['starting-at', 0, 'starting_at', 0],
  // Retired rows are not in the catalog, so they are not counted either.
  ['retired-free', 0, 'fixed', 1],
];
for (const [id, price, type, retired] of rows) ins.run(id, id, id, price, type, retired);

const live = core.listEndpoints(db);
const free = live.filter((e) => e.free);
assert.deepEqual(free.map((e) => e.id), ['fixed-free'], 'only the fixed $0 row is free');
assert.equal(core.stats(db).free_endpoints, free.length, 'stats.free_endpoints counts the free rows, not the $0 rows');
assert.equal(core.stats(db).free_endpoints, 1, 'one free endpoint');

// The shipped seed obeys the same rule.
const seeded = open(':memory:');
core.seed(seeded);
const seededStats = core.stats(seeded);
assert.equal(seededStats.free_endpoints, core.listEndpoints(seeded).filter((e) => e.free).length, 'seeded catalog agrees with its own free flag');

// A provider counts only while it has a live endpoint: a retired-only provider is
// not a provider you can call, and the listing already drops it.
assert.equal(core.stats(db).provider_count, 1, 'only the provider with a live endpoint counts');
assert.equal(core.stats(seeded).provider_count, new Set(core.listEndpoints(seeded).map((e) => e.provider_id)).size, 'seeded provider count agrees with the listing');

console.log(`stats ok - ${live.length} fixture rows, ${free.length} free, seeded catalog ${seededStats.free_endpoints} free of ${seededStats.endpoint_count}`);
db.close();
seeded.close();
