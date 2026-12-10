#!/usr/bin/env node
// Close the gap left by tools/harvest-odp.mjs: NEW enumerators only, then fetch details for ids the
// first pass never reached, then emit data/catalog-gap.json (same shape as data/catalog.json).
//
//   node tools/harvest-gap.mjs              # enumerate + fetch + emit
//   node tools/harvest-gap.mjs --enumerate  # list walks only
//   node tools/harvest-gap.mjs --fetch      # fetch details for ids already enumerated
//   node tools/harvest-gap.mjs --emit       # rebuild data/catalog-gap.json from scratch details
//   node tools/harvest-gap.mjs --probe-cap  # measure the list-endpoint stop depth (cap forensics)
//
// Read-only GETs against api.monid.ai, no auth. Scratch/checkpoint lives in data/harvest-gap/ so
// data/harvest/ (the first pass) is never touched.
//
// Enumerators, all new vs the first pass:
//   odp:q=<term>            /odp/offerings?limit=50&q=            text filter
//   public:q=<term>         /public/v1/endpoints?limit=50&q=       same filter, other namespace
//   public:category=<id>    /public/v1/endpoints?category=         category index
//   public:provider=<id>@<limit>  per-provider walk at limit 20/50/100 (page shape moves the stop point)
// term list = every category id + displayName, every provider id + displayName, domain words, a-z, 0-9.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

const BASE = 'https://api.monid.ai';
const ROOT = path.resolve(import.meta.dirname, '..');
const FIRST = path.join(ROOT, 'data', 'harvest', 'state.json');
const GAP = path.join(ROOT, 'data', 'harvest-gap');
const STATE = path.join(GAP, 'state.json');
const DETAILS = path.join(GAP, 'details.jsonl');
const CATALOG = path.join(ROOT, 'data', 'catalog-gap.json');

const CONCURRENCY = 4;
const TIME_BUDGET_MS = Number(process.env.GAP_BUDGET_MIN || 18) * 60_000;
const ENUM_SHARE = 0.7; // enumerate first 70% of the budget, spend the rest on details
const TIMEOUT_MS = 20_000;
const RETRIES = 3;
const UPSTREAM_TOTAL = 4422;

const ACCEPT_ODP = 'application/odp+json, application/json;q=0.9, */*;q=0.8';
const ACCEPT_JSON = 'application/json';

