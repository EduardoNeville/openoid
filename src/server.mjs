import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync, readdirSync } from 'node:fs';
import { randomUUID, createHash } from 'node:crypto';
import { resolve, extname } from 'node:path';
import { open, createAccount, hashKey, nowIso } from './db.mjs';
import * as core from './core.mjs';
import { PUBLIC_ORIGIN, openapi, llmsTxt, llmsFullTxt, skillMd } from './docs.mjs';
import { ingestLocal } from './ingest.mjs';
import { seal, isConfigured } from './crypto.mjs';
// The same views public/app.js draws, so a page is one markup however it arrives.
import { viewBrand } from '../public/views-content.mjs';

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';
const DB_PATH = process.env.OPENOID_DB || 'data/openoid.db';
const PUBLIC_DIR = resolve('public');
const DOCS_DIR = resolve('docs-site');
const DOCS_PREFIX = /^\/(?:docs|blog|changelog|assets|pagefind)(?:\/|$)/;
const ALLOW_SIGNUP = process.env.OPENOID_ALLOW_SIGNUP !== '0';
const MAX_SIGNUPS_PER_HOUR = 30;
// Abuse quotas share one five-hour window. Short bursts are still capped per
// minute by the global limiter below; these numbers are what a single IP may do
// in an afternoon, not in a minute.
const QUOTA_MS = 5 * 60 * 60 * 1000;
const SESSION_COOKIE = 'openoid_session';
const SESSION_MAX_AGE = 2_592_000;
const MAX_REGISTERS_PER_HOUR = 20;
const MAX_LOGINS_PER_HOUR = 40;
const MAX_ANON_RUNS = 300;

const db = open(DB_PATH);
core.seed(db);
ingestLocal(db);

// Anonymous runs: $0 native endpoints are callable without any signup, so a
// stranger can try the router before minting a key. Their runs are booked to a
// keyless system account that no presented key can ever match.
const ANON_ID = 'acct_anon';
function ensureAnonAccount() {
  if (db.prepare('select id from accounts where id = ?').get(ANON_ID)) return;
  db.prepare('insert into accounts (id, email, key_hash, key_prefix, balance_micros, created_at) values (?,?,?,?,?,?)')
    .run(ANON_ID, null, hashKey(`anon-${randomUUID()}`), 'anon', 0, new Date().toISOString());
}

// ---------------------------------------------------------------- utilities
const buckets = new Map();
function rateLimit(key, max = 120, windowMs = 60_000) {
  const now = Date.now();
  const b = buckets.get(key) || { count: 0, resetAt: now + windowMs };
  if (now > b.resetAt) { b.count = 0; b.resetAt = now + windowMs; }
  b.count++;
  buckets.set(key, b);
  return b.count <= max;
}

function send(res, status, body, headers = {}) {
  const payload = body === null || body === undefined
    ? ''
    : typeof body === 'string' ? body : JSON.stringify(body, null, 2);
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

// Behind the tunnel every request arrives from one peer address, so the socket
// address is useless for rate limiting unless a proxy is trusted to name the client.
const clientIp = (req) => {
  if (process.env.OPENOID_TRUST_PROXY === '1') {
    const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (xff) return xff.replace(/^::ffff:/, '');
  }
  return (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
};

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

// ---------------------------------------------------------------- sessions
// Secure for every real host on an https origin, without trusting a proxy header
// that a hop could drop. A loopback host is local development over plain http.
const overHttps = (req) => {
  if (!PUBLIC_ORIGIN.startsWith('https:')) return false;
  const host = String(req.headers.host || '').toLowerCase();
  return !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
};

function cookieToken(req) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === SESSION_COOKIE) {
      const raw = part.slice(eq + 1).trim().replace(/^"|"$/g, '');
      return raw || null;
    }
  }
  return null;
}

const sessionCookie = (req, token) =>
  `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE}${overHttps(req) ? '; Secure' : ''}`;

const clearedCookie = (req) =>
  `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${overHttps(req) ? '; Secure' : ''}`;

function sessionFor(req) {
  const token = cookieToken(req);
  const row = token ? core.lookupSession(db, token) : null;
  if (!row) return null;
  core.touchSession(db, row.id);
  const account = db.prepare('select id, email, key_prefix, publisher_name, created_at from accounts where id = ?').get(row.account_id);
  return account ? { token, account } : null;
}

const meView = (account) => ({
  account_id: account.id,
  email: account.email,
  key_prefix: account.key_prefix,
  created_at: account.created_at,
  publisher_name: account.publisher_name ?? null,
  submissions: core.submissionsFor(db, account.id),
});

// ---------------------------------------------------------------- API: accounts
async function registerAccount(req, res) {
  if (!ALLOW_SIGNUP) return fail(res, 403, 'signup_disabled', 'this instance has signup disabled');
  if (!rateLimit(`register:${clientIp(req)}`, MAX_REGISTERS_PER_HOUR, QUOTA_MS)) {
    return fail(res, 429, 'rate_limited', 'too many accounts from this IP in one five-hour window; try later');
  }
  const body = await readJson(req);
  const email = core.normalizeEmail(body.email);
  if (!email) return fail(res, 400, 'invalid_email', 'email must be one address up to 200 characters');
  if (!core.validPassword(body.password)) return fail(res, 400, 'invalid_password', 'password must be 10 to 200 characters');
  if (core.accountByEmail(db, email)) return fail(res, 409, 'email_taken', 'that email already has an account; sign in instead');
  let created;
  try {
    created = core.createPublisherAccount(db, { email, password: body.password });
  } catch {
    return fail(res, 409, 'email_taken', 'that email already has an account; sign in instead');
  }
  const token = core.createSession(db, created.id);
  return send(res, 201, { account_id: created.id, email, api_key: created.key }, { 'set-cookie': sessionCookie(req, token) });
}

