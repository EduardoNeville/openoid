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

// The removed surface stays out of the machine-readable docs.
const paths = Object.keys(openapi().paths);
for (const gone of ['/v1/wallet', '/public/v1/runs', '/public/v1/mcp-servers']) {
  assert.equal(paths.includes(gone), false, `openapi does not list ${gone}`);
  assert.equal(docs['llms.txt'].includes(gone), false, `llms.txt does not list ${gone}`);
}
for (const path of ['/v1/accounts', '/v1/sessions', '/v1/me', '/v1/me/submissions', '/v1/publish', '/v1/keys']) {
  assert.ok(paths.includes(path), `openapi documents ${path}`);
}

// Banned words never reach the agent docs, and publishing is the only thing
// that asks for an account.
for (const [name, text] of Object.entries(docs)) {
  assert.doesNotMatch(text, /self-hosted|metered|billed|refunded|wallet|balance|trial|\u2014/i, `${name} obeys the word bans`);
}
assert.match(docs['llms.txt'], /no login/, 'llms.txt says browsing and MCP need no login');
assert.match(docs['llms.txt'], /Publishing needs an account/, 'llms.txt says publishing needs an account');

const stats = core.stats(db);
const header = llmsTxt(db).split('\n')[2];
assert.ok(header.includes(`${core.listEndpoints(db).length} endpoints`), 'header counts the catalog');
assert.ok(header.includes(`from ${stats.provider_count} providers`), 'header counts providers from the DB, not native handlers');

console.log(`docs ok - ${header.replace(/^# /, '')}`);
