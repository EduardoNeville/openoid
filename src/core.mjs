import { randomUUID, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { tx, nowIso, hashKey, createAccount } from './db.mjs';
import { PROVIDERS, ENDPOINTS, CATEGORIES } from './catalog.mjs';
import { HANDLERS, ToolError } from './tools.mjs';
// Credential-free endpoints ship their own handlers; a catalog row is native for
// both families, so the resolver has to know about both.
import { ALL_FREE_HANDLERS as FREE_HANDLERS } from './free-registry.mjs';

// ------------------------------------------------------------------ seeding
export function seed(db) {
  const insP = db.prepare('insert or replace into providers (id, name, description, url, docs_url) values (?,?,?,?,?)');
  const insC = db.prepare('insert or replace into categories (id, name, description) values (?,?,?)');
  const insE = db.prepare(
    'insert into endpoints (id, provider_id, name, description, price_micros, category, tags, input_schema, handler, kind, source) values (?,?,?,?,?,?,?,?,?,?,?) on conflict(id) do update set name=excluded.name, description=excluded.description, price_micros=excluded.price_micros, category=excluded.category, tags=excluded.tags, input_schema=excluded.input_schema, kind=excluded.kind'
  );
  tx(db, () => {
    for (const p of PROVIDERS) insP.run(p.id, p.name, p.description, p.url || null, p.docs_url || null);
    for (const c of CATEGORIES) insC.run(c.id, c.name, c.description || null);
    for (const e of ENDPOINTS) {
      insE.run(e.id, e.provider, e.name, e.description, e.price_micros, e.category, JSON.stringify(e.tags), JSON.stringify(e.input), e.handler, 'native', 'native');
    }
    // A free-cluster module may introduce a category the static list never had;
    // every endpoint's category must exist, or the catalog UI cannot filter it.
    db.prepare("insert or ignore into categories (id, name, description) select distinct category, replace(category, '-', ' '), null from endpoints where category is not null and category <> ''").run();
  });
  return { providers: PROVIDERS.length, endpoints: ENDPOINTS.length };
}

// Provider copy arrives with typographic dashes. Print commas instead.
const clean = (s) => (typeof s === 'string' ? s.replace(/\s*\u2014\s*/g, ', ') : s);

const rowToEndpoint = (row) => ({
  id: row.id,
  provider_id: row.provider_id,
  name: clean(row.name),
  description: clean(row.description),
  price_micros: row.price_micros,
  price_usd: row.price_micros / 1e6,
  category: row.category,
  tags: JSON.parse(row.tags),
  input_schema: JSON.parse(row.input_schema),
  handler: row.handler,
  kind: row.kind || 'native',
  source: row.source || null,
  price_type: row.price_type || 'fixed',
  request: row.spec ? (({ method, path }) => ({ method, path }))(JSON.parse(row.spec)) : null,
  // A $0 amount is only "free" when the price is a fixed zero: quote, metered
  // and starting_at rows carry $0 because the amount is unknown or per unit.
  free: row.price_micros === 0 && (row.price_type || 'fixed') === 'fixed',
  // Retired rows stay in the database so run history resolves, but they are no
  // longer part of the catalog: not listed, not counted, not runnable.
  retired: row.retired === 1,
});

// ------------------------------------------------------------------ validator
// Deliberately small: the subset of JSON Schema this catalog actually declares.
function checkType(type, value) {
  switch (type) {
    case 'string': return typeof value === 'string';
    case 'integer': return Number.isInteger(value);
    case 'number': return typeof value === 'number' && Number.isFinite(value);
    case 'boolean': return typeof value === 'boolean';
    case 'array': return Array.isArray(value);
    case 'object': return value !== null && typeof value === 'object' && !Array.isArray(value);
    default: return true;
  }
}

export function validateInput(schema, raw) {
  const issues = [];
  const value = raw === undefined || raw === null ? {} : raw;
  if (!checkType('object', value)) return { ok: false, issues: [{ path: '', message: 'input must be an object' }] };

  for (const key of schema.required || []) {
    if (value[key] === undefined) issues.push({ path: key, message: 'is required' });
  }

  const props = schema.properties || {};
  if (schema.additionalProperties === false) {
    for (const key of Object.keys(value)) {
      if (!(key in props)) issues.push({ path: key, message: 'is not a declared field' });
    }
  }

  const out = {};
  for (const [key, spec] of Object.entries(props)) {
    let v = value[key];
    if (v === undefined) {
      if (spec.default !== undefined) v = spec.default;
      continue;
    }
    if (spec.type && !checkType(spec.type, v)) {
      issues.push({ path: key, message: `must be ${spec.type}` });
      continue;
    }
    if (spec.enum && !spec.enum.includes(v)) issues.push({ path: key, message: `must be one of ${spec.enum.join(', ')}` });
    if (spec.pattern && typeof v === 'string' && !new RegExp(spec.pattern).test(v)) issues.push({ path: key, message: 'has an invalid format' });
    if (typeof v === 'number') {
      if (spec.minimum !== undefined && v < spec.minimum) issues.push({ path: key, message: `must be >= ${spec.minimum}` });
      if (spec.maximum !== undefined && v > spec.maximum) issues.push({ path: key, message: `must be <= ${spec.maximum}` });
    }
    if (spec.format === 'uri' && typeof v === 'string') {
      try {
        const u = new URL(v);
        if (!/^https?:$/.test(u.protocol)) issues.push({ path: key, message: 'must be an http(s) URL' });
      } catch {
        issues.push({ path: key, message: 'must be an absolute URL' });
      }
    }
    if (typeof v === 'string' && spec.format && spec.format !== 'uri') {
      const bad = {
        email: () => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v),
        uuid: () => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v),
        date: () => Number.isNaN(Date.parse(v)) || !/^\d{4}-\d{2}-\d{2}$/.test(v),
        'date-time': () => Number.isNaN(Date.parse(v)),
      }[spec.format];
      if (bad && bad()) issues.push({ path: key, message: `must be a valid ${spec.format}` });
    }
    out[key] = v;
  }

  return issues.length ? { ok: false, issues } : { ok: true, value: out, issues: [] };
}