async function login(req, res) {
  if (!rateLimit(`login:${clientIp(req)}`, MAX_LOGINS_PER_HOUR, QUOTA_MS)) {
    return fail(res, 429, 'rate_limited', 'too many sign-in attempts from this IP in one five-hour window; try later');
  }
  const body = await readJson(req);
  const email = core.normalizeEmail(body.email);
  const account = email ? core.accountByEmail(db, email) : null;
  if (!account || !core.verifyPassword(body.password, account.password_hash)) {
    return fail(res, 401, 'bad_credentials', 'email or password is wrong');
  }
  const token = core.createSession(db, account.id);
  return send(res, 200, { account_id: account.id, email: account.email }, { 'set-cookie': sessionCookie(req, token) });
}

function logout(req, res) {
  const token = cookieToken(req);
  if (token) core.revokeSession(db, token);
  return send(res, 204, null, { 'set-cookie': clearedCookie(req) });
}

// ---------------------------------------------------------------- API: publishing
const trimStr = (v) => (typeof v === 'string' ? v.trim() : '');

function validateSubmission(body) {
  const bad = (field, message) => ({ error: { field, message } });
  const name = trimStr(body.name);
  if (!name || name.length > 80) return bad('name', 'name must be 1 to 80 characters');
  const repo_url = trimStr(body.repo_url);
  if (repo_url.length > 300 || !/^https:\/\/\S+$/.test(repo_url)) return bad('repo_url', 'repo_url must be an https URL up to 300 characters');
  const homepage = body.homepage_url === undefined || body.homepage_url === null ? '' : trimStr(body.homepage_url);
  if (body.homepage_url !== undefined && body.homepage_url !== null && (typeof body.homepage_url !== 'string' || homepage.length > 300 || !/^https?:\/\/\S+$/.test(homepage))) {
    return bad('homepage_url', 'homepage_url must be an http(s) URL up to 300 characters');
  }
  if (!['stdio', 'http'].includes(body.transport)) return bad('transport', 'transport must be stdio or http');
  if (!Array.isArray(body.tools) || body.tools.length < 1 || body.tools.length > 20) return bad('tools', 'tools must list 1 to 20 names');
  const tools = body.tools.map(trimStr);
  if (tools.some((t) => !t || t.length > 80)) return bad('tools', 'each tool name must be 1 to 80 characters');
  if (typeof body.needs_provider_key !== 'boolean') return bad('needs_provider_key', 'needs_provider_key must be true or false');
  const license = trimStr(body.license);
  if (!license || license.length > 40) return bad('license', 'license must be 1 to 40 characters');
  const notes = body.notes === undefined || body.notes === null ? '' : trimStr(body.notes);
  if (body.notes !== undefined && body.notes !== null && (typeof body.notes !== 'string' || notes.length > 2000)) {
    return bad('notes', 'notes must be text up to 2000 characters');
  }
  return {
    value: {
      name, repo_url, homepage_url: homepage || null, transport: body.transport, tools,
      needs_provider_key: body.needs_provider_key, license, notes: notes || null,
    },
  };
}

async function publish(req, res, session) {
  if (!session) return fail(res, 401, 'unauthorized', 'publishing needs an account; POST /v1/accounts to create one');
  const body = await readJson(req);
  const checked = validateSubmission(body);
  if (checked.error) return fail(res, 400, 'invalid_submission', checked.error.message, checked.error);
  try {
    return send(res, 201, core.createSubmission(db, session.account.id, checked.value));
  } catch (err) {
    if (err instanceof core.RunError && err.code === 'already_pending') return fail(res, 409, 'already_pending', err.message);
    throw err;
  }
}

// ---------------------------------------------------------------- API: public
// The three catalog filter params shared by GET /public/v1/endpoints and
// POST /v1/discover. Absent or empty means no filter.
function parseFilters({ run, max_price, facets }) {
  const bad = (field, message) => ({ error: { field, message } });
  let runValue = null;
  if (run !== undefined && run !== null && run !== '') {
    if (typeof run !== 'string' || !core.RUN_VALUES.includes(run)) {
      return bad('run', `run must be one of ${core.RUN_VALUES.join(', ')}`);
    }
    runValue = run;
  }
  let maxPrice = null;
  if (max_price !== undefined && max_price !== null && max_price !== '') {
    const raw = typeof max_price === 'number' ? max_price : String(max_price).trim();
    const n = typeof raw === 'number' ? raw : (/^\d+$/.test(raw) ? Number(raw) : NaN);
    if (!Number.isSafeInteger(n) || n < 0) {
      return bad('max_price', 'max_price must be a non-negative integer of micros');
    }
    maxPrice = n;
  }
  let wantFacets = false;
  if (facets !== undefined && facets !== null && facets !== '' && facets !== 0 && facets !== '0') {
    if (facets === 1 || facets === '1') wantFacets = true;
    else return bad('facets', 'facets must be 1 or 0');
  }
  return { value: { run: runValue, maxPrice, facets: wantFacets } };
}

