// Token-gated /internal/* API for the gateway: catalog snapshot, key/account
// lookups, BYOK key retrieval, and run audit bookkeeping. Not documented or
// exposed to browsers; every route requires OPENOID_INTERNAL_TOKEN.
import { createHash, timingSafeEqual, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { nowIso } from './db.mjs';
import * as core from './core.mjs';
import { isConfigured, open as decrypt } from './crypto.mjs';

const CATALOG_CACHE_MS = 2000;
const FINISH_BODY_LIMIT = 8 * 1024 * 1024;
let catalogCache = null;

const parseJson = (raw, fallback) => {
  if (raw === null || raw === undefined || raw === '') return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
};

const KEYWORDS_FILE = new URL('../data/catalog.keywords.json', import.meta.url);
const STOPWORDS = new Set([
  'a', 'an', 'and', 'any', 'api', 'are', 'as', 'at', 'be', 'by', 'create', 'data', 'find',
  'for', 'from', 'get', 'in', 'into', 'is', 'it', 'list', 'look', 'new', 'of', 'on', 'one',
  'or', 'read', 'return', 'returns', 'search', 'that', 'the', 'this', 'to', 'up', 'use',
  'using', 'via', 'with', 'you', 'your',
]);

const normalizeTerm = (value) => (typeof value === 'string'
  ? value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim()
  : '');
const cleanCurated = (value) => (typeof value === 'string'
  ? value.toLowerCase().replace(/\s+/g, ' ').trim()
  : '');

function listTerms(value, clean = normalizeTerm) {
  const out = [];
  const seen = new Set();
  for (const item of Array.isArray(value) ? value : []) {
    const term = clean(item);
    if (!term || seen.has(term)) continue;
    seen.add(term);
    out.push(term);
  }
  return out;
}

// Curated overrides are read relative to this module so the repo and the image
// (/app/src -> /app/data) work from any cwd. A missing file falls back to the heuristic.
const CURATED_KEYWORDS = (() => {
  try {
    const raw = JSON.parse(readFileSync(KEYWORDS_FILE, 'utf8'));
    const rows = raw && typeof raw === 'object' ? raw.endpoints : null;
    const map = new Map();
    for (const [id, entry] of Object.entries(rows && typeof rows === 'object' ? rows : {})) {
      if (!entry || typeof entry !== 'object') continue;
      map.set(id, { keywords: listTerms(entry.keywords, cleanCurated), aliases: listTerms(entry.aliases, cleanCurated) });
    }
    return map;
  } catch {
    return new Map();
  }
})();

function deriveSearchTerms(row, providerName) {
  const curated = CURATED_KEYWORDS.get(row.id);
  if (curated) return { keywords: curated.keywords, aliases: curated.aliases };
  const name = normalizeTerm(row.name);
  const description = normalizeTerm(row.description);
  const category = normalizeTerm(row.category);
  const tags = listTerms(parseJson(row.tags, []));
  const provider = normalizeTerm(row.provider_id);
  const providerLabel = normalizeTerm(providerName);
  if (!name && !description && !category && !tags.length) return { keywords: [], aliases: [] };
  const keywords = [];
  const aliases = [];
  const seen = new Set();
  const aliasSeen = new Set();
  const addKeyword = (value) => {
    if (!value || seen.has(value) || keywords.length >= 12) return;
    seen.add(value);
    keywords.push(value);
  };
  const addAlias = (value) => {
    if (!value || aliasSeen.has(value) || aliases.length >= 5) return;
    aliasSeen.add(value);
    aliases.push(value);
  };
  addKeyword(name);
  addKeyword(category);
  for (const tag of tags) addKeyword(tag);
  if (provider) addKeyword(provider);
  if (providerLabel && providerLabel !== provider) addKeyword(providerLabel);
  for (const word of name.split(' ')) {
    if (word.length >= 3 && !STOPWORDS.has(word)) addKeyword(word);
  }
  const descriptionWords = description.split(' ').filter((w) => w.length >= 3 && !STOPWORDS.has(w));
  for (const word of descriptionWords.slice(0, 8)) addKeyword(word);
  const unverb = name.replace(/^(get|look up|create|fetch|search|list|read|find|check|query|build|make|run)\s+/, '');
  addAlias(name);
  if (unverb && unverb !== name) addAlias(unverb);
  if (provider && name) addAlias(`${provider} ${name}`);
  if (providerLabel && name) addAlias(`${providerLabel} ${name}`);
  if (!aliases.length && category) addAlias(category);
  return { keywords, aliases };
}

function tokenState(req) {
  const expected = process.env.OPENOID_INTERNAL_TOKEN || '';
  if (!expected) return 'disabled';
  const presented = req.headers['x-openoid-internal'];
  if (typeof presented !== 'string' || !presented) return 'forbidden';
  const a = createHash('sha256').update(presented).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b) ? 'ok' : 'forbidden';
}