// ------------------------------------------------------------------ catalog
export function listEndpoints(db) {
  const rows = db.prepare('select * from endpoints where coalesce(retired, 0) = 0 order by provider_id, price_micros desc').all();
  return rows.map(rowToEndpoint);
}

export function providerMap(db) {
  return Object.fromEntries(db.prepare('select * from providers').all().map((p) => [p.id, p]));
}

// Connector and credential facts derived from a provider row. Shared by the
// /public/v1/providers route and the run facet so they cannot disagree.
export function providerFacts(p) {
  let auth = null;
  try { auth = p.auth ? JSON.parse(p.auth) : null; } catch { auth = null; }
  const connector = !!(p.base_url && auth);
  const credentialRequired = !!(auth && auth.in !== 'none' && auth.env);
  const configured = connector && (!credentialRequired || !!process.env[auth.env]);
  return { connector, credential_required: credentialRequired, configured };
}

export const RUN_VALUES = ['configured', 'key', 'no-connector'];
const PRICE_BANDS = [0, 1000, 10000, 100000];

// A configured provider stays configured; otherwise needing a key and having no
// connector are the other two states. Exported so a test can compute the same states
// straight from the database instead of trusting the API's own answer.
export const runState = (facts) => (facts.configured ? 'configured' : facts.credential_required ? 'key' : 'no-connector');