function publicEndpoints(url, filters) {
  const q = url.searchParams.get('q') || '';
  const category = url.searchParams.get('category');
  const provider = url.searchParams.get('provider');
  const tag = url.searchParams.get('tag');
  const limit = Number(url.searchParams.get('limit') || 50);
  const offset = Number(url.searchParams.get('offset') || 0);
  const res = core.discover(db, {
    query: q, category, provider, tag,
    run: filters.run, maxPrice: filters.maxPrice, facets: filters.facets,
    limit, offset,
  });
  return {
    query: q,
    total: res.total,
    count: res.items.length,
    offset: res.offset,
    limit: res.limit,
    ...(res.facets ? { facets: res.facets } : {}),
    items: res.items.map(({ input_schema, spec, ...rest }) => rest),
  };
}

function publicProviders() {
  const providers = core.providerMap(db);
  const all = core.listEndpoints(db);
  const byok = isConfigured();
  return Object.values(providers).map((p) => {
    const eps = all.filter((e) => e.provider_id === p.id);
    const { connector, credential_required: credentialRequired, configured } = core.providerFacts(p);
    return {
      id: p.id,
      name: p.name.replace(/\s*\u2014\s*/g, ', '),
      description: p.description && p.description.replace(/\s*\u2014\s*/g, ', '),
      docs_url: p.docs_url,
      endpoint_count: eps.length,
      from_micros: eps.length ? Math.min(...eps.map((e) => e.price_micros)) : null,
      connector,
      credential_required: credentialRequired,
      configured,
      byok_available: byok,
      endpoints: eps.length <= 50 ? eps.map((e) => e.id) : undefined,
    };
  })
    // A provider whose every endpoint is retired is not a provider you can call:
    // listing it with endpoint_count 0 advertises a catalog that is not there.
    .filter((p) => p.endpoint_count > 0)
    .sort((a, b) => b.endpoint_count - a.endpoint_count);
}

// openapi(), llmsTxt() and skillMd() live in docs.mjs so they can be checked off-socket.