const flag = (f) => process.argv.includes(f);
const log = (...a) => console.error(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const STARTED = Date.now();
const ENUM_DEADLINE = STARTED + TIME_BUDGET_MS * ENUM_SHARE;
const HARD_DEADLINE = STARTED + TIME_BUDGET_MS;
let timedOut = false;
const timeLeft = () => HARD_DEADLINE - Date.now();

// ── HTTP ─────────────────────────────────────────────────────────────────────
let requests = 0;
const statuses = {};
async function getJson(url, accept = ACCEPT_ODP, attempt = 0, tally = null) {
  requests++;
  if (tally) tally.n++;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept } });
    statuses[res.status] = (statuses[res.status] || 0) + 1;
    if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status} ${url} ${(await res.text()).slice(0, 160)}`);
      err.fatal = true;
      throw err;
    }
    return await res.json();
  } catch (err) {
    if (err.fatal || attempt >= RETRIES) throw err;
    await sleep(400 * 2 ** attempt + Math.random() * 250);
    return getJson(url, accept, attempt + 1, tally);
  }
}

async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const item = items[i++];
        await fn(item);
      }
    }),
  );
}

const cursorUrl = (next, pathOnly) =>
  !next ? null : next.startsWith('http') ? next : next.startsWith('/') ? BASE + next : `${BASE}${pathOnly}?cursor=${encodeURIComponent(next)}`;
const detailUrl = (id) => `${BASE}/odp/offerings/${encodeURIComponent(id)}`;
// /calls/{id} is stored upstream as ~calls~_id_; placeholders are the one place derivation is not a slash swap.
const deriveId = (provider, endpoint) => `${provider}--${endpoint.replaceAll('/', '~').replace(/\{(\w+)\}/g, '_$1_')}`;

// ── list walks ───────────────────────────────────────────────────────────────
async function walk(start, { accept = ACCEPT_ODP, derive = false, pathOnly = '/odp/offerings', maxPages = 40 } = {}) {
  const ids = [];
  const pages = [];
  const tally = { n: 0 };
  let cursor = cursorUrl(start, pathOnly);
  for (let page = 0; cursor && page < maxPages; page++) {
    const body = await getJson(cursor, accept, 0, tally);
    const items = body.items || [];
    pages.push(items.length);
    for (const it of items) {
      if (derive) {
        if (it.provider && it.endpoint) ids.push(deriveId(it.provider, it.endpoint));
      } else if (it.id) ids.push(it.id);
    }
    cursor = cursorUrl(body.next || body.cursor, pathOnly);
  }
  return { ids, pages, docs: ids.length, requests: tally.n };
}

const listProviders = async () => {
  const out = [];
  let cursor = `${BASE}/public/v1/providers`;
  for (let page = 0; cursor && page < 20; page++) {
    const body = await getJson(cursor, ACCEPT_JSON);
    out.push(...(body.items || []));
    cursor = cursorUrl(body.next || body.cursor, '/public/v1/providers');
  }
  return out;
};

// ── term list ────────────────────────────────────────────────────────────────
const DOMAIN_WORDS = `search video profile posts comments reviews prices products news jobs flights hotels
real estate crypto onchain defi image audio transcript email phone maps weather patents legal funding`.split(/\s+/).filter(Boolean);
const ALNUM = [...'abcdefghijklmnopqrstuvwxyz0123456789'];

function termList(categories, providers) {
  const terms = new Set();
  for (const c of categories) for (const t of [c.id, c.displayName]) if (t) terms.add(String(t).trim());
  for (const p of providers) for (const t of [p.provider, p.displayName]) if (t) terms.add(String(t).trim());
  for (const t of DOMAIN_WORDS) terms.add(t);
  for (const t of ALNUM) terms.add(t);
  return [...terms].filter(Boolean);
}

function buildSources(categories, providers, pass1Terms) {
  // order = marginal yield: provider walks and the category index were never used by pass 1; the text
  // filter repeats one dimension pass 1 did cover (odp ?q=<provider displayName>), so it goes last.
  const pass1 = new Set(pass1Terms);
  const catTerms = [...new Set(categories.flatMap((c) => [c.id, c.displayName]).filter(Boolean))];
  const provTerms = [...new Set(providers.flatMap((p) => [p.provider, p.displayName]).filter(Boolean))].filter((t) => !pass1.has(t));
  const seen = new Set();
  const terms = [];
  for (const t of [...ALNUM, ...DOMAIN_WORDS, ...provTerms, ...catTerms]) if (!seen.has(t)) { seen.add(t); terms.push(t); }

  const sources = [];
  // per-provider walks at limits the first pass did not use (08: the stop point moves with page shape)
  for (const p of providers) {
    for (const limit of [20, 100]) {
      sources.push({ label: `public:provider=${p.provider}@${limit}`, start: `${BASE}/public/v1/endpoints?limit=${limit}&provider=${encodeURIComponent(p.provider)}`, accept: ACCEPT_JSON, derive: true, pathOnly: '/public/v1/endpoints' });
    }
  }
  // category index (the ~/public/v1/categories list also carries provider slugs; asking is cheap and never wrong)
  for (const c of categories) {
    sources.push({ label: `public:category=${c.id}`, start: `${BASE}/public/v1/endpoints?limit=50&category=${encodeURIComponent(c.id)}`, accept: ACCEPT_JSON, derive: true, pathOnly: '/public/v1/endpoints' });
  }
  // the term's two namespaces stay adjacent so a partial run covers both views of the same term
  for (const t of terms) {
    sources.push({ label: `odp:q=${t}`, start: `${BASE}/odp/offerings?limit=50&q=${encodeURIComponent(t)}`, pathOnly: '/odp/offerings' });
    sources.push({ label: `public:q=${t}`, start: `${BASE}/public/v1/endpoints?limit=50&q=${encodeURIComponent(t)}`, accept: ACCEPT_JSON, derive: true, pathOnly: '/public/v1/endpoints' });
  }
  return { terms, sources };
}

// ── state ────────────────────────────────────────────────────────────────────
const emptyState = () => ({ enumerators: {}, ids: [], detail_failures: [], probe: null });

async function loadState() {
  try {
    return { ...emptyState(), ...JSON.parse(await fsp.readFile(STATE, 'utf8')) };
  } catch {
    return emptyState();
  }
}
let saveTimer = 0;
async function saveState(s) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => fsp.writeFile(STATE, JSON.stringify(s)).catch(() => {}), 1000);
}

const saveStateNow = (s) => fsp.writeFile(STATE, JSON.stringify(s));

async function completedFromJsonl() {
  const done = new Set();
  try {
    for (const line of (await fsp.readFile(DETAILS, 'utf8')).split('\n')) {
      if (!line) continue;
      try {
        const d = JSON.parse(line);
        if (d.id) done.add(d.id);
      } catch {
        /* torn tail line */
      }
    }
  } catch {
    /* none yet */
  }
  return done;
}

// ── enumerate ────────────────────────────────────────────────────────────────
async function enumerate(state, first) {
  await fsp.mkdir(GAP, { recursive: true });
  const [categoriesBody, providers] = await Promise.all([
    getJson(`${BASE}/public/v1/categories`, ACCEPT_JSON),
    listProviders(),
  ]);
  const categories = categoriesBody.items || [];
  const { terms, sources } = buildSources(categories, providers, first.enumerate_report ? Object.keys(first.enumerate_report.found_per_source).filter((k) => k.startsWith('odp:q=')).map((k) => k.slice(6)) : []);

  // subtract the first pass's completed set; its 126 dead derivations are not ids and never will be.
  // (first ids that merely failed a transient 503 stay in scope: they are part of the reported gap)
  const skip = new Set([...first.completed, ...(first.dead_ids || [])]);
  const ids = new Set(state.ids || []);
  const todo = sources.filter((s) => !state.enumerators[s.label]);
  log(`enumerate: ${sources.length} walks (${todo.length} pending), ${terms.length} terms, ${ids.size} ids so far`);

  let done = 0;
  let aborted = false;
  await pool(todo, CONCURRENCY, async (job) => {
    if (aborted) return;
    if (Date.now() > ENUM_DEADLINE) { aborted = true; timedOut = true; return; }
    const rec = { requests: 0, docs: 0, unique: 0, new: 0, error: null, pages: [] };
    try {
      const res = await walk(job.start, job);
      rec.docs = res.docs;
      rec.pages = res.pages;
      rec.requests = res.requests;
      const seen = new Set();
      for (const id of res.ids) {
        if (seen.has(id)) continue;
        seen.add(id);
        if (skip.has(id) || ids.has(id)) continue;
        ids.add(id);
        rec.new++;
      }
      rec.unique = seen.size;
    } catch (err) {
      rec.error = err.message;
      rec.requests = 0;
    }
    state.enumerators[job.label] = rec;
    state.ids = [...ids];
    saveState(state);
    if (++done % 100 === 0) log(`enumerate: ${done}/${todo.length} walks, ${ids.size} ids`);
  });

  state.ids = [...ids];
  state.terms = terms.length;
  state.provider_count = providers.length;
  state.category_count = categories.length;
  state.statuses = statuses;
  state.skipped_completed = first.completed.length;
  await saveStateNow(state);
  log(`enumerate: ${state.ids.length} new ids${aborted ? ' (deadline hit, resumes next run)' : ''}`);
  return state;
}

// ── details ──────────────────────────────────────────────────────────────────
async function fetchDetails(ids) {
  const failed = [];
  const buf = [];
  let done = 0;
  const flush = () => { if (buf.length) { fs.appendFileSync(DETAILS, buf.join('')); buf.length = 0; } };
  const live = ids.filter(() => Date.now() < HARD_DEADLINE - 30_000);
  if (live.length < ids.length) timedOut = true;

  await pool(live, CONCURRENCY, async (id) => {
    try {
      buf.push(JSON.stringify(await getJson(detailUrl(id))) + '\n');
      if (buf.length >= 20) flush();
    } catch (err) {
      failed.push({ id, error: err.message });
    }
    if (++done % 100 === 0) log(`details: ${done}/${live.length} (${failed.length} failed)`);
  });
  flush();
  return failed;
}

// ── cap forensics ────────────────────────────────────────────────────────────
// One walk per shape, recording page sizes and the headers of the last page. If the stop depth is
// constant in *documents* across limits it is a scan budget, not paging; if no 429 appears and the
// same walk repeats identically, it is not rate limiting.
async function probeCap() {
  const shapes = [
    ['/odp/offerings?limit=50', ACCEPT_ODP, false, '/odp/offerings'],
    ['/odp/offerings?limit=100', ACCEPT_ODP, false, '/odp/offerings'],
    ['/odp/offerings?limit=10', ACCEPT_ODP, false, '/odp/offerings'],
    ['/public/v1/endpoints?limit=50', ACCEPT_JSON, true, '/public/v1/endpoints'],
    ['/public/v1/endpoints?limit=10', ACCEPT_JSON, true, '/public/v1/endpoints'],
    ['/odp/offerings?limit=50&q=a', ACCEPT_ODP, false, '/odp/offerings'],
    ['/public/v1/endpoints?limit=50&q=a', ACCEPT_JSON, true, '/public/v1/endpoints'],
    ['/public/v1/endpoints?limit=50&provider=tikhub', ACCEPT_JSON, true, '/public/v1/endpoints'],
  ];
  const out = [];
  for (const [url, accept, derive, pathOnly] of shapes) {
    for (const pass of [1, 2]) {
      const started = Date.now();
      let cursor = BASE + url;
      let docs = 0, pages = 0, lastStatus = null, lastHeaders = null, firstId = null, lastId = null;
      for (let p = 0; cursor && p < 60; p++) {
        const res = await fetch(cursor, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept } });
        requests++;
        lastStatus = res.status;
        const body = await res.json();
        const items = body.items || [];
        pages++;
        docs += items.length;
        const itemId = (it) => (derive ? deriveId(it.provider, it.endpoint) : it.id);
        if (items[0]) firstId ??= itemId(items[0]);
        if (items.at(-1)) lastId = itemId(items.at(-1));
        const next = body.next || body.cursor;
        if (!next) {
          lastHeaders = Object.fromEntries([...res.headers].filter(([k]) => /rate|limit|retry|quota/i.test(k)));
          break;
        }
        cursor = cursorUrl(next, pathOnly);
      }
      out.push({ url, pass, docs, pages, ms: Date.now() - started, firstId, lastId, lastStatus, rateHeaders: lastHeaders });
      log(`probe ${url} pass${pass}: ${docs} docs / ${pages} pages in ${Date.now() - started}ms`);
    }
  }
  return out;
}

// ── emit ─────────────────────────────────────────────────────────────────────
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
    } catch { /* torn line */ }
  }
  return { rows, lines };
}

async function emitCatalog(state) {
  const [stats, categoriesBody, providers, { rows, lines }] = await Promise.all([
    getJson(`${BASE}/public/v1/stats`, ACCEPT_JSON),
    getJson(`${BASE}/public/v1/categories`, ACCEPT_JSON),
    listProviders(),
    loadAllDetails(),
  ]);
  const providerMeta = new Map(providers.map((p) => [p.provider, p]));
  const catMeta = new Map((categoriesBody.items || []).map((c) => [c.id, c]));

  const providerAgg = new Map();
  const catAgg = new Map();
  const endpoints = [];

  for (const d of rows.values()) {
    const a = d.attributes || {};
    const collections = d.collection_ids || [];
    const providerId = a.provider || String(d.id).split('--')[0];

    // same rule as tools/harvest-odp.mjs: first collection that is a real category (provider slugs are collections too)
    let category = '';
    for (const c of collections) {
      if (c === providerId) continue;
      const meta = catMeta.get(c);
      if (meta && meta.kind !== 'provider') { category = c; break; }
    }
    if (!category) category = collections.find((c) => c !== providerId) || 'uncategorized';
    const tags = collections.filter((c) => c !== providerId && c !== category);

    endpoints.push({
      upstream_id: d.id,
      provider_id: providerId,
      path: a.endpoint ?? null,
      method: a.method || 'POST',
      name: stripPrefix(d.name || d.id, [a.providerName, providerId]),
      description: a.summary || d.description || '',
      price_micros: d.price ? micros(d.price.amount) : 0,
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
      description: providerMeta.get(p.id)?.displayDescription || '',
      endpoint_count: p.endpoint_count,
    }))
    .sort((x, y) => y.endpoint_count - x.endpoint_count || x.id.localeCompare(y.id));
  const categoryRows = [...catAgg.values()]
    .map((c) => ({ id: c.id, name: catMeta.get(c.id)?.displayName || c.id, endpoint_count: c.endpoint_count }))
    .sort((x, y) => y.endpoint_count - x.endpoint_count || x.id.localeCompare(y.id));

  const live = { endpointCount: stats.endpointCount, providerCount: stats.providerCount };
  const complete = endpoints.length >= live.endpointCount;
  await fsp.writeFile(CATALOG, JSON.stringify({
    harvested_at: new Date().toISOString(),
    complete,
    covers_upstream_total: UPSTREAM_TOTAL,
    sources: { odp: `${BASE}/odp/offerings`, stats: live, gap_count: endpoints.length },
    providers: providerRows,
    categories: categoryRows,
    endpoints,
  }, null, 1) + '\n');
  log(`catalog-gap: ${endpoints.length} endpoints, ${providerRows.length} providers, ${categoryRows.length} categories, complete=${complete}`);
  state.emitted = { endpoints: endpoints.length, providers: providerRows.length, categories: categoryRows.length, lines, complete };
  return state.emitted;
}

// ── main ─────────────────────────────────────────────────────────────────────
await fsp.mkdir(GAP, { recursive: true });
const first = JSON.parse(await fsp.readFile(FIRST, 'utf8'));
const firstDone = new Set(first.completed);
const state = await loadState();
if (!state.ids) state.ids = [];

if (flag('--probe-cap')) {
  state.probe = await probeCap();
  await saveStateNow(state);
  console.log(JSON.stringify(state.probe, null, 1));
  process.exit(0);
}

const mode = flag('--enumerate') ? 'enumerate' : flag('--fetch') ? 'fetch' : flag('--emit') ? 'emit' : 'all';

if (mode === 'all' || mode === 'enumerate') await enumerate(state, first);
const details = await completedFromJsonl();

if (mode === 'all' || mode === 'fetch') {
  const pending = state.ids.filter((id) => !details.has(id) && !firstDone.has(id));
  log(`details: ${pending.length} to fetch, ${details.size} cached, concurrency ${CONCURRENCY}`);
  const failed = await fetchDetails(pending);
  state.detail_failures = failed;
  state.completed = [...(await completedFromJsonl())];
  await saveStateNow(state);
  if (failed.length) log(`unrecovered after ${RETRIES} retries: ${failed.length}`);
}

if (mode !== 'enumerate') await emitCatalog(state);
if (timeLeft() < 0) log('budget exhausted; rerun the same command to resume');
