import http from 'node:http';
import { readFile, writeFile, stat, chmod } from 'node:fs/promises';
<<<<<<< HEAD
import { createHash } from 'node:crypto';
import { resolve, extname, dirname, join } from 'node:path';
import { open, createAccount, topUp, newKey } from './db.mjs';
||||||| 0bc962a
import { createHash } from 'node:crypto';
import { resolve, extname } from 'node:path';
import { open, createAccount, topUp } from './db.mjs';
=======
import { createHash, randomUUID } from 'node:crypto';
import { resolve, extname } from 'node:path';
import { open, createAccount, topUp } from './db.mjs';
>>>>>>> ui/v3
import * as core from './core.mjs';
import { ENDPOINTS, PROVIDERS, CATEGORIES } from './catalog.mjs';
import { ingestLocal } from './ingest.mjs';
import { listMcpServers, getMcpServer } from './mcp-directory.mjs';
import { seal, isConfigured } from './crypto.mjs';

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';
const DB_PATH = process.env.OPENOID_DB || 'data/openoid.db';
const PUBLIC_DIR = resolve('public');
const DEMO_FILE = join(dirname(DB_PATH), 'demo-key.txt');
const DEMO_CAP_MICROS = 10_000_000;
const ALLOW_SIGNUP = process.env.OPENOID_ALLOW_SIGNUP !== '0';
const SIGNUP_TRIAL_MICROS = 500_000;
const MAX_SIGNUPS_PER_HOUR = 10;

const db = open(DB_PATH);
core.seed(db);
ingestLocal(db);

// ---------------------------------------------------------------- demo account
let demoKey = null;
async function ensureDemoAccount() {
  if (demoKey) return demoKey;
  let key = null;
  try { key = (await readFile(DEMO_FILE, 'utf8')).trim(); } catch { /* first boot */ }
  const known = key ? db.prepare('select id from accounts where key_hash = ?').get(hash(key)) : null;
  if (known) {
    demoKey = key;
    return key;
  }
  // A checkout or backup can carry the key without the account (and vice versa):
  // rotate the deliberately public demo key instead of failing boot on the unique email.
  const existing = db.prepare('select id from accounts where email = ?').get('demo@local');
  let created;
  if (existing) {
    const rotated = newKey('ok');
    db.prepare('update accounts set key_hash = ?, key_prefix = ? where id = ?')
      .run(hash(rotated), rotated.slice(0, 10), existing.id);
    created = { key: rotated };
  } else {
    created = createAccount(db, { email: 'demo@local', balanceMicros: 1_000_000, prefix: 'ok' });
  }
  demoKey = created.key;
  await writeFile(DEMO_FILE, created.key + '\n', { mode: 0o600 });
  await chmod(DEMO_FILE, 0o600).catch(() => {});
  return demoKey;
}
const hash = (k) => createHash('sha256').update(k).digest('hex');

// Anonymous runs: $0 native endpoints are callable without any signup, so a
// stranger can try the router before minting a key. Their runs are booked to a
// keyless system account that no presented key can ever match.
const ANON_ID = 'acct_anon';
function ensureAnonAccount() {
  if (db.prepare('select id from accounts where id = ?').get(ANON_ID)) return;
  db.prepare('insert into accounts (id, email, key_hash, key_prefix, balance_micros, created_at) values (?,?,?,?,?,?)')
    .run(ANON_ID, null, hash(`anon-${randomUUID()}`), 'anon', 0, new Date().toISOString());
}
const demoAccount = () => db.prepare('select * from accounts where email = ?').get('demo@local');

// ---------------------------------------------------------------- utilities
const buckets = new Map();
function rateLimit(ip, max = 120, windowMs = 60_000) {
  const now = Date.now();
  const b = buckets.get(ip) || { count: 0, resetAt: now + windowMs };
  if (now > b.resetAt) { b.count = 0; b.resetAt = now + windowMs; }
  b.count++;
  buckets.set(ip, b);
  return b.count <= max;
}