// ---------------------------------------------------------------- API: router
async function handleApi(req, res, url) {
  const p = url.pathname;
  const method = req.method;

  if (p === '/public/v1/stats' && method === 'GET') return send(res, 200, core.stats(db));
  if (p === '/public/v1/endpoints' && method === 'GET') {
    const filters = parseFilters({
      run: url.searchParams.get('run'),
      max_price: url.searchParams.get('max_price'),
      facets: url.searchParams.get('facets'),
    });
    if (filters.error) return fail(res, 400, 'bad_filter', filters.error.message, filters.error);
    return send(res, 200, publicEndpoints(url, filters.value));
  }
  if (p === '/public/v1/providers' && method === 'GET') {
    const items = publicProviders();
    return send(res, 200, { count: items.length, items });
  }
  if (p === '/public/v1/categories' && method === 'GET') {
    // Counts and provider names come from the registry, never a hand-written list.
    // `providers` is additive: three names per subject, or none.
    // Retired rows are excluded in CATEGORY_SQL, not here.
    const rows = categoryPageRows();
    return send(res, 200, { count: rows.length, items: rows });
  }
  if (p.startsWith('/public/v1/endpoints/') && method === 'GET') {
    const e = core.inspect(db, decodeURIComponent(p.slice('/public/v1/endpoints/'.length)));
    // A retired row is not in the catalog anyone can call; the id still resolves
    // in run history and the page templates, not here.
    if (!e || e.retired) return fail(res, 404, 'endpoint_not_found', 'no such endpoint');
    return send(res, 200, e);
  }

  if (p === '/v1/keys' && method === 'POST') {
    if (!ALLOW_SIGNUP) return fail(res, 403, 'signup_disabled', 'this instance has signup disabled; ask the operator for a key');
    if (signups() >= MAX_SIGNUPS_PER_HOUR) return fail(res, 429, 'signup_rate_limited', 'too many keys minted from this IP in one five-hour window; try later');
    // A key is anonymous by contract: storing the optional email would let one
    // person squat an address that someone else later wants to register.
    const created = createAccount(db, {});
    bumpSignups();
    return send(res, 201, { account_id: created.id, api_key: created.key, note: 'the key is shown once' });
  }

  // --- accounts and sessions (identity is only needed to publish) ---
  if (p === '/v1/accounts' && method === 'POST') return await registerAccount(req, res);
  if (p === '/v1/sessions' && method === 'POST') return await login(req, res);
  if (p === '/v1/sessions' && method === 'DELETE') return logout(req, res);

  if (p === '/v1/me' && method === 'GET') {
    const session = sessionFor(req);
    return session ? send(res, 200, meView(session.account)) : fail(res, 401, 'unauthorized', 'no session; POST /v1/sessions');
  }
  if (p === '/v1/me' && method === 'PATCH') {
    const session = sessionFor(req);
    if (!session) return fail(res, 401, 'unauthorized', 'no session; POST /v1/sessions');
    const body = await readJson(req);
    const name = trimStr(body.publisher_name);
    if (!name || name.length > 80) return fail(res, 400, 'invalid_publisher_name', 'publisher_name must be 1 to 80 characters');
    core.setPublisherName(db, session.account.id, name);
    return send(res, 200, { account_id: session.account.id, email: session.account.email, publisher_name: name });
  }
  if (p === '/v1/me/submissions' && method === 'GET') {
    const session = sessionFor(req);
    return session
      ? send(res, 200, { items: core.submissionsFor(db, session.account.id) })
      : fail(res, 401, 'unauthorized', 'no session; POST /v1/sessions');
  }
  if (p === '/v1/publish' && method === 'POST') return await publish(req, res, sessionFor(req));

  // Free endpoints, no key required: 300 calls per five-hour window per IP.
  if (p === '/v1/run' && method === 'POST' && !bearer(req)) {
    const body = await readJson(req);
    const ep = core.inspect(db, body.endpoint);
    if (!ep) return fail(res, 404, 'endpoint_not_found', `no endpoint ${body.endpoint}`);
    if (ep.free) {
      if (!rateLimit(`anon:${clientIp(req)}`, MAX_ANON_RUNS, QUOTA_MS)) {
        return fail(res, 429, 'anonymous_rate_limited', 'free anonymous calls are 300 per five hours per IP; POST /v1/keys for a free key and no quota');
      }
      try {
        const out = await core.run(db, { accountId: ANON_ID, endpointId: ep.id, input: body.input ?? {}, idemKey: null });
        return send(res, 200, { ...out, anonymous: true, hint: 'runs here are free; POST /v1/keys for a key and higher limits' });
      } catch (err) {
        if (err instanceof core.RunError) return fail(res, err.status, err.code, err.message, err.details);
        throw err;
      }
    }
    return fail(res, 401, 'unauthorized', 'anonymous runs are limited to the $0 catalog; POST /v1/keys mints a free key for everything else');
  }

  // An unknown public path is a 404, not a login prompt.
  if (p.startsWith('/public/')) return fail(res, 404, 'not_found', `no route ${method} ${p}`);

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
    ).run(acct.id, providerId, sealed, keyLast4, nowIso());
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
    const filters = parseFilters({ run: body.run, max_price: body.max_price, facets: body.facets });
    if (filters.error) return fail(res, 400, 'bad_filter', filters.error.message, filters.error);
    const found = core.discover(db, {
      query: body.query || '', category: body.category || null, provider: body.provider || null,
      tag: body.tag || null, run: filters.value.run, maxPrice: filters.value.maxPrice, facets: filters.value.facets,
      limit: body.limit || 20, offset: body.offset || 0,
    });
    return send(res, 200, {
      total: found.total, count: found.items.length, offset: found.offset, items: found.items,
      ...(found.facets ? { facets: found.facets } : {}),
    });
  }

  if (p === '/v1/inspect' && method === 'POST') {
    const body = await readJson(req);
    const e = core.inspect(db, body.endpoint);
    if (!e || e.retired) return fail(res, 404, 'endpoint_not_found', `no endpoint ${body.endpoint}`);
    return send(res, 200, e);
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
const signups = () => (Date.now() - signupWindow > QUOTA_MS ? ((signupWindow = Date.now()), (signupCount = 0)) : signupCount);
const bumpSignups = () => signupCount++;

// ---------------------------------------------------------------- app shell
// The shell carries {{TITLE}}/{{DESCRIPTION}}/{{CANONICAL}} so one file serves
// every route; an older public/index.html without them is served untouched.
const SITE = PUBLIC_ORIGIN;
// The static block a crawler or a no-JS reader sees. The landing keeps the copy in
// index.html; every other route gets its own so five URLs are not one document.
const body = (eyebrow, h1, lede, links) => `<section class="landing"><p class="eyebrow">${eyebrow}</p><h1>${h1}</h1><p class="landing-statement">${lede}</p><nav class="landing-links" aria-label="Read more">${links}</nav></section>`;
const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clipped = (s, n) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};
const GONE = { status: 410, title: 'Gone', description: 'This page was removed. The catalog, docs and publish pages replace it.', robots: 'noindex,follow', body: body('Gone', 'This page was removed', 'The catalog, the docs and the publish form replace it.', '<a href="/">Catalog</a><a href="/docs">Docs</a>') };
// One map: every route, its SEO fields and what the app answers. A key ending in
// "/" matches a whole prefix.
const ROUTES = new Map([
  ['/', {
    title: 'Openoid: the open-source marketplace for MCP servers',
    description: 'An open-source catalog of tools for agents, hosted for you. Browse without a login, run free endpoints without a key, and reach it over REST or MCP.',
  }],
  ['/publish', {
    title: 'Publish your MCP server on Openoid',
    description: 'One submission form, one review, then we host the server and list its tools in the catalog. Publishing needs an account; the catalog never does.',
    body: body('Contribute / publish', 'Publish your MCP server', 'Publishers bring the servers; we review them and host them. A login is needed to publish and for nothing else.', '<a href="/account">Sign in</a><a href="/docs">Docs</a>'),
  }],
  ['/about', {
    title: 'About Openoid',
    description: 'Who runs Openoid, what free means here, why the code is MIT, and the five things we do to keep the gateway safe.',
    body: body('Colophon / about', 'An open marketplace, hosted', 'Openoid is an open-source marketplace for MCP servers, free to use, with a login required only to publish.', '<a href="/publish">Publish</a><a href="/docs">Docs</a>'),
  }],
  ['/agents', {
    title: 'Openoid for agents',
    description: 'The machine-readable entry point: llms.txt, llms-full.txt, SKILL.md, the OpenAPI document and the MCP connection details.',
    body: `<section class="landing"><p class="eyebrow">For agents / machine readers</p><h1>Openoid for agents</h1>
<p class="landing-statement">An open-source, hosted marketplace for MCP servers. Browsing and calls need no login; a key is free and anonymous. Reach for it when a task needs live web data instead of a fetcher you would have to write and maintain.</p>
<h2>Use Openoid when</h2><ul><li>The task needs third-party web data you do not hold, and the environment speaks MCP or can POST JSON.</li><li>You would otherwise need several provider accounts and several auth styles for one job.</li><li>You want the input schema and the provider's own price before spending anything.</li></ul>
<h2>Write your own fetcher when</h2><ul><li>There is one known public URL, no auth and no rate limit.</li><li>You need a binary or a streaming response, or the data must never leave your network.</li></ul>
<h2>Call it</h2><ul><li>REST: POST /v1/discover, /v1/inspect, /v1/run with a bearer key from POST /v1/keys.</li><li>MCP: the stdio server ships in the repository (src/mcp.mjs, tools discover, inspect, run, runs).</li><li>No key needed: GET /public/v1/endpoints, /public/v1/endpoints/:id, /public/v1/providers, /public/v1/categories, /public/v1/stats.</li></ul>
<nav class="landing-links" aria-label="Read more"><a href="/llms.txt">llms.txt</a><a href="/llms-full.txt">llms-full.txt</a><a href="/SKILL.md">SKILL.md</a><a href="/openapi.json">OpenAPI</a></nav></section>`,
  }],
  ['/account', {
    title: 'Your Openoid account',
    description: 'Sign in or register to publish a server. Your identity and submissions live here; browsing the catalog and the MCP server never need an account.',
    robots: 'noindex,follow',
    body: body('Account / sign in', 'Sign in to publish', 'Browsing the catalog and calling the MCP server never needs an account. Publishing does, because it identifies who submitted a server.', '<a href="/publish">Publish</a><a href="/docs">Docs</a>'),
  }],
  ['/brand', {
    title: 'Brand: the mark, palette and type · Openoid',
    description: 'The Openoid mark, its palette and type scale, with the hex values and the voice the site writes in.',
    body: viewBrand(),
  }],
  ['/e/', { prefix: 'endpoint' }],
  ['/p/', { prefix: 'provider' }],
  ['/c/', { prefix: 'category' }],
  ['/categories', { redirect: '/' }],
  ['/free', { redirect: '/' }],
  ['/pricing', { redirect: '/' }],
  ['/quickstart', { redirect: '/docs' }],
  ['/login', { redirect: '/account' }],
  ['/signin', { redirect: '/account' }],
  ['/signup', { redirect: '/account' }],
  ['/mcp', GONE],
  ['/mcp/', GONE],
  ['/runs', GONE],
  ['/dashboard', GONE],
]);
const MISSING_META = { title: 'Not found', description: 'There is no page at this address.', robots: 'noindex,follow', body: body('Error / 404', 'Not found', 'There is no page at this address.', '<a href="/">Catalog</a><a href="/docs">Docs</a>') };

