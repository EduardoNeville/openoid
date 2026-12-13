// Assert-based, offline self-check for the stdio MCP server: it is a thin
// client of the hosted REST API. globalThis.fetch is stubbed, so nothing
// touches the network and no local catalog is opened.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from '../src/mcp.mjs';

const ORIGIN = 'https://origin.test';
const API_KEY = 'ok_test';
const MCP = fileURLToPath(new URL('../src/mcp.mjs', import.meta.url));

const calls = [];
let next = () => ({ status: 200, body: { ok: true } });
globalThis.fetch = async (url, init) => {
  calls.push({ url: String(url), method: init.method, headers: init.headers, body: init.body ? JSON.parse(init.body) : null });
  const { status, body } = next();
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
};

const server = createServer({ origin: ORIGIN, apiKey: API_KEY });
const call = async (name, args) => (await server.handle({
  jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args },
})).result;

const listed = await server.handle({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
const tools = listed.result.tools;
assert.deepEqual(tools.map((t) => t.name), ['discover', 'inspect', 'run', 'runs'], 'four tools');

const before = calls.length;
await call('discover', { query: 'page metadata', limit: 3 });
await call('inspect', { endpoint: 'webgraph--page_meta' });
await call('run', { endpoint: 'webgraph--page_meta', input: { url: 'https://example.com' }, idempotency_key: 'idem-1' });
await call('runs', { limit: 5 });
const sent = calls.slice(before);
assert.deepEqual(sent.map((c) => [c.method, c.url]), [
  ['POST', `${ORIGIN}/v1/discover`],
  ['POST', `${ORIGIN}/v1/inspect`],
  ['POST', `${ORIGIN}/v1/run`],
  ['GET', `${ORIGIN}/v1/runs?limit=5`],
], 'each tool hits its REST path with the right method');
for (const c of sent) assert.equal(c.headers.authorization, `Bearer ${API_KEY}`, `every call carries the bearer key: ${c.url}`);
assert.equal(sent[2].body.idempotency_key, 'idem-1', 'run forwards idempotency_key');
assert.deepEqual(sent[2].body.input, { url: 'https://example.com' }, 'run forwards input');

next = () => ({ status: 401, body: { error: { code: 'unauthorized', message: 'unknown account' } } });
const rejected = await call('inspect', { endpoint: 'webgraph--page_meta' });
assert.equal(rejected.isError, true, 'a rejected key becomes an MCP tool error');
assert.match(JSON.parse(rejected.content[0].text).error.message, /mint a free key at https:\/\/origin\.test\/docs/, 'the error says where to mint a key');

globalThis.fetch = async () => new Response('<html>oops</html>', { status: 200 });
const garbage = await call('discover', { query: 'page metadata' });
assert.equal(garbage.isError, true, 'a non-JSON body is a tool error, not a crash');

const env = { ...process.env };
delete env.OPENOID_API_KEY;
const child = spawnSync(process.execPath, [MCP], { env, encoding: 'utf8', timeout: 15_000 });
assert.notEqual(child.status, 0, 'a missing key is a non-zero exit');
assert.equal(child.signal, null, 'it exits instead of hanging');
assert.match(child.stderr, /OPENOID_API_KEY/, 'stderr names the missing variable');

console.log('mcp client ok - four tools against the hosted REST API');
