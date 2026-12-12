// Assert-based self-check for the generated agent docs. No network, no HTTP
// server: the builders are pure functions of the catalog.
import assert from 'node:assert/strict';
import { open } from '../src/db.mjs';
import * as core from '../src/core.mjs';
import { PUBLIC_ORIGIN, llmsTxt, skillMd, openapi } from '../src/docs.mjs';

const CANONICAL = 'https://openoid.eduardoneville.com';
assert.equal(PUBLIC_ORIGIN, CANONICAL, 'default origin is the canonical public URL');

const db = open(':memory:');
core.seed(db);

const docs = { 'llms.txt': llmsTxt(db), 'SKILL.md': skillMd(), 'openapi.json': JSON.stringify(openapi()) };
for (const [name, text] of Object.entries(docs)) {
  assert.ok(text.includes(CANONICAL), `${name} points at ${CANONICAL}`);
  assert.doesNotMatch(text, /\b\d+\.\d+\.\d+\.\d+\b/, `${name} carries no IP literal`);
  assert.doesNotMatch(text, /localhost|127\.0\.0\.1/, `${name} carries no loopback address`);
}

assert.equal(openapi().servers[0].url, CANONICAL, 'openapi server url is the canonical origin');

const stats = core.stats(db);
const header = llmsTxt(db).split('\n')[2];
assert.ok(header.includes(`${core.listEndpoints(db).length} endpoints`), 'header counts the catalog');
assert.ok(header.includes(`from ${stats.provider_count} providers`), 'header counts providers from the DB, not native handlers');

console.log(`docs ok — ${header.replace(/^# /, '')}`);