export function discover(db, {
  query = '', category = null, provider = null, tag = null,
  run = null, maxPrice = null, facets = false, limit = 20, offset = 0,
} = {}) {
  const all = listEndpoints(db);
  const facts = new Map(Object.entries(providerMap(db)).map(([id, p]) => [id, providerFacts(p)]));
  const stateOf = (e) => runState(facts.get(e.provider_id) || {});
  const q = String(query).trim().toLowerCase();
  const STOP = new Set(['the', 'and', 'for', 'with', 'all', 'any', 'how', 'can', 'you']);
  const tokens = q.split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !STOP.has(t));
  const norm = (s) => s.replace(/[^a-z0-9]+/g, ' ');

  const candidates = all.map((e) => {
    if (!q) return { ...e, score: 0, matched: [] };

    const name = norm(e.name.toLowerCase());
    const desc = norm(e.description.toLowerCase());
    const id = norm(e.id.toLowerCase());
    const tags = norm(e.tags.join(' ').toLowerCase());
    let score = 0;
    const matched = [];
    if (name.includes(q)) score += 6;
    if (desc.includes(q)) score += 3;
    if (id.includes(q)) score += 2;
    for (const t of tokens) {
      // word-bounded so "no" does not match "nothing"
      const w = new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
      let hit = false;
      if (w.test(name)) { score += 3; hit = true; }
      if (w.test(tags)) { score += 2; hit = true; }
      if (w.test(e.category)) { score += 2; hit = true; }
      if (w.test(desc)) { score += 1; hit = true; }
      if (hit) matched.push(t);
    }
    return score > 0 ? { ...e, score, matched } : null;
  }).filter(Boolean);

  const matches = (e, skip) =>
    (!category || skip === 'category' || e.category === category) &&
    (!provider || skip === 'provider' || e.provider_id === provider) &&
    (!tag || skip === 'tag' || e.tags.includes(tag)) &&
    (!run || skip === 'run' || stateOf(e) === run) &&
    (maxPrice === null || skip === 'max_price' || e.price_micros <= maxPrice);

  const scored = candidates.filter((e) => matches(e, null));

  let facetBlock;
  if (facets) {
    const rowsFor = (facet) => candidates.filter((e) => matches(e, facet));
    const ranked = (rows, valuesOf) => {
      const counts = new Map();
      for (const e of rows) for (const v of valuesOf(e)) counts.set(v, (counts.get(v) || 0) + 1);
      return [...counts]
        .sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))
        .slice(0, 20)
        .map(([value, count]) => ({ value, count }));
    };
    const runRows = rowsFor('run');
    const priceRows = rowsFor('max_price');
    facetBlock = {
      run: RUN_VALUES.map((value) => ({ value, count: runRows.filter((e) => stateOf(e) === value).length })),
      max_price: PRICE_BANDS.map((value) => ({ value, count: priceRows.filter((e) => e.price_micros <= value).length })),
      provider: ranked(rowsFor('provider'), (e) => [e.provider_id]),
      tag: ranked(rowsFor('tag'), (e) => e.tags),
      category: ranked(rowsFor('category'), (e) => [e.category]),
    };
  }

  scored.sort((a, b) => b.score - a.score || a.price_micros - b.price_micros || a.id.localeCompare(b.id));
  const start = Math.max(0, Number(offset) || 0);
  const size = Math.max(1, Math.min(200, Number(limit) || 20));
  return {
    items: scored.slice(start, start + size),
    total: scored.length,
    offset: start,
    limit: size,
    ...(facetBlock ? { facets: facetBlock } : {}),
  };
}

export function inspect(db, endpointId) {
  const row = db.prepare('select * from endpoints where id = ?').get(String(endpointId));
  if (!row) return null;
  const e = rowToEndpoint(row);
  const provider = db.prepare('select * from providers where id = ?').get(e.provider_id);
  return { ...e, provider: { id: provider.id, name: clean(provider.name), description: clean(provider.description) } };
}