function buildCatalog(db) {
  // Two SELECTs: the catalog snapshot is read per rebuild, never per row/endpoint.
  const endpointRows = db.prepare(`
    select id, provider_id, name, description, category, tags, price_micros, price_type,
           kind, handler, spec, input_schema, source
    from endpoints
    where coalesce(retired, 0) = 0 and coalesce(kind, '') <> 'hosted'
    order by id
  `).all();
  const providerRows = db.prepare('select id, name, description, url, docs_url, base_url, auth from providers').all();
  const providerNames = new Map(providerRows.map((p) => [p.id, p.name]));
  const usedProviders = new Set(endpointRows.map((e) => e.provider_id));
  const providers = providerRows
    .filter((p) => usedProviders.has(p.id))
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      url: p.url ?? null,
      docs_url: p.docs_url ?? null,
      base_url: p.base_url ?? null,
      auth: parseJson(p.auth, null),
    }));
  const endpoints = endpointRows.map((row) => {
    const kind = row.kind || 'native';
    const priceType = row.price_type || 'fixed';
    const { keywords, aliases } = deriveSearchTerms(row, providerNames.get(row.provider_id));
    return {
      id: row.id,
      provider: row.provider_id,
      name: row.name,
      description: row.description,
      category: row.category,
      tags: parseJson(row.tags, []),
      keywords,
      aliases,
      price_micros: row.price_micros,
      price_type: priceType,
      free: row.price_micros === 0 && priceType === 'fixed',
      kind,
      handler: row.handler,
      spec: kind === 'http' ? parseJson(row.spec, null) : null,
      input_schema: parseJson(row.input_schema, {}),
      source: row.source ?? null,
    };
  });
  return { generated_at: nowIso(), providers, endpoints };
}

function sendCatalog(db, req, res, send) {
  const now = Date.now();
  if (!catalogCache || catalogCache.db !== db || now - catalogCache.at >= CATALOG_CACHE_MS) {
    const snapshot = buildCatalog(db);
    const content = { providers: snapshot.providers, endpoints: snapshot.endpoints };
    const version = createHash('sha256').update(JSON.stringify(content)).digest('hex');
    catalogCache = { db, at: now, version, body: { version, ...snapshot } };
  }
  const { version, body } = catalogCache;
  const etag = `"${version}"`;
  const inm = String(req.headers['if-none-match'] || '').trim();
  if (inm && (inm === etag || inm === version)) {
    res.writeHead(304, { etag, 'cache-control': 'no-store' });
    res.end();
    return;
  }
  return send(res, 200, body, { etag });
}

