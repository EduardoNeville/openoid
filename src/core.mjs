import { randomUUID } from 'node:crypto';
import { timingSafeEqual } from 'node:crypto';
import { tx, nowIso, hashKey } from './db.mjs';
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

const rowToEndpoint = (row) => ({
  id: row.id,
  provider_id: row.provider_id,
  name: row.name,
  description: row.description,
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

export function discover(db, { query = '', category = null, provider = null, tag = null, limit = 20, offset = 0 } = {}) {
  const all = listEndpoints(db);
  const q = String(query).trim().toLowerCase();
  const STOP = new Set(['the', 'and', 'for', 'with', 'all', 'any', 'how', 'can', 'you']);
  const tokens = q.split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !STOP.has(t));
  const norm = (s) => s.replace(/[^a-z0-9]+/g, ' ');

  const scored = all.map((e) => {
    if (category && e.category !== category) return null;
    if (provider && e.provider_id !== provider) return null;
    if (tag && !e.tags.includes(tag)) return null;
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

  scored.sort((a, b) => b.score - a.score || a.price_micros - b.price_micros || a.id.localeCompare(b.id));
  const start = Math.max(0, Number(offset) || 0);
  const size = Math.max(1, Math.min(200, Number(limit) || 20));
  return { items: scored.slice(start, start + size), total: scored.length, offset: start, limit: size };
}

export function inspect(db, endpointId) {
  const row = db.prepare('select * from endpoints where id = ?').get(String(endpointId));
  if (!row) return null;
  const e = rowToEndpoint(row);
  const provider = db.prepare('select * from providers where id = ?').get(e.provider_id);
  return { ...e, provider: { id: provider.id, name: provider.name, description: provider.description } };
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

export function wallet(db, accountId) {
  const acct = db.prepare('select id, email, key_prefix, balance_micros, created_at from accounts where id = ?').get(accountId);
  if (!acct) return null;
  const held = db.prepare("select coalesce(sum(cost_micros),0) as h from runs where account_id = ? and status = 'running'").get(accountId).h;
  const spent = db.prepare('select coalesce(sum(-delta_micros),0) as s from ledger where account_id = ? and delta_micros < 0').get(accountId).s;
  return {
    account_id: acct.id,
    key_prefix: acct.key_prefix,
    balance_micros: acct.balance_micros,
    balance_usd: acct.balance_micros / 1e6,
    held_micros: held,
    held_usd: held / 1e6,
    spent_micros: spent,
    spent_usd: spent / 1e6,
    available_micros: acct.balance_micros - held,
  };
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
  const providers = db.prepare('select count(*) c from providers').get().c;
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const r = db.prepare("select count(*) c, coalesce(sum(cost_micros),0) v from runs where created_at > ? and status = 'ok'").get(dayAgo);
  const total = db.prepare("select count(*) c from runs where status = 'ok'").get().c;
  return {
    endpoint_count: endpoints,
    provider_count: providers,
    category_count: db.prepare('select count(*) c from categories').get().c,
    free_endpoints: db.prepare('select count(*) c from endpoints where price_micros = 0').get().c,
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

  // Charge first, refund on failure: a run can never be served unmetered.
  tx(db, () => {
    const acct = db.prepare('select balance_micros from accounts where id = ?').get(accountId);
    if (!acct) throw new RunError(401, 'unauthorized', 'unknown account');
    if (endpoint.price_micros > 0 && acct.balance_micros < endpoint.price_micros) {
      throw new RunError(402, 'insufficient_balance', 'balance is below the price of this endpoint', {
        required_micros: endpoint.price_micros,
        balance_micros: acct.balance_micros,
      });
    }
    db.prepare('insert into runs (id, account_id, endpoint_id, status, cost_micros, input, idem_key, created_at) values (?,?,?,?,?,?,?,?)')
      .run(runId, accountId, endpoint.id, 'running', endpoint.price_micros, JSON.stringify(validation.value), idemKey, nowIso());
    if (endpoint.price_micros > 0) {
      db.prepare('update accounts set balance_micros = balance_micros - ? where id = ?').run(endpoint.price_micros, accountId);
      db.prepare('insert into ledger (account_id, delta_micros, reason, run_id, created_at) values (?,?,?,?,?)')
        .run(accountId, -endpoint.price_micros, 'run', runId, nowIso());
    }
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
    return { run_id: runId, status: 'ok', endpoint: endpoint.id, cost_micros: endpoint.price_micros, cost_usd: endpoint.price_usd, elapsed_ms: elapsed, output };
  } catch (err) {
    const elapsed = Date.now() - startedAt;
    const code = err instanceof ToolError ? err.code : 'internal_error';
    const message = err.message || 'run failed';
    tx(db, () => {
      db.prepare("update runs set status = 'error', error = ?, finished_at = ?, elapsed_ms = ? where id = ?")
        .run(`${code}: ${message}`, nowIso(), elapsed, runId);
      if (endpoint.price_micros > 0) {
        db.prepare('update accounts set balance_micros = balance_micros + ? where id = ?').run(endpoint.price_micros, accountId);
        db.prepare('insert into ledger (account_id, delta_micros, reason, run_id, created_at) values (?,?,?,?,?)')
          .run(accountId, endpoint.price_micros, 'refund', runId, nowIso());
      }
    });
    throw new RunError(err instanceof ToolError ? 422 : 500, code, message, err.details);
  }
}

function replay(row) {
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
