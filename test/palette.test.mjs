// Palette engine and index builder self-check. Offline: no network, no HTTP.
// Run: node test/palette.test.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../tools/build-palette-index.mjs';
import { rank, search } from '../public/palette.mjs';

// 1. Build the real index into a temp path (never public/).
const dir = mkdtempSync(join(tmpdir(), 'openoid-palette-'));
const tmpPath = join(dir, 'palette-index.json');
let index;
try {
  build(tmpPath);
  index = JSON.parse(readFileSync(tmpPath, 'utf8'));
} finally {
  rmSync(dir, { recursive: true, force: true });
}

assert.equal(index.count, index.rows.length, 'count matches rows');
assert.ok(index.count > 4000, `expected more than 4000 rows, got ${index.count}`);
const ids = new Set(index.rows.map((row) => row.id));
assert.equal(ids.size, index.rows.length, 'rows are unique by id');
for (const row of index.rows) {
  assert.ok(typeof row.id === 'string' && row.id.trim(), `empty id: ${JSON.stringify(row.id)}`);
  assert.ok(typeof row.name === 'string' && row.name.trim(), `empty name on ${row.id}`);
  assert.ok(typeof row.provider === 'string' && row.provider.trim(), `empty provider on ${row.id}`);
  assert.ok(typeof row.category === 'string' && row.category.trim(), `empty category on ${row.id}`);
  assert.ok(Array.isArray(row.tags) && row.tags.length <= 5, `tags capped at 5 on ${row.id}`);
  for (const value of [row.id, row.name, row.provider, row.category, ...row.tags]) {
    assert.equal(value, value.trim(), `untrimmed string on ${row.id}`);
  }
}

// 2. search(): grouping, per-group cap, overall total, empty query.
const fixture = {
  rows: [
    { id: 'p--a', name: 'Instagram profile', provider: 'Alpha', category: 'instagram', tags: ['social'] },
    { id: 'p--b', name: 'Instagram reels', provider: 'Alpha', category: 'instagram', tags: ['video'] },
    { id: 'p--c', name: 'Instagram comments', provider: 'Alpha', category: 'instagram', tags: ['social'] },
    { id: 'p--d', name: 'Instagram stories', provider: 'Alpha', category: 'instagram', tags: ['social'] },
    { id: 'p--e', name: 'Instagram hashtags', provider: 'Beta', category: 'instagram', tags: ['social'] },
    { id: 'p--f', name: 'Instagram post', provider: 'Beta', category: 'ecommerce', tags: ['social'] },
    { id: 'p--g', name: 'Café menu', provider: 'Gamma', category: 'news', tags: ['food'] },
  ],
};

const found = search(fixture, 'instagram', { limit: 3 });
assert.equal(found.total, 6, 'overall total counts every matching row');
assert.equal(found.groups.length, 2, 'matches are grouped by category');
assert.equal(found.groups[0].id, 'instagram', 'group order is match count descending');
assert.equal(found.groups[0].total, 5, 'group total counts all matches in the category');
assert.equal(found.groups[0].items.length, 3, 'per-group items are capped at limit');
assert.equal(found.groups[1].id, 'ecommerce');
assert.equal(found.groups[1].total, 1);
assert.equal(found.groups[1].items.length, 1);

const empty = search(fixture, '   ');
assert.equal(empty.total, 7, 'empty query totals every row');
assert.equal(empty.groups.length, 3, 'empty query returns every category');
assert.ok(empty.groups.every((group) => group.items.length === 0), 'empty query groups have no items');
assert.equal(empty.groups[0].id, 'instagram', 'empty query groups are ordered by count descending');
assert.equal(empty.groups[0].total, 5, 'empty query keeps the full per-category total');

assert.equal(search(fixture, 'cafe').total, 1, 'search is accent-insensitive');

// 3. Ranking: name beats tag; multi-word requires every word.
const rankFixture = [
  { id: 'p--tag', name: 'Social graph', provider: 'Alpha', category: 'social', tags: ['instagram'] },
  { id: 'p--name', name: 'Instagram', provider: 'Beta', category: 'social', tags: [] },
  { id: 'p--both', name: 'Instagram profile lookup', provider: 'Alpha', category: 'social', tags: [] },
  { id: 'p--one', name: 'Instagram lookup', provider: 'Alpha', category: 'social', tags: [] },
];
assert.equal(rank(rankFixture, 'instagram')[0].id, 'p--name', 'exact name match outranks a tag match');
assert.deepEqual(
  rank(rankFixture, 'instagram profile').map((row) => row.id),
  ['p--both'],
  'a two-word query requires both words'
);

// 4. Acceptance check from research/19: `insta` returns an instagram group whose
// total equals the number of index rows in that category (expected value derived).
const insta = search(index, 'insta');
const instagramGroup = insta.groups.find((group) => group.id === 'instagram');
assert.ok(instagramGroup, 'insta returns an instagram group');
const instagramRows = index.rows.filter((row) => row.category === 'instagram').length;
assert.equal(instagramGroup.total, instagramRows, 'instagram group total equals the index rows in that category');
const allLive = search(index, '');
assert.ok(allLive.groups.length > 50, 'empty query lists the whole taxonomy');

console.log(
  `palette ok - ${index.count} rows, ${allLive.groups.length} categories on empty query, ${instagramGroup.total} instagram for insta`
);