function send(res, status, body, headers = {}) {
  const payload = typeof body === 'string' ? body : JSON.stringify(body, null, 2);
  res.writeHead(status, {
    'content-type': typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...headers,
  });
  res.end(payload);
}

function fail(res, status, code, message, details) {
  send(res, status, { error: { code, message, ...(details ? { details } : {}) } });
}

async function readJson(req, limit = 256 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw Object.assign(new Error('body too large'), { status: 413, code: 'payload_too_large' });
    chunks.push(c);
  }
  if (!size) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('body must be JSON'), { status: 400, code: 'invalid_json' });
  }
}

const clientIp = (req) => (req.socket.remoteAddress || '').replace(/^::ffff:/, '');

function bearer(req) {
  const h = req.headers.authorization || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (m) return m[1].trim();
  const x = req.headers['x-api-key'];
  return typeof x === 'string' ? x.trim() : null;
}

function requireAccount(req, res) {
  const acct = core.accountForKey(db, bearer(req));
  if (!acct) fail(res, 401, 'unauthorized', 'send Authorization: Bearer <api key>; POST /v1/keys to mint one');
  return acct;
}

// ---------------------------------------------------------------- API: public
function publicEndpoints(url) {
  const q = url.searchParams.get('q') || '';
  const category = url.searchParams.get('category');
  const provider = url.searchParams.get('provider');
  const tag = url.searchParams.get('tag');
  const limit = Number(url.searchParams.get('limit') || 50);
  const offset = Number(url.searchParams.get('offset') || 0);
  const res = core.discover(db, { query: q, category, provider, tag, limit, offset });
  return {
    query: q,
    total: res.total,
    count: res.items.length,
    offset: res.offset,
    limit: res.limit,
    items: res.items.map(({ input_schema, spec, ...rest }) => rest),
  };
}

function publicProviders() {
  const providers = core.providerMap(db);
  const all = core.listEndpoints(db);
  const byok = isConfigured();
  return Object.values(providers).map((p) => {
    const eps = all.filter((e) => e.provider_id === p.id);
    let auth = null;
    try { auth = p.auth ? JSON.parse(p.auth) : null; } catch { auth = null; }
    const connector = !!(p.base_url && auth);
    const credentialRequired = !!(auth && auth.in !== 'none' && auth.env);
    const configured = connector && (!credentialRequired || !!process.env[auth.env]);
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      docs_url: p.docs_url,
      endpoint_count: eps.length,
      from_micros: eps.length ? Math.min(...eps.map((e) => e.price_micros)) : null,
      connector,
      credential_required: credentialRequired,
      configured,
      byok_available: byok,
      endpoints: eps.length <= 50 ? eps.map((e) => e.id) : undefined,
    };
  }).sort((a, b) => b.endpoint_count - a.endpoint_count);
}

