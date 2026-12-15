// The shared taxonomy: static invariants, coverage against the live catalog, and
// derived counts. Boots one real server on a free port, so a catalog that grew a
// subject the groups do not claim fails here instead of in the UI.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { GROUPS, groupOf, withCounts, byCount } from '../public/taxonomy.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => {
  const probe = createServer();
  probe.on('error', rej);
  probe.listen(0, '127.0.0.1', () => { const { port } = probe.address(); probe.close(() => res(port)); });
});

// ------------------------------------------------------------ static invariants
assert.equal(GROUPS.length, 10, `GROUPS has 10 groups, found ${GROUPS.length}`);
const groupIds = GROUPS.map((g) => g.id);
assert.equal(new Set(groupIds).size, groupIds.length, `group ids are unique, found duplicates in ${JSON.stringify(groupIds)}`);
const seen = new Map();
for (const group of GROUPS) {
  assert.match(group.id, /^[a-z0-9-]+$/, `group id ${JSON.stringify(group.id)} is slug-safe`);
  assert.ok(group.name && group.name.trim(), `group ${group.id} has a name`);
  assert.ok(Array.isArray(group.subjects) && group.subjects.length > 0, `group ${group.id} has at least one subject`);
  for (const id of group.subjects) {
    assert.equal(typeof id, 'string', `subject id in group ${group.id} is a string`);
    assert.ok(id.length > 0, `subject id in group ${group.id} is non-empty`);
    assert.ok(!seen.has(id), `subject ${JSON.stringify(id)} appears in both ${seen.get(id)} and ${group.id}: each subject belongs to exactly one group`);
    seen.set(id, group.id);
  }
}
assert.equal(groupOf('__no_such_subject__'), null, 'groupOf returns null for an id no group claims');
assert.equal(groupOf('scrapers')?.id, GROUPS[0].id, 'groupOf returns the owning group object');

// ------------------------------------------------------------ live coverage
const port = await freePort();
const child = spawn(process.execPath, ['src/server.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
  stdio: 'ignore',
});
const base = `http://127.0.0.1:${port}`;
// Declared out here so the closing line can say which catalog it checked: a reader of CI
// logs needs to know whether direction 2 ran or was skipped.
let full = false;
try {
  let up = false;
  for (let i = 0; i < 60 && !up; i++) {
    try { await fetch(base + '/health'); up = true; } catch { await sleep(100); }
  }
  assert.ok(up, 'the server booted');

  const res = await fetch(base + '/public/v1/categories');
  assert.equal(res.status, 200, '/public/v1/categories answers');
  const payload = await res.json();
  const categories = payload.items;
  assert.ok(Array.isArray(categories) && categories.length > 0, 'the catalog returns categories');

  // Which catalog is this? A fresh checkout has no data/openoid.db, so the server seeds
  // the 56 native and local rows and most of the 74 subjects are legitimately absent.
  // Asserting both directions unconditionally made this suite pass only on a machine
  // that had already run the harvest - which is not CI.
  const stats = await (await fetch(base + '/public/v1/stats')).json();
  full = Number(stats.endpoint_count) >= 4000;

  // Direction 1, always: a subject the API returns must belong to a group. This is the
  // invariant that catches a catalog which grew a subject the taxonomy does not cover.
  const apiIds = new Set(categories.map((c) => c.id));
  const uncovered = categories.map((c) => c.id).filter((id) => !groupOf(id));
  assert.deepEqual(uncovered, [], `every API category resolves through groupOf(); uncovered: ${uncovered.join(', ')}`);

  // Direction 2, only on the full catalog: a subject in the taxonomy that the API does
  // not have is a typo or an invention, but on a seeded database it is just absence.
  if (full) {
    const invented = [...seen.keys()].filter((id) => !apiIds.has(id));
    assert.deepEqual(invented, [], `no group claims a subject the API does not have; invented: ${invented.join(', ')}`);
  }

  // ---------------------------------------------------------- withCounts sums
  const groups = withCounts(categories);
  const apiTotal = categories.reduce((sum, c) => sum + c.endpoint_count, 0);
  const groupTotal = groups.reduce((sum, g) => sum + g.endpoint_count, 0);
  assert.equal(groupTotal, apiTotal, `group endpoint_count sums to the API total (${groupTotal} vs ${apiTotal})`);
  for (const group of groups) {
    const own = group.subjects.reduce((sum, s) => sum + s.endpoint_count, 0);
    assert.equal(group.endpoint_count, own, `group ${group.id} endpoint_count (${group.endpoint_count}) equals the sum of its subjects (${own})`);
    assert.equal(group.subject_count, group.subjects.length, `group ${group.id} subject_count matches its subject list`);
    if (full) assert.ok(group.subjects.every((s) => !s.missing), `every subject in group ${group.id} is present in the API`);
    const floors = group.subjects.map((s) => s.from_micros).filter((n) => typeof n === 'number' && n > 0);
    assert.equal(group.from_micros, floors.length ? Math.min(...floors) : null, `group ${group.id} from_micros is its lowest positive subject floor`);
  }

  const partial = withCounts(categories.filter((c) => c.id !== 'scrapers'));
  const scraping = partial.find((g) => g.id === GROUPS[0].id);
  const scrapers = scraping.subjects.find((s) => s.id === 'scrapers');
  assert.equal(scrapers.missing, true, 'a subject absent from the data is flagged missing');
  assert.equal(scrapers.endpoint_count, 0, 'a missing subject counts 0');
  assert.equal(scraping.subjects.length, GROUPS[0].subjects.length, 'a missing subject keeps its place');
  const ordered = byCount(categories).map((g) => g.endpoint_count);
  assert.deepEqual(ordered, [...ordered].sort((a, b) => b - a), 'byCount sorts groups by endpoint_count descending');
} finally {
  child.kill('SIGKILL');
}

console.log(`taxonomy ok - ${full ? 'full catalog' : 'seeded catalog'} (${GROUPS.length} groups, ${new Set(GROUPS.flatMap((g) => g.subjects)).size} subjects)`);
