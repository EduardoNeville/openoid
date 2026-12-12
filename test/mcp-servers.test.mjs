// The MCP directory and the curated MobyRick provider. Offline except for one
// local server process: no upstream calls, fetch is stubbed for URL-shape tests.
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { open } from '../src/db.mjs';
import * as core from '../src/core.mjs';
import { ingestLocal, ingestCatalog } from '../src/ingest.mjs';
import { PROVIDER_CONFIG } from '../src/providers.config.mjs';
import { executeHttp } from '../src/executor.mjs';
import { loadMcpServers, listMcpServers, getMcpServer } from '../src/mcp-directory.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DB = `/tmp/openoid-mcp-${process.pid}.db`;
const SERVER_DB = `/tmp/openoid-mcp-server-${process.pid}.db`;
const clean = (path) => { for (const suffix of ['', '-wal', '-shm']) rmSync(path + suffix, { force: true }); };

// ---------------------------------------------------------------- 1. directory
const servers = loadMcpServers();
assert.equal(servers.length, 6, 'seed lists six MCP servers');
assert.equal(new Set(servers.map((s) => s.id)).size, servers.length, 'ids are unique');

for (const s of servers) {
  assert.ok(s.name && s.description, `${s.id} has a name and description`);
  assert.ok(['stdio', 'http'].includes(s.transport), `${s.id} has a known transport`);
  assert.ok(['public', 'local'].includes(s.visibility), `${s.id} has a known visibility`);
  assert.ok(s.connect && (s.connect.command || s.connect.url || s.connect.managed_by), `${s.id} says how to connect`);
  assert.ok(s.tools.length > 0, `${s.id} lists tools`);
  for (const tool of s.tools) assert.ok(tool.name && tool.purpose, `${s.id} tool has a name and purpose`);
  assert.ok(s.docs_url === null || /^https:\/\//.test(s.docs_url), `${s.id} docs_url is https or null`);
  assert.ok(s.source_repo === null || /^https:\/\//.test(s.source_repo), `${s.id} source_repo is https or null`);
}

const publicServers = listMcpServers({ visibility: 'public' });
assert.deepEqual(publicServers.map((s) => s.id), ['mobyrick'], 'only MobyRick is public');
assert.equal(listMcpServers({ visibility: 'local' }).length, 5, 'the other five are local');

const moby = getMcpServer('mobyrick');
assert.equal(moby.transport, 'stdio');
assert.equal(moby.visibility, 'public');
assert.deepEqual(
  moby.tools.map((t) => t.name),
  ['resolve_person', 'get_perimeter', 'get_entity_graph', 'get_changes', 'get_moves', 'get_coverage', 'walk_graph'],
  'MobyRick lists its seven MCP tools'
);
assert.equal(getMcpServer('nope'), null, 'unknown id has no entry');
assert.deepEqual(listMcpServers({ q: 'captures' }).map((s) => s.id), ['voicebox'], 'q searches tools and descriptions');
assert.deepEqual(listMcpServers({ q: 'zzzz-no-such-server' }), [], 'q can return nothing');

const directoryJson = readFileSync(new URL('../data/mcp-servers.json', import.meta.url), 'utf8');
assert.doesNotMatch(directoryJson, /postgresql:\/\/|MOBYRICK_DSN|ok_[a-f0-9]{20,}/i, 'directory carries no credentials');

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

// A re-harvest must not retire or replace the curated rows.
const harvested = ingestCatalog(db, { path: fileURLToPath(new URL('../data/catalog.json', import.meta.url)) });
const harvestedCatalog = JSON.parse(readFileSync(new URL('../data/catalog.json', import.meta.url), 'utf8'));
assert.equal(harvested.inserted, harvestedCatalog.endpoints.length, 'the harvest still ingests every catalog row');
const localAfter = db.prepare("select count(*) c from endpoints where source = 'local' and coalesce(retired, 0) = 0").get().c;
assert.equal(localAfter, 7, 'local endpoints survive a re-harvest');
assert.ok(core.inspect(db, 'mobyrick--search'), 'a curated endpoint is still inspectable after a re-harvest');
db.close();
clean(DB);

// ---------------------------------------------------------------- 4. HTTP routes
const port = 19000 + (process.pid % 500);
clean(SERVER_DB);
let child;
let logs = '';
try {
  child = spawn(process.execPath, ['src/server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', OPENOID_DB: SERVER_DB },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (c) => { logs += c; });
  child.stderr.on('data', (c) => { logs += c; });

  const deadline = Date.now() + 15_000;
  let up = false;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      if (res.ok) { up = true; break; }
    } catch { /* starting */ }
    await new Promise((r) => setTimeout(r, 150));
  }
  assert.ok(up, `server started: ${logs.slice(-500)}`);

  const list = await (await fetch(`http://127.0.0.1:${port}/public/v1/mcp-servers`)).json();
  assert.equal(list.count, 6, 'route returns six directory entries');
  assert.equal(list.items[0].id, 'mobyrick', 'public entry leads the directory');

  const filtered = await (await fetch(`http://127.0.0.1:${port}/public/v1/mcp-servers?visibility=local`)).json();
  assert.equal(filtered.count, 5, 'visibility filter returns the local five');

  const searched = await (await fetch(`http://127.0.0.1:${port}/public/v1/mcp-servers?q=voicebox`)).json();
  assert.equal(searched.count, 1, 'q filter works over HTTP');

  const one = await (await fetch(`http://127.0.0.1:${port}/public/v1/mcp-servers/mobyrick`)).json();
  assert.equal(one.id, 'mobyrick');
  assert.equal(one.tools.length, 7);

  const missing = await fetch(`http://127.0.0.1:${port}/public/v1/mcp-servers/nope`);
  assert.equal(missing.status, 404, 'unknown directory id is a 404');

  const dottedProvider = await fetch(`http://127.0.0.1:${port}/p/api.strale.io`);
  assert.equal(dottedProvider.status, 200, 'a provider id with a dot still serves the app shell');
  assert.match(dottedProvider.headers.get('content-type') || '', /text\/html/);
  assert.match(await dottedProvider.text(), /<main id="app"/);

  const badFilter = await fetch(`http://127.0.0.1:${port}/public/v1/mcp-servers?visibility=secret`);
  assert.equal(badFilter.status, 400, 'unknown visibility is a 400');

  const endpoints = await (await fetch(`http://127.0.0.1:${port}/public/v1/endpoints/mobyrick--search`)).json();
  assert.equal(endpoints.provider_id, 'mobyrick', 'the provider endpoint is served by the same server');

  const providers = await (await fetch(`http://127.0.0.1:${port}/public/v1/providers`)).json();
  const mobyrick = providers.items.find((p) => p.id === 'mobyrick');
  assert.equal(mobyrick.endpoint_count, 7, 'the provider lists seven endpoints');
  assert.equal(mobyrick.connector, true, 'the provider has a connector');
  assert.equal(mobyrick.credential_required, false, 'the provider needs no credential');
  assert.equal(mobyrick.configured, true, 'the provider is runnable');
} finally {
  if (child) {
    child.kill('SIGTERM');
    await Promise.race([once(child, 'exit'), new Promise((r) => setTimeout(r, 3000))]);
  }
  clean(SERVER_DB);
}

console.log(`mcp ok — ${servers.length} servers (${publicServers.length} public), 7 MobyRick endpoints, URL shapes and HTTP routes verified`);