// ------------------------------------------------------------------ accounts
export function accountForKey(db, presented) {
  if (!presented || typeof presented !== 'string' || presented.length > 200) return null;
  const hash = hashKey(presented);
  const row = db.prepare('select * from accounts where key_hash = ?').get(hash);
  if (!row) return null;
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(row.key_hash, 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return { id: row.id, email: row.email, key_prefix: row.key_prefix };
}

// Anonymous runs: $0 native endpoints are callable without any signup, so a
// stranger can try the router before minting a key. Their runs are booked to a
// keyless system account that no presented key can ever match.
export const ANON_ID = 'acct_anon';
export function ensureAnonAccount(db) {
  if (db.prepare('select id from accounts where id = ?').get(ANON_ID)) return;
  db.prepare('insert into accounts (id, email, key_hash, key_prefix, balance_micros, created_at) values (?,?,?,?,?,?)')
    .run(ANON_ID, null, hashKey(`anon-${randomUUID()}`), 'anon', 0, nowIso());
}

// ------------------------------------------------------------------ publishers
// A key stays anonymous. Publishing needs an identifiable account: scrypt with
// the cost parameters written into the stored string, so old hashes keep
// verifying if the parameters move.
const SCRYPT = { N: 16384, r: 8, p: 1 };
const PASSWORD_MIN = 10;
const PASSWORD_MAX = 200;
const SESSION_MS = 30 * 86_400_000;

export const validPassword = (pw) => typeof pw === 'string' && pw.length >= PASSWORD_MIN && pw.length <= PASSWORD_MAX;

export function normalizeEmail(raw) {
  if (typeof raw !== 'string') return null;
  const email = raw.trim().toLowerCase();
  if (!email || email.length > 200) return null;
  const at = email.indexOf('@');
  return at > 0 && at === email.lastIndexOf('@') && at < email.length - 1 ? email : null;
}

export function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 32, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export function verifyPassword(password, stored) {
  if (typeof password !== 'string' || typeof stored !== 'string') return false;
  const [kind, N, r, p, salt, hash] = stored.split('$');
  if (kind !== 'scrypt' || !salt || !hash) return false;
  try {
    const want = Buffer.from(hash, 'base64');
    const got = scryptSync(password, Buffer.from(salt, 'base64'), want.length, { N: Number(N), r: Number(r), p: Number(p) });
    return got.length === want.length && timingSafeEqual(got, want);
  } catch {
    // A hand-edited or truncated hash must read as a wrong password, not a 500.
    return false;
  }
}

export function accountByEmail(db, email) {
  return db.prepare('select * from accounts where email = ?').get(email) || null;
}

export function createPublisherAccount(db, { email, password }) {
  const { id, key } = createAccount(db, { email, passwordHash: hashPassword(password) });
  return { id, key };
}

export function setPublisherName(db, accountId, name) {
  db.prepare('update accounts set publisher_name = ? where id = ?').run(name, accountId);
  return { account_id: accountId, publisher_name: name };
}

// The token exists in the client cookie only: the row keeps its sha256.
export function createSession(db, accountId) {
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  const iso = new Date(now).toISOString();
  db.prepare('insert into sessions (id, account_id, token_hash, created_at, expires_at, last_seen_at) values (?,?,?,?,?,?)')
    .run(`ses_${randomUUID().slice(0, 12)}`, accountId, hashKey(token), iso, new Date(now + SESSION_MS).toISOString(), iso);
  return token;
}

export function lookupSession(db, token) {
  if (!token || typeof token !== 'string' || token.length > 200) return null;
  const row = db.prepare('select id, account_id, expires_at from sessions where token_hash = ?').get(hashKey(token));
  if (!row) return null;
  if (Date.parse(row.expires_at) <= Date.now()) {
    db.prepare('delete from sessions where id = ?').run(row.id);
    return null;
  }
  return row;
}

export function touchSession(db, sessionId) {
  db.prepare('update sessions set last_seen_at = ? where id = ?').run(nowIso(), sessionId);
}

export function revokeSession(db, token) {
  if (!token || typeof token !== 'string') return false;
  return db.prepare('delete from sessions where token_hash = ?').run(hashKey(token)).changes > 0;
}

// ------------------------------------------------------------------ submissions
export function createSubmission(db, accountId, fields) {
  const repo = String(fields.repo_url || '').replace(/\/+$/, '');
  const pending = db.prepare("select id from submissions where account_id = ? and repo_url = ? and status = 'pending'")
    .get(accountId, repo);
  if (pending) throw new RunError(409, 'already_pending', 'this repo already has a pending submission for this account');
  if (db.prepare("select count(*) c from submissions where account_id = ? and status = 'pending'").get(accountId).c >= 20) {
    throw new RunError(429, 'too_many_pending', 'twenty pending submissions is the cap; wait for a review');
  }
  const id = `sub_${randomUUID().slice(0, 12)}`;
  db.prepare(`insert into submissions (id, account_id, name, repo_url, homepage_url, transport, tools_json, needs_provider_key, license, notes, status, created_at)
    values (?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, accountId, fields.name, repo, fields.homepage_url || null, fields.transport,
    JSON.stringify(fields.tools), fields.needs_provider_key ? 1 : 0, fields.license, fields.notes || null,
    'pending', nowIso(),
  );
  return { submission_id: id, status: 'pending' };
}

export function submissionsFor(db, accountId, limit = 100) {
  return db.prepare('select id, name, status, created_at from submissions where account_id = ? order by created_at desc, rowid desc limit ?')
    .all(accountId, Math.min(200, limit));
}

export function runsFor(db, accountId, limit = 25) {
  return db.prepare('select id, endpoint_id, status, cost_micros, created_at, elapsed_ms, error from runs where account_id = ? order by created_at desc limit ?')
    .all(accountId, Math.min(200, limit))
    .map((r) => ({ ...r, cost_usd: r.cost_micros / 1e6, output: undefined }));
}

export function recentRuns(db, limit = 20) {
  return db.prepare('select id, endpoint_id, status, cost_micros, created_at, elapsed_ms from runs order by created_at desc limit ?')
    .all(Math.min(100, limit))
    .map((r) => ({ ...r, cost_usd: r.cost_micros / 1e6 }));
}

export function stats(db) {
  const endpoints = db.prepare('select count(*) c from endpoints where coalesce(retired,0) = 0').get().c;
  const providers = db.prepare('select count(distinct provider_id) c from endpoints where coalesce(retired,0) = 0').get().c;
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const r = db.prepare("select count(*) c, coalesce(sum(cost_micros),0) v from runs where created_at > ? and status = 'ok'").get(dayAgo);
  const total = db.prepare("select count(*) c from runs where status = 'ok'").get().c;
  return {
    endpoint_count: endpoints,
    provider_count: providers,
    category_count: db.prepare('select count(*) c from categories').get().c,
    // Same rule as rowToEndpoint's `free`, over the live catalog: a $0 row is
    // free only when it is a fixed zero, not a quote, metered or starting_at.
    free_endpoints: db.prepare("select count(*) c from endpoints where coalesce(retired, 0) = 0 and price_micros = 0 and coalesce(price_type, 'fixed') = 'fixed'").get().c,
    runs_24h: r.c,
    volume_24h_micros: r.v,
    runs_total: total,
    retired_endpoints: db.prepare('select count(*) c from endpoints where coalesce(retired,0) = 1').get().c,
    catalog_complete: (db.prepare("select v from meta where k = 'catalog_complete'").get()?.v) !== 'false',
  };
}

// ------------------------------------------------------------------ metering
export class RunError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function quote(db, endpointId) {
  const e = inspect(db, endpointId);
  if (!e) throw new RunError(404, 'endpoint_not_found', `no endpoint ${endpointId}`);
  // A retired row is a tombstone: the provider dropped the route, or it never
  // answered without a key we do not hold. Running it would spend a caller's
  // quota on a call the catalog already knows fails.
  if (e.retired) throw new RunError(404, 'endpoint_not_found', `endpoint ${endpointId} is retired`);
  return e;
}

export async function run(db, { accountId, endpointId, input, idemKey = null }) {
  const endpoint = quote(db, endpointId);
  const validation = validateInput(endpoint.input_schema, input);
  if (!validation.ok) throw new RunError(400, 'invalid_input', 'input does not match the endpoint schema', { issues: validation.issues });

  if (idemKey) {
    const prior = db.prepare('select * from runs where account_id = ? and idem_key = ?').get(accountId, idemKey);
    if (prior) return replay(prior);
  }

  const runId = `run_${randomUUID().slice(0, 16)}`;
  const startedAt = Date.now();

  // Free for the caller. The catalog price is what the provider charges
  // upstream; this instance never debits it.
  tx(db, () => {
    const acct = db.prepare('select id from accounts where id = ?').get(accountId);
    if (!acct) throw new RunError(401, 'unauthorized', 'unknown account');
    db.prepare('insert into runs (id, account_id, endpoint_id, status, cost_micros, input, idem_key, created_at) values (?,?,?,?,?,?,?,?)')
      .run(runId, accountId, endpoint.id, 'running', 0, JSON.stringify(validation.value), idemKey, nowIso());
  });

  try {
    const output = endpoint.kind === 'http'
      ? await runHttp(db, endpoint, validation.value, accountId)
      : await (HANDLERS[endpoint.handler] || FREE_HANDLERS[endpoint.handler])(validation.value);
    if (output === undefined) throw new ToolError('handler_missing', 'endpoint has no implementation');
    const elapsed = Date.now() - startedAt;
    tx(db, () => {
      db.prepare("update runs set status = 'ok', output = ?, finished_at = ?, elapsed_ms = ? where id = ?")
        .run(JSON.stringify(output), nowIso(), elapsed, runId);
    });
    return { run_id: runId, status: 'ok', endpoint: endpoint.id, cost_micros: 0, cost_usd: 0, elapsed_ms: elapsed, output };
  } catch (err) {
    const elapsed = Date.now() - startedAt;
    const code = err instanceof ToolError ? err.code : 'internal_error';
    const message = err.message || 'run failed';
    tx(db, () => {
      db.prepare("update runs set status = 'error', error = ?, finished_at = ?, elapsed_ms = ? where id = ?")
        .run(`${code}: ${message}`, nowIso(), elapsed, runId);
    });
    throw new RunError(err instanceof ToolError ? 422 : 500, code, message, err.details);
  }
}

export function replay(row) {
  return {
    run_id: row.id,
    status: row.status,
    endpoint: row.endpoint_id,
    cost_micros: row.cost_micros,
    cost_usd: row.cost_micros / 1e6,
    elapsed_ms: row.elapsed_ms,
    idempotent_replay: true,
    output: row.output ? JSON.parse(row.output) : null,
    error: row.error || undefined,
  };
}

// HTTP-connector endpoints delegate to src/executor.mjs. The import is lazy so a
// database full of connector rows still boots when the module is absent.
async function runHttp(db, endpoint, input, accountId) {
  const { executeHttp } = await import('./executor.mjs');
  const { open, isConfigured } = await import('./crypto.mjs');
  const provider = db.prepare('select * from providers where id = ?').get(endpoint.provider_id);
  let credential = null;
  if (provider && provider.auth) {
    const auth = JSON.parse(provider.auth);
    if (auth.in !== 'none' && isConfigured()) {
      const row = db.prepare('select sealed from provider_keys where account_id = ? and provider_id = ?')
        .get(accountId, provider.id);
      if (row) credential = open(row.sealed);
    }
  }
  const out = await executeHttp({
    spec: JSON.parse(db.prepare('select spec from endpoints where id = ?').get(endpoint.id).spec || '{}'),
    provider: { ...provider, auth: provider.auth ? JSON.parse(provider.auth) : null },
    input,
    credential,
  });
  // Upstream payloads can be tens of MB. Bound what we store and say we did,
  // rather than persisting a megabyte of broken JSON per run.
  const MAX_STORE = 64_000;
  if (typeof out.body === 'string' && out.body.length > MAX_STORE) {
    return { ...out, body: out.body.slice(0, MAX_STORE), truncated: true, bytes: out.body.length };
  }
  return out;
}

export function getRun(db, accountId, runId) {
  const row = db.prepare('select * from runs where id = ?').get(String(runId));
  if (!row) return { row: null, mine: false };
  return { row, mine: row.account_id === accountId };
}