// ---------------------------------------------------------------- API: openapi
function openapi(req) {
  const origin = `http://${req.headers.host}`;
  const obj = {
    openapi: '3.1.0',
    info: { title: 'Openoid API', version: '0.1.0', description: 'Self-hosted tool marketplace and metered gateway.' },
    servers: [{ url: origin }],
    components: {
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } },
      schemas: {
        Error: { type: 'object', properties: { error: { type: 'object', properties: { code: { type: 'string' }, message: { type: 'string' } } } } },
        Endpoint: {
          type: 'object',
          properties: {
            id: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' },
            price_micros: { type: 'integer' }, price_usd: { type: 'number' },
            category: { type: 'string' }, tags: { type: 'array', items: { type: 'string' } },
            free: { type: 'boolean' },
          },
        },
      },
    },
    paths: {
      '/v1/discover': { post: { summary: 'Search the catalog', security: [{ bearer: [] }], requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { query: { type: 'string' }, category: { type: 'string' }, limit: { type: 'integer' } } } } } }, responses: { 200: { description: 'ranked endpoint cards' } } } },
      '/v1/inspect': { post: { summary: 'Endpoint schema, price and provider', security: [{ bearer: [] }], requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['endpoint'], properties: { endpoint: { type: 'string' } } } } } }, responses: { 200: { description: 'endpoint detail' }, 404: { description: 'unknown endpoint' } } } },
      '/v1/run': { post: { summary: 'Execute an endpoint and meter it', security: [{ bearer: [] }], requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['endpoint'], properties: { endpoint: { type: 'string' }, input: { type: 'object' }, idempotency_key: { type: 'string' } } } } } }, responses: { 200: { description: 'run result' }, 402: { description: 'insufficient balance' }, 422: { description: 'tool execution failed' } } } },
      '/v1/runs/{runId}': { get: { summary: 'Get one run', security: [{ bearer: [] }], parameters: [{ name: 'runId', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'run' } } } },
      '/v1/wallet': { get: { summary: 'Balance, held and spent', security: [{ bearer: [] }], responses: { 200: { description: 'wallet' } } } },
      '/public/v1/endpoints': { get: { summary: 'Browse the catalog without a key', parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }, { name: 'category', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'endpoint list' } } } },
      '/public/v1/stats': { get: { summary: 'Aggregate counts', responses: { 200: { description: 'stats' } } } },
    },
  };
  obj['x-endpoints'] = ENDPOINTS.map((e) => ({ id: e.id, handler: e.handler, price_micros: e.price_micros, input_schema: e.input }));
  return obj;
}

// ---------------------------------------------------------------- API: agent surface
function llmsTxt(req) {
  const origin = `http://${req.headers.host}`;
  const rows = core.listEndpoints(db);
  const lines = [
    '# Openoid: a self-hosted tool marketplace for agents.',
    '#',
    `# ${rows.length} endpoints from ${PROVIDERS.length} providers, one key, metered per call.`,
    `# Docs and catalog: ${origin}/llms.txt   OpenAPI: ${origin}/openapi.json`,
    '',
    '## Connect',
    `- REST: POST ${origin}/v1/run  with  Authorization: Bearer <key>`,
    `- MCP:  stdio, run \`node src/mcp.mjs\` (tools: discover, inspect, run, wallet, runs)`,
    `- Keys: POST ${origin}/v1/keys   {"email": "you@example.com"}`,
    '',
    '## Flow',
    '1. POST /v1/discover {"query": "..."}  -> ranked endpoint cards with prices',
    '2. POST /v1/inspect  {"endpoint": id}  -> input schema, price, provider',
    '3. POST /v1/run      {"endpoint": id, "input": {...}}  -> metered, typed JSON',
    '',
    '## Endpoints',
    ...rows.map((e) => `- ${e.id} ($${e.price_usd.toFixed(4)}): ${e.description}`),
    '',
    '## Notes',
    '- Runs are charged up front and refunded on failure; `Idempotency-Key` prevents double billing.',
    '- Inputs are validated against each endpoint\'s JSON Schema before execution.',
    '- URL-fetching endpoints refuse private, loopback and link-local addresses.',
  ];
  return lines.join('\n');
}

function skillMd(req) {
  const origin = `http://${req.headers.host}`;
  return `---
name: openoid
description: >-
  Self-hosted tool marketplace. Discover paid endpoints, inspect their schema
  and price, and run them on one key with per-call metering.
---

# Openoid

${origin}

## Setup

Ask the operator for an API key, or mint one:

\`\`\`bash
curl -s -X POST ${origin}/v1/keys -H 'content-type: application/json' -d '{"email":"you@example.com"}'
\`\`\`

## Use it

\`\`\`bash
KEY=<api key>
curl -s -X POST ${origin}/v1/discover -H "Authorization: Bearer $KEY" \\
  -H 'content-type: application/json' -d '{"query":"page metadata"}'

curl -s -X POST ${origin}/v1/run -H "Authorization: Bearer $KEY" \\
  -H 'content-type: application/json' \\
  -d '{"endpoint":"webgraph--page_meta","input":{"url":"https://example.com"}}'
\`\`\`

## Rules

- Always \`inspect\` before \`run\`: the input schema is authoritative.
- An empty or failed result is a failed run; it is refunded, not billed.
- Do not retry a paid run without an \`Idempotency-Key\`.
`;
}