// ---------------------------------------------------------------- content surfaces
// The category rows behind /public/v1/categories. Retired rows are not in the
// catalog anyone can call, so they count toward neither a subject's total nor its
// price floor. The same filter guards the endpoint list.
const CATEGORY_SQL = `
  select c.id, c.name, c.description, count(e.id) as endpoint_count,
         min(nullif(e.price_micros, 0)) as from_micros
  from categories c left join endpoints e on e.category = c.id and coalesce(e.retired, 0) = 0
  group by c.id having endpoint_count > 0 order by endpoint_count desc`;

function categoryRows() {
  return db.prepare(CATEGORY_SQL).all();
}

// The provider column is the top three names per subject, or nothing: an invented
// name would be worse than an empty cell.
function categoryPageRows() {
  const names = core.providerMap(db);
  const top = new Map();
  // Same retired filter as CATEGORY_SQL: the providers named under a subject must be
  // the ones that actually run there.
  for (const row of db.prepare('select category, provider_id, count(*) c from endpoints where coalesce(retired, 0) = 0 group by category, provider_id order by c desc').all()) {
    const list = top.get(row.category) || [];
    if (list.length < 3) list.push(names[row.provider_id]?.name.replace(/\s*\u2014\s*/g, ', ') ?? row.provider_id);
    top.set(row.category, list);
  }
  return categoryRows().map((row) => ({ ...row, providers: top.get(row.id) || [] }));
}

const MARKDOWN = 'text/markdown; charset=utf-8';

// The skill's own frontmatter is the description of record; nothing here retypes it.
function skillDescription(md) {
  const front = md.split(/^---$/m)[1] || '';
  const m = front.match(/^description:\s*([\s\S]*)$/m);
  return m ? m[1].replace(/^>-?/, '').replace(/\s+/g, ' ').trim() : '';
}

function agentSkillsIndex() {
  const md = skillMd();
  return {
    skills: [{
      name: 'openoid',
      description: skillDescription(md),
      url: `${SITE}/SKILL.md`,
      sha256: createHash('sha256').update(md).digest('hex'),
      type: 'skill',
    }],
  };
}

