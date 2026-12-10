#!/usr/bin/env node
// Harvest the monid.ai ODP catalog: enumerate ids -> one detail fetch per offering -> data/catalog.json.
// Read-only GETs, resumable: data/harvest/state.json + details.jsonl are the checkpoint.
//
//   node tools/harvest-odp.mjs            # enumerate + harvest + emit catalog
//   node tools/harvest-odp.mjs --emit     # rebuild data/catalog.json from existing details only
//   node tools/harvest-odp.mjs --enumerate  # refresh the id list only
//
// Env: HARVEST_MAX=<n> caps detail fetches (smoke runs); HARVEST_CONCURRENCY overrides 6.
//
// Why four enumerators: /odp/offerings stops returning a `next` cursor after ~200-300 documents
// (a server-side scan budget), so an unfiltered walk cannot reach all 4,422. The `provider` filter on
// /public/v1/endpoints and the `q` filter on /odp/offerings are both indexed and page from a filtered
// stream, so their union covers far more. Ids from /public/v1/endpoints are derived as
// `${provider}--${endpoint with / replaced by ~ and {x} replaced by _x_}`, which matched every spot
// check once placeholders were handled; the detail fetch is
// the authority, so a bad derivation only costs a 404.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

const BASE = 'https://api.monid.ai';
const ROOT = path.resolve(import.meta.dirname, '..');
const HARVEST = path.join(ROOT, 'data', 'harvest');
const DETAILS = path.join(HARVEST, 'details.jsonl');
const STATE = path.join(HARVEST, 'state.json');
const CATALOG = path.join(ROOT, 'data', 'catalog.json');

const CONCURRENCY = Number(process.env.HARVEST_CONCURRENCY) || 6;
const LIST_CONCURRENCY = 3;
const MAX = Number(process.env.HARVEST_MAX) || Infinity;
const TIMEOUT_MS = 20_000;
const RETRIES = 3;

const ODP = '/odp/offerings?limit=50';
const PUBLIC = '/public/v1/endpoints?limit=50';
// /odp/* answers 406 to a bare application/json Accept; its media type is application/odp+json
const ACCEPT_ODP = 'application/odp+json, application/json;q=0.9, */*;q=0.8';