// ---------------------------------------------------------------- router
async function handleApi(req, res, url) {
  const p = url.pathname;
  const method = req.method;

  if (p === '/public/v1/stats' && method === 'GET') return send(res, 200, core.stats(db));
  if (p === '/public/v1/endpoints' && method === 'GET') return send(res, 200, publicEndpoints(url));
  if (p === '/public/v1/providers' && method === 'GET') {
    const items = publicProviders();
    return send(res, 200, { count: items.length, items });
  }
  if (p === '/public/v1/mcp-servers' && method === 'GET') {
    const items = listMcpServers({ q: url.searchParams.get('q') || '' });
    return send(res, 200, { count: items.length, items });
  }
  if (p.startsWith('/public/v1/mcp-servers/') && method === 'GET') {
    const entry = getMcpServer(decodeURIComponent(p.slice('/public/v1/mcp-servers/'.length)));
    return entry ? send(res, 200, entry) : fail(res, 404, 'mcp_server_not_found', 'no such MCP server');
  }
  if (p === '/public/v1/categories' && method === 'GET') {
    const rows = db.prepare(`
      select c.id, c.name, c.description, count(e.id) as endpoint_count,
             min(nullif(e.price_micros, 0)) as from_micros
      from categories c left join endpoints e on e.category = c.id
      group by c.id having endpoint_count > 0 order by endpoint_count desc`).all();
    return send(res, 200, { count: rows.length, items: rows });
  }
  if (p.startsWith('/public/v1/endpoints/') && method === 'GET') {
    const e = core.inspect(db, decodeURIComponent(p.slice('/public/v1/endpoints/'.length)));
    return e ? send(res, 200, e) : fail(res, 404, 'endpoint_not_found', 'no such endpoint');
  }
  if (p === '/public/v1/runs' && method === 'GET') return send(res, 200, { items: core.recentRuns(db, Number(url.searchParams.get('limit') || 20)) });

  if (p === '/v1/keys' && method === 'POST') {
    if (!ALLOW_SIGNUP) return fail(res, 403, 'signup_disabled', 'this instance has signup disabled; ask the operator for a key');
    if (signups() >= MAX_SIGNUPS_PER_HOUR) return fail(res, 429, 'signup_rate_limited', 'too many keys minted; try later');
    const body = await readJson(req);
    const email = typeof body.email === 'string' && body.email.length <= 200 && body.email.includes('@') ? body.email : null;
    const created = createAccount(db, { email, balanceMicros: SIGNUP_TRIAL_MICROS });
    bumpSignups();
    return send(res, 201, { account_id: created.id, api_key: created.key, trial_micros: SIGNUP_TRIAL_MICROS, note: 'the key is shown once' });
  }

  // Free endpoints, no key required: 60 calls/hour per IP.
  if (p === '/v1/run' && method === 'POST' && !bearer(req)) {
    const body = await readJson(req);
    const ep = core.inspect(db, body.endpoint);
    if (!ep) return fail(res, 404, 'endpoint_not_found', `no endpoint ${body.endpoint}`);
    if (ep.price_micros === 0 && ep.kind === 'native') {
      if (!rateLimit(`anon:${clientIp(req)}`, 60, 3_600_000)) {
        return fail(res, 429, 'anonymous_rate_limited', 'free anonymous calls are 60/hour per IP; POST /v1/keys for a key and higher limits');
      }
      try {
        const out = await core.run(db, { accountId: ANON_ID, endpointId: ep.id, input: body.input ?? {}, idemKey: null });
        return send(res, 200, { ...out, anonymous: true, hint: 'this endpoint is free; paid endpoints need a key from POST /v1/keys' });
      } catch (err) {
        if (err instanceof core.RunError) return fail(res, err.status, err.code, err.message, err.details);
        throw err;
      }
    }
    return fail(res, 401, 'unauthorized', `this endpoint costs ${ep.price_usd} and needs a key; $0 endpoints run without one`);
  }

  const acct = requireAccount(req, res);
  if (!acct) return;

  // --- provider keys (BYOK) ---
  if (p === '/v1/provider-keys' && method === 'POST') {
    if (!isConfigured()) return fail(res, 501, 'byok_unavailable', 'BYOK encryption is not configured; set OPENOID_SECRET');
    const body = await readJson(req);
    const providerId = typeof body.provider === 'string' ? body.provider.trim() : '';
    const key = typeof body.key === 'string' ? body.key.trim() : '';
    if (!providerId) return fail(res, 400, 'unknown_provider', 'provider is required');
    if (!key) return fail(res, 400, 'invalid_key', 'key is required');
    if (key.length > 512) return fail(res, 400, 'invalid_key', 'key exceeds 512 characters');
    // Verify provider exists and has auth config
    const provider = db.prepare('select auth from providers where id = ?').get(providerId);
    if (!provider) return fail(res, 400, 'unknown_provider', 'provider not found in catalog');
    let auth = null;
    try { auth = provider.auth ? JSON.parse(provider.auth) : null; } catch { auth = null; }
    if (!auth || auth.in === 'none') return fail(res, 400, 'unknown_provider', 'provider does not accept credentials');
    // Store sealed key
    const sealed = seal(key);
    const keyLast4 = key.slice(-4);
    db.prepare(
      'insert or replace into provider_keys (account_id, provider_id, sealed, key_last4, created_at) values (?,?,?,?,?)'
    ).run(acct.id, providerId, sealed, keyLast4, core.nowIso());
    return send(res, 201, { provider: providerId, key_last4: keyLast4 });
  }

  if (p === '/v1/provider-keys' && method === 'GET') {
    const rows = db.prepare(
      'select provider_id, key_last4, created_at from provider_keys where account_id = ? order by created_at desc'
    ).all(acct.id);
    const items = rows.map((r) => ({ provider: r.provider_id, key_last4: r.key_last4, created_at: r.created_at }));
    return send(res, 200, { items });
  }

  if (p.startsWith('/v1/provider-keys/') && method === 'DELETE') {
    const providerId = decodeURIComponent(p.slice('/v1/provider-keys/'.length));
    const result = db.prepare('delete from provider_keys where account_id = ? and provider_id = ?').run(acct.id, providerId);
    if (result.changes === 0) return fail(res, 404, 'not_found', 'no such provider key for this account');
    return send(res, 204, null);
  }

  if (p === '/v1/wallet' && method === 'GET') return send(res, 200, core.wallet(db, acct.id));
  if (p === '/v1/runs' && method === 'GET') return send(res, 200, { items: core.runsFor(db, acct.id, Number(url.searchParams.get('limit') || 25)) });

  if (p.startsWith('/v1/runs/') && method === 'GET') {
    const { row, mine } = core.getRun(db, acct.id, decodeURIComponent(p.slice('/v1/runs/'.length)));
    if (!row || !mine) return fail(res, 404, 'run_not_found', 'no such run for this account');
    return send(res, 200, {
      run_id: row.id, endpoint: row.endpoint_id, status: row.status,
      cost_micros: row.cost_micros, cost_usd: row.cost_micros / 1e6,
      created_at: row.created_at, finished_at: row.finished_at, elapsed_ms: row.elapsed_ms,
      input: JSON.parse(row.input), output: row.output ? JSON.parse(row.output) : null, error: row.error || null,
    });
  }

  if (p === '/v1/discover' && method === 'POST') {
    const body = await readJson(req);
    const found = core.discover(db, {
      query: body.query || '', category: body.category || null, provider: body.provider || null,
      tag: body.tag || null, limit: body.limit || 20, offset: body.offset || 0,
    });
    return send(res, 200, { total: found.total, count: found.items.length, offset: found.offset, items: found.items });
  }

  if (p === '/v1/inspect' && method === 'POST') {
    const body = await readJson(req);
    const e = core.inspect(db, body.endpoint);
    return e ? send(res, 200, e) : fail(res, 404, 'endpoint_not_found', `no endpoint ${body.endpoint}`);
  }

  if (p === '/v1/run' && method === 'POST') {
    const body = await readJson(req);
    const idemKey = req.headers['idempotency-key'] || body.idempotency_key || null;
    try {
      const out = await core.run(db, { accountId: acct.id, endpointId: body.endpoint, input: body.input ?? {}, idemKey });
      return send(res, 200, out);
    } catch (err) {
      if (err instanceof core.RunError) return fail(res, err.status, err.code, err.message, err.details);
      throw err;
    }
  }

  return fail(res, 404, 'not_found', `no route ${method} ${p}`);
}