function claimRun(db, body, res, send, fail) {
  const requested = body.account_id ?? null;
  let accountId;
  if (requested === null) {
    core.ensureAnonAccount(db);
    accountId = core.ANON_ID;
  } else {
    const acct = typeof requested === 'string'
      ? db.prepare('select id from accounts where id = ?').get(requested)
      : null;
    if (!acct) return fail(res, 401, 'unauthorized', 'unknown account');
    accountId = acct.id;
  }

  const endpointId = body.endpoint;
  const ep = db.prepare('select id, coalesce(retired, 0) r from endpoints where id = ?').get(String(endpointId ?? ''));
  if (!ep || ep.r === 1) return fail(res, 404, 'endpoint_not_found', `no endpoint ${endpointId}`);

  // Anonymous runs have no identity to scope an idempotency key to.
  const idemKey = requested === null || body.idem_key === null || body.idem_key === undefined || body.idem_key === ''
    ? null
    : String(body.idem_key);
  const priorFor = () => (idemKey
    ? db.prepare('select * from runs where account_id = ? and idem_key = ?').get(accountId, idemKey)
    : null);

  if (idemKey) {
    const prior = priorFor();
    if (prior) return send(res, 200, { replay: core.replay(prior) });
  }

  const runId = `run_${randomUUID().slice(0, 16)}`;
  try {
    db.prepare('insert into runs (id, account_id, endpoint_id, status, cost_micros, input, idem_key, created_at) values (?,?,?,?,?,?,?,?)')
      .run(runId, accountId, ep.id, 'running', 0, JSON.stringify(body.input ?? {}), idemKey, nowIso());
  } catch (err) {
    // A concurrent claim with the same idem_key loses to the runs_idem unique
    // index; return the row the winner inserted.
    const prior = idemKey && /runs_idem|UNIQUE constraint failed: runs\.account_id/i.test(String(err.message))
      ? priorFor()
      : null;
    if (!prior) throw err;
    return send(res, 200, { replay: core.replay(prior) });
  }
  return send(res, 200, { run_id: runId });
}

function finishRun(db, body, res, send, fail) {
  const runId = body.run_id === null || body.run_id === undefined ? '' : String(body.run_id);
  const elapsed = body.elapsed_ms ?? null;
  let result;
  if (body.status === 'ok') {
    result = db.prepare("update runs set status = 'ok', output = ?, finished_at = ?, elapsed_ms = ? where id = ?")
      .run(JSON.stringify(body.output ?? null), nowIso(), elapsed, runId);
  } else if (body.status === 'error') {
    result = db.prepare("update runs set status = 'error', error = ?, finished_at = ?, elapsed_ms = ? where id = ?")
      .run(body.error ?? null, nowIso(), elapsed, runId);
  } else {
    return fail(res, 400, 'invalid_status', 'status must be ok or error');
  }
  if (!result.changes) return fail(res, 404, 'run_not_found', `no run ${runId}`);
  return send(res, 200, { ok: true });
}

export async function handleInternal(req, res, url, { db, send, fail, readJson }) {
  const state = tokenState(req);
  if (state === 'disabled') return fail(res, 403, 'internal_disabled', 'OPENOID_INTERNAL_TOKEN is not set');
  if (state !== 'ok') return fail(res, 403, 'forbidden', 'internal token required');

  const p = url.pathname;
  const method = req.method;
  const readBody = async (limit) => {
    const value = await readJson(req, limit);
    return value && typeof value === 'object' ? value : {};
  };

  if (p === '/internal/catalog' && method === 'GET') return sendCatalog(db, req, res, send);

  if (p === '/internal/auth' && method === 'POST') {
    const body = await readBody();
    const acct = core.accountForKey(db, body.key);
    if (!acct) return fail(res, 401, 'unauthorized', 'invalid key');
    return send(res, 200, { account_id: acct.id });
  }

  if (p === '/internal/provider-key' && method === 'POST') {
    const body = await readBody();
    const row = db.prepare('select sealed from provider_keys where account_id = ? and provider_id = ?')
      .get(body.account_id, body.provider);
    if (!row) return fail(res, 404, 'no_provider_key', 'no provider key stored');
    if (!isConfigured()) return fail(res, 501, 'byok_unavailable', 'BYOK encryption is not configured');
    return send(res, 200, { key: decrypt(row.sealed) });
  }

  if (p === '/internal/runs/claim' && method === 'POST') {
    const body = await readBody();
    return claimRun(db, body, res, send, fail);
  }

  if (p === '/internal/runs/finish' && method === 'POST') {
    const body = await readBody(FINISH_BODY_LIMIT);
    return finishRun(db, body, res, send, fail);
  }

  return fail(res, 404, 'not_found', `no route ${method} ${p}`);
}