const flag = (f) => process.argv.includes(f);
const checkOnly = flag('--check');
const emitOnly = flag('--emit') || checkOnly;
const enumerateOnly = flag('--enumerate');
const log = (...a) => console.error(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── HTTP ─────────────────────────────────────────────────────────────────────
async function getJson(url, accept = ACCEPT_ODP, attempt = 0) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept } });
    if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status} ${url} ${(await res.text()).slice(0, 160)}`);
      err.fatal = true; // 4xx will not heal on retry
      throw err;
    }
    return await res.json();
  } catch (err) {
    if (err.fatal || attempt >= RETRIES) throw err;
    await sleep(400 * 2 ** attempt + Math.random() * 250);
    return getJson(url, accept, attempt + 1);
  }
}

async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) await fn(items[i++]);
    }),
  );
}

// Cursors come back in three shapes: absolute URL, absolute path, or a bare base64 cursor string.
const cursorUrl = (next, pathOnly) =>
  !next ? null : next.startsWith('http') ? next : next.startsWith('/') ? BASE + next : `${BASE}${pathOnly}?cursor=${encodeURIComponent(next)}`;

const detailUrl = (id) => `${BASE}/odp/offerings/${encodeURIComponent(id)}`;

// /calls/{id} -> agentline--~calls~_id_; placeholders are the one place derivation differs from a plain
// slash swap (126 of 127 first-pass fetch failures were `{id}` ids).
const deriveId = (provider, endpoint) =>
  `${provider}--${endpoint.replaceAll('/', '~').replace(/\{(\w+)\}/g, '_$1_')}`;
// ── enumeration ──────────────────────────────────────────────────────────────
async function walkIds(start, { accept = ACCEPT_ODP, maxPages = 100, deriveIds = false, pathOnly = ODP } = {}) {
  const ids = [];
  let cursor = cursorUrl(start, pathOnly);
  for (let page = 0; cursor && page < maxPages; page++) {
    const body = await getJson(cursor, accept);
    for (const item of body.items || []) {
      if (deriveIds) {
        if (item.provider && item.endpoint) ids.push(deriveId(item.provider, item.endpoint));
      } else if (item.id) ids.push(item.id);
    }
    cursor = cursorUrl(body.next || body.cursor, pathOnly);
  }
  return ids;
}

async function loadProviders() {
  const out = [];
  let cursor = `${BASE}/public/v1/providers`;
  for (let page = 0; cursor && page < 20; page++) {
    const body = await getJson(cursor, 'application/json');
    out.push(...(body.items || []));
    cursor = cursorUrl(body.next || body.cursor, '/public/v1/providers');
  }
  return out;
}

// Runs many short list walks, 3 at a time, and reports how many new ids each source added.
async function runSources(sources, ids) {
  const report = {};
  const jobs = sources.map((s) => ({ ...s, add: 0, fetched: 0 }));
  await pool(jobs, LIST_CONCURRENCY, async (job) => {
    try {
      const found = await walkIds(job.start, job);
      job.fetched = found.length;
      for (const id of found) if (!ids.has(id)) { ids.add(id); job.add++; }
    } catch (err) {
      job.error = err.message;
    }
    if (job.add) report[job.label] = job.add;
  });
  const errors = jobs.filter((j) => j.error).map((j) => `${j.label}: ${j.error}`);
  return { report, jobs, errors };
}

async function enumerate(state) {
  const providers = await loadProviders();
  const ids = new Set(state.ids);

  const sources = [
    { label: 'odp:all', start: ODP, maxPages: 20 },
    { label: 'public:all', start: PUBLIC, accept: 'application/json', deriveIds: true, pathOnly: '/public/v1/endpoints', maxPages: 20 },
    // one indexed walk per provider (endpoint filter) and one per provider display name (text filter)
    ...providers.map((p) => ({ label: `public:provider=${p.provider}`, start: `${PUBLIC}&provider=${encodeURIComponent(p.provider)}`, accept: 'application/json', deriveIds: true, pathOnly: '/public/v1/endpoints', maxPages: 30 })),
    ...providers.map((p) => ({ label: `odp:q=${p.displayName}`, start: `${ODP}&q=${encodeURIComponent(p.displayName || p.provider)}`, maxPages: 30 })),
  ];

  log(`enumerate: ${sources.length} list walks from ${providers.length} providers`);
  const { jobs, errors } = await runSources(sources, ids);
  state.ids = [...ids];
  state.provider_meta = Object.fromEntries(providers.map((p) => [p.provider, { name: p.displayName, description: p.displayDescription }]));
  state.list_complete = true;
  state.enumerate_report = {
    providers_listed: providers.length,
    found_per_source: Object.fromEntries(jobs.map((j) => [j.label, { fetched: j.fetched, new_ids: j.add, error: j.error }])),
    errors,
  };
  await saveState(state);

  const truncated = jobs.filter((j) => j.fetched >= 50 * 30).length;
  log(`enumerate: ${state.ids.length} unique ids (${truncated} walks hit their page cap)`);
  return state;
}

// ── details ──────────────────────────────────────────────────────────────────
async function loadState() {
  const fresh = { list_complete: false, ids: [], completed: [], provider_meta: {}, enumerate_report: null };
  try {
    return { ...fresh, ...JSON.parse(await fsp.readFile(STATE, 'utf8')) };
  } catch {
    return fresh;
  }
}

const saveState = (s) => fsp.writeFile(STATE, JSON.stringify(s));

async function completedFromJsonl() {
  const done = new Set();
  try {
    for (const line of (await fsp.readFile(DETAILS, 'utf8')).split('\n')) {
      if (!line) continue;
      try {
        const d = JSON.parse(line);
        if (d.id) done.add(d.id);
      } catch {
        /* torn tail line from an interrupted run */
      }
    }
  } catch {
    /* no file yet */
  }
  return done;
}

async function fetchDetails(ids) {
  await fsp.mkdir(HARVEST, { recursive: true });
  const failed = [];
  const buf = [];
  let done = 0;
  const pending = MAX === Infinity ? ids : ids.slice(0, MAX);
  // batched appends: a per-write drain await serialised the whole pool (measured 4/s vs 25/s)
  const flush = () => { if (buf.length) { fs.appendFileSync(DETAILS, buf.join('')); buf.length = 0; } };

  await pool(pending, CONCURRENCY, async (id) => {
    try {
      const detail = await getJson(detailUrl(id));
      buf.push(JSON.stringify(detail) + '\n');
      if (buf.length >= 25) flush();
    } catch (err) {
      failed.push({ id, error: err.message });
    }
    if (++done % 200 === 0) log(`details: ${done}/${pending.length} (${failed.length} failed)`);
  });

  flush();
  return failed;
}

// ── catalog ──────────────────────────────────────────────────────────────────
const micros = (amount) => {
  const n = parseFloat(amount);
  return Number.isFinite(n) ? Math.round(n * 1e6) : 0;
};

const stripPrefix = (name, prefixes) => {
  for (const p of prefixes) if (p && name.startsWith(`${p} · `)) return name.slice(p.length + 3);
  return name;
};

async function loadAllDetails() {
  const rows = new Map();
  let lines = 0;
  for (const line of (await fsp.readFile(DETAILS, 'utf8')).split('\n')) {
    if (!line) continue;
    try {
      const d = JSON.parse(line);
      if (d.id) { rows.set(d.id, d); lines++; }
    } catch {
      /* ignore torn line */
    }
  }
  return { rows, lines };
}

async function emitCatalog(harvestedAt, state) {
  const [stats, categoriesBody, providers, { rows, lines }] = await Promise.all([
    getJson(`${BASE}/public/v1/stats`, 'application/json'),
    getJson(`${BASE}/public/v1/categories`, 'application/json'),
    loadProviders(),
    loadAllDetails(),
  ]);

  const providerMeta = new Map(providers.map((p) => [p.provider, p]));
  const catMeta = new Map((categoriesBody.items || []).map((c) => [c.id, c]));

  const providerAgg = new Map();
  const catAgg = new Map();
  const endpoints = [];
  const keyCounts = new Map();
  const missing = { path: 0, input: 0, price: 0, description: 0 };
  const priceTypes = {};

  for (const d of rows.values()) {
    const a = d.attributes || {};
    const collections = d.collection_ids || [];
    const providerId = a.provider || String(d.id).split('--')[0];

    // category: first collection that is a real category (provider slugs are collections too, but not categories)
    let category = '';
    for (const c of collections) {
      if (c === providerId) continue;
      const meta = catMeta.get(c);
      if (meta && meta.kind !== 'provider') { category = c; break; }
    }
    if (!category) category = collections.find((c) => c !== providerId) || 'uncategorized';
    const tags = collections.filter((c) => c !== providerId && c !== category);

    const priceMicros = d.price ? micros(d.price.amount) : 0;
    if (d.price?.type) priceTypes[d.price.type] = (priceTypes[d.price.type] || 0) + 1;
    if (!a.endpoint) missing.path++;
    if (!a.input) missing.input++;
    if (!priceMicros) missing.price++;
    if (!(a.summary || d.description)) missing.description++;

    keyCounts.set(a.endpoint ? `${providerId}|${a.endpoint}` : null, (keyCounts.get(a.endpoint ? `${providerId}|${a.endpoint}` : null) || 0) + 1);

    endpoints.push({
      upstream_id: d.id,
      provider_id: providerId,
      path: a.endpoint ?? null,
      method: a.method || 'POST',
      name: stripPrefix(d.name || d.id, [a.providerName, providerId]),
      description: a.summary || d.description || '',
      price_micros: priceMicros,
      category,
      tags,
      input: a.input ?? null,
      collections,
    });

    const prov = providerAgg.get(providerId) || { id: providerId, endpoint_count: 0 };
    prov.endpoint_count++;
    providerAgg.set(providerId, prov);
    const cat = catAgg.get(category) || { id: category, endpoint_count: 0 };
    cat.endpoint_count++;
    catAgg.set(category, cat);
  }

  endpoints.sort((x, y) => x.upstream_id.localeCompare(y.upstream_id));
  const providerRows = [...providerAgg.values()]
    .map((p) => ({
      id: p.id,
      name: providerMeta.get(p.id)?.displayName || p.id,
      description: providerMeta.get(p.id)?.displayDescription || state.provider_meta?.[p.id]?.description || '',
      endpoint_count: p.endpoint_count,
    }))
    .sort((x, y) => y.endpoint_count - x.endpoint_count || x.id.localeCompare(y.id));
  const categories = [...catAgg.values()]
    .map((c) => ({ id: c.id, name: catMeta.get(c.id)?.displayName || c.id, endpoint_count: c.endpoint_count }))
    .sort((x, y) => y.endpoint_count - x.endpoint_count || x.id.localeCompare(y.id));

  const live = { endpointCount: stats.endpointCount, providerCount: stats.providerCount };
  const complete = endpoints.length >= live.endpointCount && providerRows.length >= live.providerCount;

  await fsp.writeFile(CATALOG, JSON.stringify({
    harvested_at: harvestedAt,
    complete,
    sources: { odp: `${BASE}/odp/offerings`, stats: live, catalog_count: endpoints.length },
    providers: providerRows,
    categories,
    endpoints,
  }, null, 1) + '\n');

  const prices = endpoints.map((e) => e.price_micros).sort((a, b) => a - b);
  const pct = (n) => `${((n / endpoints.length) * 100).toFixed(1)}%`;
  const dupes = [...keyCounts.entries()].filter(([k, n]) => k !== 'null' && n > 1);
  const summary = {
    harvested_at: harvestedAt,
    complete,
    live,
    catalog_count: endpoints.length,
    coverage_pct: +((endpoints.length / live.endpointCount) * 100).toFixed(2),
    ids_listed: state.ids?.length ?? 0,
    detail_lines: lines,
    detail_fetch_errors: state.detail_failures?.length ?? 0,
    providers: providerRows.length,
    categories: categories.length,
    price: {
      types: priceTypes,
      min_micros: prices[0],
      median_micros: prices[prices.length >> 1],
      max_micros: prices.at(-1),
      free: prices.filter((p) => p === 0).length,
      total_micros: prices.reduce((a, b) => a + b, 0),
    },
    missing,
    uncategorized: endpoints.filter((e) => e.category === 'uncategorized').length,
    duplicate_provider_path_keys: dupes.slice(0, 20),
    duplicate_provider_path_count: dupes.length,
    enumerate_report: state.enumerate_report,
  };
  await fsp.writeFile(path.join(HARVEST, 'summary.json'), JSON.stringify(summary, null, 1));

  log(`catalog: ${endpoints.length}/${live.endpointCount} endpoints (${summary.coverage_pct}%), ` +
    `${providerRows.length}/${live.providerCount} providers, ${categories.length} categories, complete=${complete}`);
  log(`  price micros min=${prices[0]} median=${prices[prices.length >> 1]} max=${prices.at(-1)} free=${summary.price.free}`);
  log(`  missing path=${missing.path} input=${missing.input} price=${missing.price} :: dup(provider,path)=${dupes.length}`);
  return summary;
}

// ── self-check ───────────────────────────────────────────────────────────────
// Asserts the shape data/catalog.json promises to consumers; run after a harvest.
async function check() {
  const c = JSON.parse(await fsp.readFile(CATALOG, 'utf8'));
  const problems = [];
  for (const k of ['harvested_at', 'complete', 'sources', 'providers', 'categories', 'endpoints']) {
    if (!(k in c)) problems.push(`missing top-level ${k}`);
  }
  const fields = ['upstream_id', 'provider_id', 'path', 'method', 'name', 'description', 'price_micros', 'category', 'tags', 'input', 'collections'];
  for (const e of c.endpoints) {
    for (const f of fields) if (!(f in e)) problems.push(`${e.upstream_id}: missing ${f}`);
    if (!Number.isInteger(e.price_micros) || e.price_micros < 0) problems.push(`${e.upstream_id}: bad price_micros`);
    if (typeof e.path !== 'string' && e.path !== null) problems.push(`${e.upstream_id}: bad path`);
    if (!e.name || !e.provider_id) problems.push(`${e.upstream_id}: empty name/provider_id`);
    if (e.tags.includes(e.category) || e.tags.includes(e.provider_id)) problems.push(`${e.upstream_id}: tag repeats category/provider`);
  }
  const ids = new Set(c.endpoints.map((e) => e.upstream_id));
  if (ids.size !== c.endpoints.length) problems.push('duplicate upstream_id');
  if (c.sources.catalog_count !== c.endpoints.length) problems.push('sources.catalog_count mismatch');
  const byProvider = c.providers.reduce((a, p) => a + p.endpoint_count, 0);
  if (byProvider !== c.endpoints.length) problems.push(`provider counts sum to ${byProvider}, not ${c.endpoints.length}`);
  const byCat = c.categories.reduce((a, k) => a + k.endpoint_count, 0);
  if (byCat !== c.endpoints.length) problems.push(`category counts sum to ${byCat}, not ${c.endpoints.length}`);
  console.log(problems.length ? `FAIL ${problems.length}:\n  ${problems.slice(0, 10).join('\n  ')}` : `OK ${c.endpoints.length} endpoints, ${c.providers.length} providers, ${c.categories.length} categories, complete=${c.complete}`);
  if (problems.length) process.exitCode = 1;
}

// ── main ─────────────────────────────────────────────────────────────────────
const startedAt = new Date().toISOString();
await fsp.mkdir(HARVEST, { recursive: true });

const state = await loadState();
const done = await completedFromJsonl();
state.completed = [...new Set([...state.completed, ...done])];
log(`resume: ${state.completed.length} details cached, ${state.ids.length} ids listed`);

if (!emitOnly) {
  if (!state.list_complete || enumerateOnly) await enumerate(state);
  if (!enumerateOnly) {
    const seen = new Set(state.completed);
    const pending = state.ids.filter((id) => !seen.has(id));
    log(`details: ${pending.length} to fetch, concurrency ${CONCURRENCY}`);
    const failed = await fetchDetails(pending);
    const okIds = pending.filter((id) => !failed.some((f) => f.id === id));
    state.completed = [...new Set([...state.completed, ...okIds])];
    state.detail_failures = failed;
    await saveState(state);
    if (failed.length) log(`unrecovered after ${RETRIES} retries: ${failed.length}`);
  }
}

    if (!enumerateOnly) await emitCatalog(startedAt, state);

if (checkOnly) await check();