let signupCount = 0;
let signupWindow = Date.now();
const signups = () => (Date.now() - signupWindow > 3_600_000 ? ((signupWindow = Date.now()), (signupCount = 0)) : signupCount);
const bumpSignups = () => signupCount++;

async function handleDemo(req, res, url) {
  const key = await ensureDemoAccount();
  if (url.pathname === '/api/demo/key' && req.method === 'GET') {
    const acct = demoAccount();
    return send(res, 200, { api_key: key, account_id: acct.id, balance_micros: acct.balance_micros, warning: 'shared demo account, capped at $10' });
  }
  if (url.pathname === '/api/demo/topup' && req.method === 'POST') {
    const acct = demoAccount();
    if (acct.balance_micros >= DEMO_CAP_MICROS) {
      return send(res, 409, { error: { code: 'demo_cap_reached', message: `demo balance is capped at $${DEMO_CAP_MICROS / 1e6}` }, balance_micros: acct.balance_micros });
    }
    topUp(db, acct.id, 1_000_000, 'demo-topup');
    return send(res, 200, { balance_micros: demoAccount().balance_micros });
  }
  return fail(res, 404, 'not_found', 'no such demo route');
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon' };

async function serveStatic(res, pathname) {
  const rel = pathname === '/' || !pathname.includes('.') ? '/index.html' : pathname;
  const file = resolve(PUBLIC_DIR, '.' + rel);
  if (!file.startsWith(PUBLIC_DIR)) return false;
  try {
    const info = await stat(file);
    if (!info.isFile()) return false;
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(body);
    return true;
  } catch {
    return false;
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (!rateLimit(clientIp(req), url.pathname.startsWith('/public/') ? 240 : 120)) {
      return fail(res, 429, 'rate_limited', 'too many requests');
    }
    if (url.pathname === '/health') return send(res, 200, { ok: true, uptime_s: Math.round(process.uptime()) });
    if (url.pathname === '/openapi.json') return send(res, 200, openapi(req));
    if (url.pathname === '/llms.txt') return send(res, 200, llmsTxt(req));
    if (url.pathname === '/SKILL.md') return send(res, 200, skillMd(req));
    if (url.pathname.startsWith('/api/demo/')) return await handleDemo(req, res, url);
    if (url.pathname.startsWith('/public/') || url.pathname.startsWith('/v1/')) return await handleApi(req, res, url);
    if (await serveStatic(res, url.pathname)) return;
    const appRoute = /^\/(?:[epc]\/|runs\/?$|dashboard\/?$|mcp\/?$|docs\/?$)/.test(url.pathname);
    if (!url.pathname.includes('.') || appRoute) {
      const shell = await readFile(resolve(PUBLIC_DIR, 'index.html'));
      res.writeHead(200, { 'content-type': MIME['.html'] });
      return res.end(shell);
    }
    return fail(res, 404, 'not_found', `no route ${url.pathname}`);
  } catch (err) {
    if (err.status) return fail(res, err.status, err.code || 'bad_request', err.message);
    console.error('[openoid]', err);
    return fail(res, 500, 'internal_error', 'unexpected server error');
  }
});

await ensureDemoAccount();
ensureAnonAccount();
server.listen(PORT, HOST, () => {
  console.log(`openoid listening on http://${HOST}:${PORT}  (${core.stats(db).endpoint_count} endpoints)`);
});