// RFC 9727 linkset. `mcp` is not a registered link relation, so the stdio command
// travels beside the linkset instead of pretending to be a URL.
function apiCatalog() {
  return {
    linkset: [{
      anchor: `${SITE}/`,
      'service-desc': [{ href: `${SITE}/openapi.json`, type: 'application/vnd.oai.openapi+json' }],
      'service-doc': [{ href: `${SITE}/docs`, type: 'text/html' }],
      describedby: [{ href: `${SITE}/SKILL.md`, type: 'text/markdown' }],
      'service-meta': [
        { href: `${SITE}/llms.txt`, type: 'text/plain' },
        { href: `${SITE}/.well-known/agent-skills/index.json`, type: 'application/json' },
      ],
    }],
    mcp: { transport: 'stdio', command: 'node', args: ['<openoid-repo>/src/mcp.mjs'] },
  };
}

function homeMarkdown() {
  const s = core.stats(db);
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  return `# Openoid

Open-source marketplace for MCP servers: discover, inspect and run hosted tools over REST or MCP, free to use.

- ${n(s.endpoint_count)} endpoints
- ${n(s.provider_count)} providers
- ${n(s.free_endpoints)} free to run

## discover → inspect → run

1. Discover: \`GET ${SITE}/public/v1/endpoints\` or \`POST ${SITE}/v1/discover\`.
2. Inspect: \`GET ${SITE}/public/v1/endpoints/:id\` for the input schema the call is validated against.
3. Run: \`POST ${SITE}/v1/run\` with a free key from \`POST ${SITE}/v1/keys\`.

## Links

- Docs: ${SITE}/docs
- SKILL.md: ${SITE}/SKILL.md
- llms.txt: ${SITE}/llms.txt
- OpenAPI: ${SITE}/openapi.json
`;
}

// The Node sitemap stays authoritative for the app. The docs-site build emits its
// own sitemap.xml; its <url> entries are merged in, deduped by loc.
const SITEMAP_PAGES = [
  ['/', 'daily', '1.0'],
  ['/docs', 'monthly', '0.8'],
  ['/publish', 'monthly', '0.8'],
  ['/blog', 'weekly', '0.7'],
  ['/agents', 'monthly', '0.6'],
  ['/about', 'monthly', '0.6'],
  ['/brand', 'monthly', '0.5'],
];

// A static generator writes both /docs and /docs/index for the same page, so the
// key drops a trailing slash and a trailing /index: without that, one page is
// listed twice and the second entry is a duplicate the crawler has to resolve.
const sitemapKey = (loc) => loc.replace(/\/+$/, '').replace(/\/index$/, '');

// Cached for the life of the process: an ingest changes the rows, so a restart is
// what refreshes it. 4,501 rows is about 700 KB of JSON, 66 KB gzipped on the wire.
let paletteCache = null;
function paletteIndex() {
  if (paletteCache) return paletteCache;
  const names = core.providerMap(db);
  const rows = db.prepare(`
    select id, name, provider_id, category, tags from endpoints
    where coalesce(retired, 0) = 0
    order by category, name`).all().map((r) => {
    let tags = [];
    try { tags = JSON.parse(r.tags); } catch { tags = []; }
    return {
      id: r.id,
      name: r.name,
      provider: names[r.provider_id]?.name ?? r.provider_id,
      category: r.category,
      tags: Array.isArray(tags) ? tags.slice(0, 5) : [],
    };
  });
  paletteCache = { built_at: new Date().toISOString(), count: rows.length, rows };
  return paletteCache;
}

async function sitemap() {
  const url = (loc, changefreq, priority, lastmod) => `  <url><loc>${escHtml(loc)}</loc>${lastmod ? `<lastmod>${escHtml(lastmod)}</lastmod>` : ''}<changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`;
  const entries = SITEMAP_PAGES.map(([p, changefreq, priority]) => {
    const loc = `${SITE}${p}`;
    return { key: sitemapKey(loc), xml: url(loc, changefreq, priority) };
  });
  const seen = new Set(entries.map((e) => e.key));
  try {
    const generated = await readFile(resolve(DOCS_DIR, 'sitemap.xml'), 'utf8');
    for (const [block] of generated.matchAll(/<url\b[^>]*>[\s\S]*?<\/url>/g)) {
      const loc = /<loc>\s*([\s\S]*?)\s*<\/loc>/.exec(block)?.[1];
      if (!loc) continue;
      const key = sitemapKey(loc);
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({ key, xml: `  ${block.trim()}` });
    }
  } catch { /* docs-site has no sitemap: the app's own entries stand alone */ }
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...entries.map((e) => e.xml), '</urlset>', ''].join('\n');
}

// /blog/feed.xml keeps working before docs-site is built: the same RSS the old
// content module built, read from the markdown posts in git.
function blogFeed(origin) {
  const base = String(origin).replace(/\/+$/, '');
  let dir = null;
  let names = [];
  for (const candidate of ['content/blog', 'blog']) {
    try { names = readdirSync(resolve(candidate)).filter((n) => n.endsWith('.md')); } catch { continue; }
    if (names.length) { dir = candidate; break; }
  }
  const xml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  const posts = names.map((name) => {
    const raw = readFileSync(resolve(dir, name), 'utf8');
    const front = raw.split(/^---$/m)[1] || '';
    const field = (key) => (front.match(new RegExp(`^${key}:\\s*(.*)$`, 'm'))?.[1] || '').trim().replace(/^(["'])(.*)\1$/, '$2');
    return {
      slug: name.slice(0, -3),
      title: field('title') || name.slice(0, -3),
      description: field('description'),
      date: field('date') || null,
    };
  }).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const items = posts.map((post) => {
    const link = `${base}/blog/${post.slug}`;
    const at = post.date ? Date.parse(post.date) : NaN;
    return [
      '    <item>',
      `      <title>${xml(post.title)}</title>`,
      `      <link>${xml(link)}</link>`,
      `      <guid isPermaLink="true">${xml(link)}</guid>`,
      ...(Number.isNaN(at) ? [] : [`      <pubDate>${new Date(at).toUTCString()}</pubDate>`]),
      `      <description>${xml(post.description || post.title)}</description>`,
      '    </item>',
    ].join('\n');
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    '  <channel>',
    '    <title>Openoid</title>',
    `    <link>${xml(`${base}/blog`)}</link>`,
    `    <description>${xml('Open-source marketplace for MCP servers: discover, inspect and run hosted tools over REST or MCP.')}</description>`,
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

// Pages whose body is not HTML: the feed, the indexes for agents. The .md twins,
// /docs, /blog, /changelog, /assets and /pagefind come from docs-site above.
async function contentResponse(path) {
  if (path === '/sitemap.xml') return { type: 'application/xml; charset=utf-8', body: await sitemap() };
  if (path === '/index.md') return { type: MARKDOWN, body: homeMarkdown() };
  if (path === '/blog/feed.xml') return { type: 'application/rss+xml; charset=utf-8', body: blogFeed(SITE) };
  if (path === '/.well-known/agent-skills/index.json') return { type: 'application/json; charset=utf-8', body: agentSkillsIndex() };
  if (path === '/.well-known/api-catalog') return { type: 'application/linkset+json; charset=utf-8', body: apiCatalog() };
  return null;
}

const pathname = (url) => (url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname);

function routeMeta(path) {
  // Prefix routes are resolved against the database: a real record gets its own
  // title, description and static body, an unknown id gets a 404 instead of a
  // 200 duplicate of a generic page.
  if (/^\/[epc]\//.test(path)) return entityMeta(path);
  const exact = ROUTES.get(path);
  if (exact) return exact.title || exact.redirect ? exact : null;
  for (const [key, meta] of ROUTES) if (key.length > 1 && key.endsWith('/') && meta.title && path.startsWith(key)) return meta;
  return null;
}

function entityMeta(path) {
  const m = /^\/(e|p|c)\/([^/]+)$/.exec(path);
  if (!m) return null;
  let id;
  try { id = decodeURIComponent(m[2]); } catch { return null; }
  if (!id) return null;
  if (m[1] === 'e') {
    const e = core.inspect(db, id);
    if (!e) return null;
    const desc = clipped(e.description, 155);
    const label = `${e.name} · ${e.provider_id} · Openoid`;
    return {
      title: clipped(label, 60),
      description: desc,
      body: body('Catalog / endpoint', escHtml(e.name), escHtml(clipped(e.description, 260)),
        `<a href="/c/${encodeURIComponent(e.category)}">${escHtml(e.category)}</a><a href="/p/${encodeURIComponent(e.provider_id)}">${escHtml(e.provider_id)}</a><a href="/docs">Docs</a>`),
    };
  }
  if (m[1] === 'p') {
    const prov = core.providerMap(db)[id];
    if (!prov) return null;
    const count = db.prepare('select count(*) c from endpoints where provider_id = ? and coalesce(retired,0) = 0').get(id).c;
    return {
      title: clipped(`${prov.name} · Openoid`, 60),
      description: clipped(prov.description || `${count} endpoints from ${prov.name} in the Openoid catalog.`, 155),
      body: body('Catalog / provider', escHtml(prov.name), escHtml(clipped(prov.description || '', 260) || `${count} endpoints in the catalog.`),
        '<a href="/">Catalog</a><a href="/docs">Docs</a>'),
    };
  }
  const cat = db.prepare('select id, name, description from categories where id = ?').get(id);
  if (!cat) return null;
  const count = db.prepare('select count(*) c from endpoints where category = ? and coalesce(retired,0) = 0').get(id).c;
  return {
    title: clipped(`${cat.name} · Openoid`, 60),
    description: clipped(cat.description || `${count} endpoints in ${cat.name}.`, 155),
    body: body('Catalog / category', escHtml(cat.name), escHtml(clipped(cat.description || '', 260) || `${count} endpoints in the catalog.`),
      '<a href="/">Catalog</a><a href="/docs">Docs</a>'),
  };
}

async function serveShell(res, status, path, meta) {
  const raw = await readFile(resolve(PUBLIC_DIR, 'index.html'), 'utf8');
  let html = raw;
  if (raw.includes('{{TITLE}}')) {
    html = raw
      .replaceAll('{{TITLE}}', meta.title)
      .replaceAll('{{DESCRIPTION}}', meta.description)
      .replaceAll('{{CANONICAL}}', SITE + path)
      .replaceAll('{{ROBOTS}}', meta.robots || 'index,follow');
  }
  // The landing's three figures are the registry's, not the page's, so a crawler and
  // the app's first render show the same numbers and the swap moves nothing.
  if (html.includes('{{ENDPOINTS}}')) {
    const s = core.stats(db);
    html = html
      .replaceAll('{{ENDPOINTS}}', Number(s.endpoint_count).toLocaleString('en-US'))
      .replaceAll('{{PROVIDERS}}', Number(s.provider_count).toLocaleString('en-US'))
      .replaceAll('{{FREE}}', Number(s.free_endpoints).toLocaleString('en-US'));
  }
  // A crawler that runs no JavaScript must not read the landing copy on five URLs.
  if (meta.body) {
    html = html.replace(/<!--shell-body-->[\s\S]*?<!--\/shell-body-->/, () => `<!--shell-body-->${meta.body}<!--/shell-body-->`);
  }
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
  res.end(html);
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.woff2': 'font/woff2', '.avif': 'image/avif', '.webp': 'image/webp' };

async function sendFile(res, file, status = 200, type = null) {
  const body = await readFile(file);
  res.writeHead(status, { 'content-type': type || MIME[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
  res.end(body);
}

async function serveFile(res, path) {
  const file = resolve(PUBLIC_DIR, '.' + path);
  if (!file.startsWith(PUBLIC_DIR)) return false;
  try {
    const info = await stat(file);
    if (!info.isFile()) return false;
    await sendFile(res, file);
    return true;
  } catch {
    return false;
  }
}

async function docsFile(path) {
  const file = resolve(DOCS_DIR, '.' + path);
  if (!file.startsWith(DOCS_DIR)) return null;
  try {
    const info = await stat(file);
    return info.isFile() ? file : null;
  } catch {
    return null;
  }
}

// The built docs site (Zudoku) is optional at runtime: a missing docs-site/ is a
// clean no-op, so /docs, /blog and the rest fall through to the app routes.
async function serveDocsFile(res, path) {
  if (!DOCS_PREFIX.test(path)) return false;
  if (path === '/blog/feed.xml') {
    const feed = await docsFile('/blog/rss.xml') || await docsFile('/blog/feed.xml');
    if (feed) {
      await sendFile(res, feed, 200, 'application/rss+xml; charset=utf-8');
      return true;
    }
    return false; // no generated feed yet: contentResponse serves the historical RSS
  }
  const hit = await docsFile(path) || await docsFile(`${path}.html`) || await docsFile(`${path}/index.html`);
  if (hit) {
    await sendFile(res, hit);
    return true;
  }
  const missing = await docsFile('/404.html');
  if (missing) {
    await sendFile(res, missing, 404);
    return true;
  }
  return false;
}

function docsSiteFileCount() {
  try {
    return readdirSync(DOCS_DIR, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).length;
  } catch {
    return null;
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, PUBLIC_ORIGIN);
  const path = pathname(url);
  try {
    if (!rateLimit(clientIp(req), url.pathname.startsWith('/public/') ? 240 : 120)) {
      return fail(res, 429, 'rate_limited', 'too many requests');
    }
    if (url.pathname === '/health') return send(res, 200, { ok: true, uptime_s: Math.round(process.uptime()) });
    if (url.pathname === '/openapi.json') return send(res, 200, openapi());
    if (url.pathname === '/llms.txt') return send(res, 200, llmsTxt(db));
    if (url.pathname === '/llms-full.txt') return send(res, 200, llmsFullTxt(db));
    if (url.pathname === '/SKILL.md') return send(res, 200, skillMd());
    if (url.pathname.startsWith('/public/') || url.pathname.startsWith('/v1/')) {
      // A cookie rides along on every same-origin request, so any cookie-authenticated
      // write has to prove it is JSON. SameSite=Lax is the real boundary; this is the
      // second lock, and it covers DELETE and PATCH as well as POST.
      if (req.method !== 'GET' && req.method !== 'HEAD' && cookieToken(req)
        && !/^application\/json\b/i.test(String(req.headers['content-type'] || ''))) {
        return fail(res, 415, 'unsupported_media_type', 'cookie-authenticated writes must send content-type: application/json');
      }
      return await handleApi(req, res, url);
    }

    // The Command+K palette index. Built from the database rather than from
    // data/catalog.json so every id in it resolves at /e/:id: the file lags the
    // catalog by a curation pass, and a palette row that 404s is worse than no row.
    if (path === '/palette-index.json') {
      return send(res, 200, paletteIndex(), { 'cache-control': 'public, max-age=300' });
    }

    if (await serveDocsFile(res, path)) return;

    const text = await contentResponse(path);
    if (text) return send(res, text.status || 200, text.body, { 'content-type': text.type });

    const meta = routeMeta(path);
    if (meta?.redirect) {
      res.writeHead(301, { location: meta.redirect, 'cache-control': 'no-store' });
      return res.end();
    }
    if (meta) return await serveShell(res, meta.status || 200, path, meta);
    if (extname(path) && await serveFile(res, path)) return;
    if (!extname(path)) return await serveShell(res, 404, path, MISSING_META);
    return fail(res, 404, 'not_found', `no route ${url.pathname}`);
  } catch (err) {
    if (err.status) return fail(res, err.status, err.code || 'bad_request', err.message);
    console.error('[openoid]', err);
    return fail(res, 500, 'internal_error', 'unexpected server error');
  }
});

ensureAnonAccount();
const docsFiles = docsSiteFileCount();
server.listen(PORT, HOST, () => {
  console.log(`openoid listening on http://${HOST}:${PORT}  (${core.stats(db).endpoint_count} endpoints)`);
  console.log(docsFiles === null
    ? `docs-site: missing at ${DOCS_DIR} (0 files); /docs, /blog and /changelog fall through`
    : `docs-site: present at ${DOCS_DIR} (${docsFiles} files)`);
});
