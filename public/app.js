// Openoid web UI — plain ES module, no build step.
// Every list is filtered and paginated on the server: the DOM holds at most
// PAGE_SIZE cards no matter how large the catalog grows. Nested quotes and
// API strings always go through esc(); the catalog is untrusted input.
const app = document.getElementById('app');
const statusText = document.getElementById('status-text');
const statusEl = document.querySelector('.status');
const themeBtn = document.getElementById('theme-toggle');

function setStatus(text, state = 'live') {
  statusText.textContent = text;
  if (statusEl) statusEl.dataset.state = state;
}

const PAGE_SIZE = 30; // UI budget is 60 items per request; 30 cards is one screen

// Paper is the printed default; night is the same setting after dark.
function paintTheme() {
  const night = document.documentElement.dataset.theme === 'night';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', night ? '#0f1620' : '#f3efe5');
  if (!themeBtn) return;
  themeBtn.textContent = night ? 'Paper' : 'Night';
  themeBtn.setAttribute('aria-label', night ? 'Switch to paper edition' : 'Switch to night edition');
}
if (themeBtn) {
  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'night' ? 'paper' : 'night';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('openoid_theme', next); } catch { /* private mode */ }
    paintTheme();
  });
}
paintTheme();

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enc = (s) => encodeURIComponent(String(s ?? ''));
const num = (n) => {
  const v = Number(n);
  return Number.isFinite(v) ? v.toLocaleString('en-US') : '0';
};
const money = (micros) => {
  if (micros === null || micros === undefined || micros === '' || !Number.isFinite(Number(micros))) return '—';
  const v = Number(micros);
  return v === 0 ? 'free' : `$${(v / 1e6).toFixed(4)}`;
};
// A $0 amount only means free for a fixed price; metered/quote/starting_at rows
// carry $0 because the amount is per unit or unknown until the upstream quotes.
const priceLabel = (e) => {
  if (e.price_type === 'free' || e.free) return 'free';
  if (e.price_type === 'metered') return `$${(e.price_micros / 1e6).toFixed(4)}/unit`;
  if (e.price_type === 'starting_at') return `from $${(e.price_micros / 1e6).toFixed(4)}`;
  if (e.price_type === 'quote') return e.price_micros ? `~$${(e.price_micros / 1e6).toFixed(4)}` : 'quote';
  return `$${(e.price_micros / 1e6).toFixed(4)}`;
};
const ago = (iso) => {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '—';
  const s = Math.max(1, Math.round((Date.now() - t) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
};

// Catalog descriptions arrive as raw markdown from the harvest. Keep the
// printed register readable: strip heading and list markers, show the first
// paragraph, and put the full text behind a disclosure when it is long.
const plainText = (s) => String(s ?? '')
  .replace(/\r/g, '')
  .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/^#{1,6}\s+[^\n]*(?:\n|$)/gm, '')
  .replace(/^\s*[-*+]\s+/gm, '')
  .replace(/^\s*\d+\.\s+/gm, '')
  .replace(/^\s*[-*_]{3,}\s*$/gm, '')
  .replace(/^\s*>\s?/gm, '')
  .replace(/\*\*([^*]+)\*\*/g, '$1')
  .replace(/__([^_]+)__/g, '$1')
  .replace(/`([^`]+)`/g, '$1')
  .replace(/[ \t]+/g, ' ')
  .replace(/\n{3,}/g, '\n\n')
  .trim();
const firstParagraph = (s) => plainText(s).split(/\n\s*\n/)[0].replace(/\s+/g, ' ').trim();
const clampText = (s, limit) => {
  if (s.length <= limit) return s;
  const cut = s.slice(0, limit);
  const at = cut.lastIndexOf(' ');
  return `${(at > limit * 0.6 ? cut.slice(0, at) : cut).replace(/[.,;:\s]+$/, '')}…`;
};
const summary = (s, limit = 320) => clampText(firstParagraph(s), limit);
const descriptionMore = (s, shown) => {
  const full = plainText(s);
  return full.length > shown.length + 20 ? full : '';
};

const priceNote = (e) => {
  if (e.price_type === 'fixed' || e.price_type === 'free') return 'per call';
  if (e.price_type === 'metered') return 'metered';
  if (e.price_type === 'starting_at') return 'minimum';
  if (e.price_type === 'quote') return 'estimate';
  return e.price_type ? String(e.price_type).replace(/_/g, ' ') : 'price';
};

let KEY = localStorage.getItem('openoid_key') || null;
let DEMO = null;
let renderSeq = 0;

async function api(path, { method = 'GET', body, key, idem } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (key !== null) {
    const k = key || KEY;
    if (k) headers.authorization = `Bearer ${k}`;
  }
  if (idem) headers['idempotency-key'] = idem;
  const res = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!res.ok) {
    const err = new Error(data?.error?.message || data?.message || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

async function demoKey() {
  if (!DEMO) DEMO = await api('/api/demo/key');
  return DEMO.api_key;
}

// Cache the cheap, slow-changing catalog metadata. List pages are never cached.
const cache = new Map();
function cached(path, ttl = 120000) {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttl) return hit.p;
  const p = api(path);
  cache.set(path, { at: Date.now(), p });
  p.catch(() => cache.delete(path));
  return p;
}

function nav(active) {
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const on = a.dataset.nav === active;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

function makeHref(base, v = {}) {
  const u = new URLSearchParams();
  if (v.q) u.set('q', v.q);
  if (v.category) u.set('category', v.category);
  if (v.provider) u.set('provider', v.provider);
  if (v.page && v.page > 1) u.set('page', String(v.page));
  const s = u.toString();
  return s ? `${base}?${s}` : base;
}

const external = (url, label) => (typeof url === 'string' && /^https?:\/\//i.test(url))
  ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>` : '';

const configuredBadge = (configured) => configured === true
  ? '<span class="badge good">configured</span>'
  : configured === false ? '<span class="badge warn">not configured</span>' : '';

function kindBadge(e) {
  const req = e.request && typeof e.request === 'object' ? e.request : null;
  if (e.kind !== 'http' && !req) return '<span class="badge">native</span>';
  return `<span class="badge conn">connector</span>${req ? ` <code class="path">${esc(req.method || 'GET')} ${esc(req.path || '')}</code>` : ''}`;
}

function card(e, provMap, index) {
  const p = provMap?.get(e.provider_id);
  const tags = (Array.isArray(e.tags) ? e.tags : []).slice(0, 3).map((t) => `<span class="tag">${esc(t)}</span>`).join('');
  return `<article class="card">
    <div class="card-no" aria-hidden="true">${String(index).padStart(3, '0')}</div>
    <div class="card-body">
      <div class="provider">${kindBadge(e)} <a href="/p/${enc(e.provider_id)}">${esc(p?.name || e.provider_id)}</a><a class="cat-link" href="/c/${enc(e.category)}"><span class="sep">/</span>${esc(e.category)}</a></div>
      <h3><a href="/e/${enc(e.id)}">${esc(e.name)}</a></h3>
      <p>${esc(summary(e.description, 180) || 'No description.')}</p>
      <div class="foot"><span class="tags">${tags}</span></div>
    </div>
    <div class="card-aside">
      <span class="price ${e.free ? 'free' : ''}">${priceLabel(e)}</span>
      <a class="open" href="/e/${enc(e.id)}" aria-label="Open ${esc(e.name)}">open <span aria-hidden="true">→</span></a>
    </div>
  </article>`;
}

// ------------------------------------------------------------------ playground
function fieldHtml(index, name, rawSpec, required) {
  const spec = rawSpec && typeof rawSpec === 'object' ? rawSpec : {};
  const types = (Array.isArray(spec.type) ? spec.type : [spec.type || 'string']).filter((t) => t && t !== 'null');
  const type = types[0] || 'string';
  const id = `f${index}`;
  const attrs = `id="${id}" name="${esc(name)}"`;
  let control;

  if (Array.isArray(spec.enum) && spec.enum.length) {
    const opts = spec.enum.map((v) => `<option value="${esc(String(v))}" ${spec.default === v ? 'selected' : ''}>${esc(String(v))}</option>`).join('');
    control = `<select ${attrs}><option value="">${required ? 'choose…' : '(default)'}</option>${opts}</select>`;
  } else if (type === 'boolean' && !types.includes('string')) {
    control = `<select ${attrs}><option value="">${required ? 'choose…' : '(default)'}</option>
      <option value="true" ${spec.default === true ? 'selected' : ''}>true</option>
      <option value="false" ${spec.default === false ? 'selected' : ''}>false</option></select>`;
  } else if (type === 'integer' || type === 'number') {
    control = `<input type="number" step="${type === 'integer' ? '1' : 'any'}" ${attrs} value="${esc(spec.default ?? '')}"${spec.minimum !== undefined ? ` min="${esc(spec.minimum)}"` : ''}${spec.maximum !== undefined ? ` max="${esc(spec.maximum)}"` : ''} />`;
  } else if (type === 'array' || type === 'object') {
    const def = spec.default !== undefined ? JSON.stringify(spec.default) : '';
    const placeholder = type === 'array' ? '["a","b"]' : '{"key":"value"}';
    control = `<textarea ${attrs} rows="${type === 'array' ? 2 : 3}" placeholder='${esc(placeholder)}'>${esc(def)}</textarea>`;
  } else {
    const example = Array.isArray(spec.examples) ? spec.examples[0] : spec.example;
    const placeholder = example !== undefined ? String(example) : spec.format === 'uri' ? 'https://example.com' : '';
    control = `<input type="text" ${attrs} value="${esc(spec.default ?? '')}" placeholder="${esc(placeholder)}" />`;
  }

  const meta = [spec.format, types.join('|'), spec.minimum !== undefined ? `min ${spec.minimum}` : '', spec.maximum !== undefined ? `max ${spec.maximum}` : '']
    .filter(Boolean).join(' · ');
  return `<div class="field">
    <label for="${id}">${esc(name)}${required ? ' <span class="req">required</span>' : ''}${meta ? ` <span class="ftype">${esc(meta)}</span>` : ''}</label>
    ${control}
    ${spec.description ? `<div class="hint">${esc(spec.description)}</div>` : ''}
  </div>`;
}

function sampleFor(spec) {
  if (spec && spec.default !== undefined) return spec.default;
  const types = Array.isArray(spec?.type) ? spec.type : [spec?.type || 'string'];
  const type = types.find((t) => t && t !== 'null') || 'string';
  if (type === 'integer' || type === 'number') return 0;
  if (type === 'boolean') return false;
  if (type === 'array') return [];
  if (type === 'object') return {};
  if (Array.isArray(spec?.enum) && spec.enum.length) return spec.enum[0];
  if (spec?.format === 'uri') return 'https://example.com';
  return 'value';
}

function sampleValue(spec) {
  const value = sampleFor(spec);
  if (typeof value === 'string' && value.length > 64) return `${value.slice(0, 61)}...`;
  if (value && typeof value === 'object') {
    const text = JSON.stringify(value);
    if (text.length > 120) return Array.isArray(value) ? [] : {};
  }
  return value;
}

function sampleInput(schema, maxKeys = 6) {
  const props = schema?.properties || {};
  const required = Array.isArray(schema?.required) ? schema.required : [];
  const optional = Object.keys(props).filter((k) => !required.includes(k));
  const all = [...required, ...optional];
  let keys = all.slice(0, maxKeys);
  const make = (list) => Object.fromEntries(list.map((k) => [k, sampleValue(props[k])]));
  let input = make(keys);
  while (keys.length > 1 && JSON.stringify(input).length > 160) {
    keys = keys.slice(0, -1);
    input = make(keys);
  }
  return { input, omitted: all.length - keys.length };
}

function collectInput(form, schema) {
  const props = schema?.properties || {};
  const required = new Set(Array.isArray(schema?.required) ? schema.required : []);
  const input = Object.create(null); // property names come from the catalog
  for (const el of [...form.elements]) {
    if (!el.name || !['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName)) continue;
    if (el.type === 'submit' || el.type === 'button') continue;
    const key = el.name;
    const spec = props[key] && typeof props[key] === 'object' ? props[key] : {};
    const types = (Array.isArray(spec.type) ? spec.type : [spec.type || 'string']).filter((t) => t && t !== 'null');
    const raw = el.type === 'checkbox' ? (el.checked ? 'true' : '') : el.value;
    if (raw === '') continue;
    let value;
    if (types.includes('array') || types.includes('object')) {
      try { value = JSON.parse(raw); } catch { throw new Error(`${key}: expected JSON (e.g. ["a","b"] or {"k":"v"})`); }
    } else if ((types.includes('integer') || types.includes('number')) && !types.includes('string')) {
      const n = Number(raw);
      if (!Number.isFinite(n)) throw new Error(`${key}: must be a number`);
      if (types.includes('integer') && !Number.isInteger(n)) throw new Error(`${key}: must be an integer`);
      value = n;
    } else if (types.includes('boolean') && !types.includes('string')) {
      value = raw === 'true';
    } else {
      value = raw;
    }
    input[key] = value;
  }
  for (const key of required) {
    if (!(key in input)) throw new Error(`${key}: required`);
  }
  return input;
}

function showRun(html) {
  const out = document.getElementById('runout');
  if (out) out.innerHTML = html;
}

async function runForm(form) {
  const id = form.dataset.endpoint || '';
  const providerName = form.dataset.provider || '';
  const price_micros = Number(form.dataset.price) || 0;
  let schema = {};
  try { schema = JSON.parse(decodeURIComponent(form.dataset.schema || '%7B%7D')); } catch { schema = {}; }
  let input;
  try {
    input = collectInput(form, schema);
  } catch (err) {
    showRun(`<div class="notice bad"><strong>input</strong> · ${esc(err.message)}</div>`);
    return;
  }
  if (form.dataset.busy === '1') return;
  form.dataset.busy = '1';
  const btn = form.querySelector('button[type="submit"]');
  const label = btn?.textContent;
  if (btn) { btn.disabled = true; btn.textContent = 'running…'; }
  showRun('');
  try {
    const key = KEY || await demoKey();
    const res = await api('/v1/run', { method: 'POST', body: { endpoint: id, input }, key });
    showRun(`<div class="notice"><strong class="ok">ok</strong> · charged ${money(res.cost_micros)} · ${esc(res.elapsed_ms)}ms · <span class="mono">${esc(res.run_id)}</span>${res.idempotent_replay ? ' · replayed' : ''}</div>
      <pre class="json">${esc(JSON.stringify(res.output, null, 2))}</pre>`);
  } catch (err) {
    const d = err.data?.error || {};
    const code = d.code || `http_${err.status || 'error'}`;
    const notConfigured = code === 'provider_not_configured';
    const refunded = err.status === 422 || err.status === 500;
    const issues = Array.isArray(d.details?.issues) ? d.details.issues : null;
    showRun(`<div class="notice bad">
      <strong>${esc(code)}</strong> · ${esc(d.message || err.message)}
      ${notConfigured ? `<div class="small" style="margin-top:6px">Provider <strong>${esc(providerName)}</strong> has no credentials on this instance. This run was <strong>refunded</strong> — you were not charged.</div>`
        : refunded ? '<div class="small" style="margin-top:6px">Run failed and was refunded in full.</div>' : ''}
      ${issues ? `<ul class="small" style="margin:8px 0 0;padding-left:18px">${issues.map((i) => `<li><span class="mono">${esc(i.path || 'input')}</span> ${esc(i.message)}</li>`).join('')}</ul>` : ''}
      ${err.status === 402 ? '<div style="margin-top:10px"><button type="button" class="ghost" data-action="topup">Top up the demo account</button></div>' : ''}
      ${d.details && !issues ? `<pre class="json small">${esc(JSON.stringify(d.details, null, 2))}</pre>` : ''}
    </div>`);
  } finally {
    form.dataset.busy = '0';
    if (btn) { btn.disabled = false; btn.textContent = label || `Run · ${money(price_micros)}`; }
  }
}

// ------------------------------------------------------------------ browse
async function viewBrowse(mode, id, params) {
  const q = (params.get('q') || '').trim();
  const requestedPage = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1);
  const category = mode === 'category' ? id : (params.get('category') || '');
  const provider = mode === 'provider' ? id : (params.get('provider') || '');

  const query = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String((requestedPage - 1) * PAGE_SIZE) });
  if (q) query.set('q', q);
  if (category) query.set('category', category);
  if (provider) query.set('provider', provider);

  const [list, cats, provs, stats] = await Promise.all([
    api('/public/v1/endpoints?' + query.toString()),
    mode !== 'provider' ? cached('/public/v1/categories').catch(() => null) : Promise.resolve(null),
    cached('/public/v1/providers').catch(() => null),
    mode === 'marketplace' ? cached('/public/v1/stats').catch(() => null) : Promise.resolve(null),
  ]);

  const total = Number(list.total) || 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (requestedPage > pages) {
    const u = new URL(location.href);
    if (pages > 1) u.searchParams.set('page', String(pages)); else u.searchParams.delete('page');
    history.replaceState({}, '', u.pathname + u.search);
    return viewBrowse(mode, id, new URLSearchParams(u.search));
  }
  const page = Math.min(requestedPage, pages);
  const start = total === 0 ? 0 : list.offset + 1;
  const end = list.offset + list.items.length;

  const provItems = Array.isArray(provs?.items) ? provs.items : [];
  const catItems = Array.isArray(cats?.items) ? cats.items : [];
  const provMap = new Map(provItems.map((p) => [p.id, p]));
  const cat = catItems.find((c) => c.id === category) || null;
  const prov = provItems.find((p) => p.id === provider) || null;

  const base = mode === 'category' ? `/c/${enc(id)}` : mode === 'provider' ? `/p/${enc(provider)}` : '/';
  const filterState = { q, category: mode === 'category' ? undefined : category, provider: mode === 'provider' ? undefined : provider };
  const href = (over) => makeHref(base, { ...filterState, ...over });
  const chipHref = (catId) => mode === 'provider'
    ? href({ category: catId || undefined, page: undefined })
    : makeHref(catId ? `/c/${enc(catId)}` : '/', { q, provider });

  const placeholder = mode === 'provider' ? `Search ${prov?.name || provider}…` : 'Search by need or subject…';
  const search = `<form class="search" id="search" role="search">
    <label class="search-label" for="q">${mode === 'provider' ? 'Search this provider' : 'Look up a tool'}</label>
    <div class="search-field">
      <input id="q" type="text" name="q" value="${esc(q)}" placeholder="${esc(placeholder)}" autocomplete="off" />
      <button type="submit">Search</button>
    </div>
  </form>`;

  const providerFilter = mode !== 'provider' && provItems.length
    ? `<div class="filter-row">
        <label for="provider-filter">Provider</label>
        <select id="provider-filter">
          <option value="">All providers (${num(provItems.length)})</option>
          ${provItems.map((p) => `<option value="${esc(p.id)}" ${p.id === provider ? 'selected' : ''}>${esc(p.name)} (${num(p.endpoint_count)})</option>`).join('')}
        </select>
      </div>` : '';
  const controls = `<div class="desk${providerFilter ? '' : ' solo'}">${search}${providerFilter}</div>`;

  let header;
  if (mode === 'marketplace') {
    header = `<section class="hero${stats ? '' : ' solo'}">
      <div class="hero-copy">
        <div class="eyebrow">Self-hosted tool exchange</div>
        <h1>One key.<br/><em>Every tool.</em></h1>
        <p class="lede">A printed index of ${stats ? `${num(stats.endpoint_count)} priced` : 'priced'} tools for agents. Search by need, read the schema, and run it on one metered balance.</p>
        ${controls}
      </div>
      ${stats ? `<aside class="hero-tape" aria-label="Marketplace at a glance">
        <div class="tape-head"><span>Market tape</span><span class="tape-live"><i></i>current</span></div>
        <div class="stats">
          <div class="stat"><div class="n">${num(stats.endpoint_count)}</div><div class="l">endpoints</div></div>
          <div class="stat"><div class="n">${num(stats.provider_count)}</div><div class="l">providers</div></div>
          <div class="stat"><div class="n">${num(stats.category_count)}</div><div class="l">subjects</div></div>
          <div class="stat"><div class="n">${num(stats.free_endpoints)}</div><div class="l">free</div></div>
        </div>
        <div class="tape-note">${num(stats.runs_24h)} run${Number(stats.runs_24h) === 1 ? '' : 's'} / 24h · one balance · failed runs refunded</div>
      </aside>` : ''}
    </section>`;
  } else if (mode === 'category') {
    const count = cat?.endpoint_count ?? total;
    const catDesc = summary(cat?.description, 280);
    const catMore = descriptionMore(cat?.description, catDesc);
    header = `<header class="page-head">
      <div class="eyebrow"><a href="/">Marketplace</a> / subject</div>
      <h1 class="page-title">${esc(cat?.name || id)}</h1>
      <p class="lede">${esc(catDesc || 'Endpoints in this category.')}</p>
      <div class="mini-stats">
        <span class="mono">${num(count)}</span> <span class="muted">endpoints</span>
        <span class="muted">·</span>
        <span class="mono">${money(cat?.from_micros)}</span> <span class="muted">${money(cat?.from_micros) === 'free' ? 'to start' : 'from'}</span>
      </div>
      ${catMore ? `<details class="desc-more"><summary>Full description</summary><div class="desc-body">${esc(catMore)}</div></details>` : ''}
      ${controls}
    </header>`;
  } else {
    const badges = [configuredBadge(prov?.configured), prov?.docs_url ? external(prov.docs_url, 'provider docs') : ''].filter(Boolean).join(' ');
    const provDesc = summary(prov?.description, 280);
    const provMore = descriptionMore(prov?.description, provDesc);
    header = `<header class="page-head">
      <div class="eyebrow"><a href="/">Marketplace</a> / provider</div>
      <h1 class="page-title">${esc(prov?.name || provider)}</h1>
      <p class="lede">${esc(provDesc)}</p>
      ${badges ? `<div class="badge-row">${badges}</div>` : ''}
      <div class="mini-stats">
        <span class="mono">${num(prov?.endpoint_count ?? total)}</span> <span class="muted">endpoints</span>
        <span class="muted">·</span>
        <span class="mono">${money(prov?.from_micros)}</span> <span class="muted">${money(prov?.from_micros) === 'free' ? 'to start' : 'from'}</span>
      </div>
      ${provMore ? `<details class="desc-more"><summary>Full description</summary><div class="desc-body">${esc(provMore)}</div></details>` : ''}
      ${controls}
    </header>
    ${prov?.configured === false ? `<div class="notice warn"><strong>Provider not configured.</strong> Connector endpoints are listed, but their runs fail with <code>provider_not_configured</code> and are refunded.</div>` : ''}`;
  }

  const allCount = stats?.endpoint_count ?? (catItems.length ? catItems.reduce((a, c) => a + (Number(c.endpoint_count) || 0), 0) : total);
  const chip = (c) => `<a class="chip ${category === c.id ? 'on' : ''}" href="${esc(chipHref(c.id))}" data-href="${esc(chipHref(c.id))}">${esc(c.name)} <span class="muted">${num(c.endpoint_count)}</span></a>`;
  const catRow = (c) => `<a class="cat-row ${category === c.id ? 'on' : ''}" href="${esc(chipHref(c.id))}" data-href="${esc(chipHref(c.id))}"><span class="cat-name">${esc(c.name)}</span><span class="cat-leader" aria-hidden="true"></span><span class="cat-count">${num(c.endpoint_count)}</span></a>`;
  const mobileCats = catItems.slice(0, 7);
  if (category) {
    const activeCat = catItems.find((c) => c.id === category);
    if (activeCat && !mobileCats.some((c) => c.id === category)) mobileCats.push(activeCat);
  }
  const restChips = catItems.filter((c) => !mobileCats.some((t) => t.id === c.id));
  const indexCats = catItems.slice(0, 8);
  if (category) {
    const activeCat = catItems.find((c) => c.id === category);
    if (activeCat && !indexCats.some((c) => c.id === category)) indexCats.push(activeCat);
  }
  const restIndex = catItems.filter((c) => !indexCats.some((t) => t.id === c.id));
  const chips = mode === 'provider' || q ? '' : mode === 'category'
    ? `<details class="subjects subjects-fold"><summary>Browse other subjects (${num(catItems.length)})</summary>
      <div class="chips">${catItems.map(chip).join('')}</div>
    </details>`
    : `<section class="subjects" aria-labelledby="subjects-title">
    <div class="subjects-head"><h2 class="eyebrow" id="subjects-title">Subjects</h2><span class="small muted">${num(catItems.length)} categories</span></div>
    <div class="cat-index desktop-only">
      <a class="cat-row all ${!category ? 'on' : ''}" href="${esc(chipHref(''))}" data-href="${esc(chipHref(''))}"><span class="cat-name">All tools</span><span class="cat-leader" aria-hidden="true"></span><span class="cat-count">${num(allCount)}</span></a>
      ${indexCats.map(catRow).join('')}
    </div>
    <div class="chips mobile-only">
      <a class="chip ${!category ? 'on' : ''}" href="${esc(chipHref(''))}" data-href="${esc(chipHref(''))}">All <span class="muted">${num(allCount)}</span></a>
      ${mobileCats.map(chip).join('')}
    </div>
    ${catItems.length ? `<details class="subjects-more"><summary>All ${num(catItems.length)} subjects</summary>
      <div class="cat-index desktop-only">${restIndex.map(catRow).join('')}</div>
      <div class="chips mobile-only">${restChips.map(chip).join('')}</div>
    </details>` : ''}
  </section>`;

  const clearHref = href({ q: undefined, page: undefined });
  const resultsHead = `<div class="results-head">
    <div class="mono small">${total ? `${num(start)}–${num(end)} of <strong>${num(total)}</strong>` : '0 results'}${q ? ` for <span class="query">“${esc(q)}”</span>` : ''}${q ? ` · <a href="${esc(clearHref)}" data-href="${esc(clearHref)}">clear</a>` : ''}</div>
    <div class="small muted">${pages > 1 ? `page ${num(page)} / ${num(pages)}` : ''}</div>
  </div>`;

  const prev = page > 1 ? href({ page: page - 1 }) : null;
  const next = page < pages ? href({ page: page + 1 }) : null;
  const pagerBottom = pages > 1 ? `<nav class="pager bottom" aria-label="pagination bottom">
    ${prev ? `<a class="ghost-btn" href="${esc(prev)}" data-href="${esc(prev)}">← prev</a>` : '<span class="ghost-btn off" aria-disabled="true">← prev</span>'}
    <span class="mono small">page ${num(page)} / ${num(pages)}</span>
    ${next ? `<a class="ghost-btn" href="${esc(next)}" data-href="${esc(next)}">next →</a>` : '<span class="ghost-btn off" aria-disabled="true">next →</span>'}
    <form class="jump" id="jump">
      <label for="jumppage" class="small muted">page</label>
      <input id="jumppage" type="number" name="page" min="1" max="${pages}" value="${page}" inputmode="numeric" />
      <button class="ghost" type="submit">go</button>
    </form>
  </nav>` : '';

  const empty = `<div class="empty">
    <div class="eyebrow">No entry</div>
    <p class="empty-title">Nothing matches ${q ? `“${esc(q)}”` : 'those filters'}.</p>
    <p class="small muted">Try a shorter query, or clear the filters and browse the full index.</p>
    <a class="ghost-btn" href="/" data-href="/">Back to the full index</a>
  </div>`;

  if (mode === 'marketplace') setStatus(stats ? `${num(stats.endpoint_count)} endpoints · ${num(stats.provider_count)} providers` : `${num(total)} endpoints`);
  else setStatus(`${num(total)} endpoints`);

  return `${header}
    ${chips}
    <section class="results" aria-labelledby="results-title">
      <h2 class="sr-only" id="results-title">${q ? 'Search results' : 'Endpoints'}</h2>
      ${resultsHead}
      ${total ? `<div class="grid">${list.items.map((e, i) => card(e, provMap, start + i)).join('')}</div>` : empty}
    </section>
    ${pagerBottom}`;
}

// ------------------------------------------------------------------ endpoint
async function viewEndpoint(id) {
  const [e, provs] = await Promise.all([
    api('/public/v1/endpoints/' + enc(id)),
    cached('/public/v1/providers').catch(() => null),
  ]);
  const prov = Array.isArray(provs?.items) ? provs.items.find((p) => p.id === e.provider_id) : null;
  const providerName = prov?.name || e.provider?.name || e.provider_id;
  const configured = prov?.configured;
  const schema = e.input_schema && typeof e.input_schema === 'object' ? e.input_schema : {};
  const props = schema.properties && typeof schema.properties === 'object' ? schema.properties : {};
  const required = Array.isArray(schema.required) ? schema.required : [];
  const entries = Object.entries(props);
  const fields = entries.map(([k, v], i) => fieldHtml(i, k, v, required.includes(k))).join('');
  const sample = sampleInput(schema);
  const inputExample = JSON.stringify(sample.input);
  const sampleNote = sample.omitted ? `# ${sample.omitted} more input field${sample.omitted === 1 ? '' : 's'} omitted from this example\n` : '';
  const desc = summary(e.description, 320);
  const descMore = descriptionMore(e.description, desc);
  const origin = location.origin;

  setStatus(`${providerName} · ${priceLabel(e)}`);

  const sourceLink = external(e.source, 'upstream');
  const source = sourceLink ? ` · ${sourceLink}` : '';
  const req = e.request && typeof e.request === 'object' ? e.request : null;
  const notConfigured = configured !== false ? '' : (e.kind === 'http' || req)
    ? `<div class="notice warn"><strong>Provider not configured.</strong> This instance has no credentials for <strong>${esc(providerName)}</strong>. Runs fail with <code>provider_not_configured</code> and are <strong>refunded</strong>.</div>`
    : `<div class="notice warn"><strong>Provider not configured</strong> for connector calls. Connector runs would fail with <code>provider_not_configured</code> and are refunded; this endpoint is implemented natively and still runs on this instance.</div>`;

  return `<header class="page-head">
      <div class="eyebrow"><a href="/">Marketplace</a> / <a href="/p/${enc(e.provider_id)}">${esc(providerName)}</a> / <span class="mono">${esc(e.id)}</span></div>
      <h1 class="page-title">${esc(e.name)}</h1>
      <p class="lede">${esc(desc)}</p>
      <div class="badge-row">${kindBadge(e)} ${configuredBadge(configured)} <a class="small" href="/c/${enc(e.category)}">${esc(e.category)}</a>${source}</div>
      <div class="stats compact">
        <div class="stat"><div class="n mono">${priceLabel(e)}</div><div class="l">${esc(priceNote(e))}</div></div>
        <div class="stat"><div class="n">${num((Array.isArray(e.tags) ? e.tags : []).length)}</div><div class="l">${(Array.isArray(e.tags) ? e.tags : []).length === 1 ? 'tag' : 'tags'}</div></div>
        <div class="stat"><div class="n">${num(entries.length)}</div><div class="l">${entries.length === 1 ? 'input field' : 'input fields'}</div></div>
      </div>
      ${descMore ? `<details class="desc-more"><summary>Full description</summary><div class="desc-body">${esc(descMore)}</div></details>` : ''}
    </header>
    ${notConfigured}
    <div class="split endpoint-split">
      <div class="endpoint-main">
        <div class="panel">
          <div class="panel-head">
            <h2 class="panel-title">Run it</h2>
          </div>
          <form id="runform" data-endpoint="${esc(e.id)}" data-provider="${esc(providerName)}" data-price="${esc(e.price_micros)}" data-schema="${esc(encodeURIComponent(JSON.stringify(schema)))}">
            ${entries.length
              ? `<div class="fields">${fields}</div>`
              : '<div class="notice">No input required — this endpoint runs with an empty object.</div>'}
            <div class="row run-actions">
              <button type="submit" id="runbtn">Run · ${priceLabel(e)}</button>
              <span class="small muted">${KEY ? 'using your key' : 'using the shared demo key'}</span>
            </div>
          </form>
          <div id="runout" aria-live="polite"></div>
        </div>
        <div class="panel">
          <h2 class="panel-title">Call it</h2>
          <pre>${sampleNote}curl -s -X POST ${esc(origin)}/v1/run \\
  -H "Authorization: Bearer $KEY" \\
  -H 'content-type: application/json' \\
  -d '{"endpoint":"${esc(e.id)}","input":${esc(inputExample)}}'</pre>
        </div>
      </div>
      <div class="panel">
        <h2 class="panel-title">Input schema</h2>
        <pre class="json">${esc(JSON.stringify(schema, null, 2))}</pre>
      </div>
    </div>`;
}

// ------------------------------------------------------------------ runs
async function viewRuns() {
  const { items } = await api('/public/v1/runs?limit=60');
  setStatus('run log');
  return `<header class="page-head">
      <div class="eyebrow">Ledger / runs</div>
      <h1 class="page-title">Run log</h1>
      <p class="lede">Every metered call this instance has served. Inputs and outputs stay with their account.</p>
    </header>
    <div class="panel" style="margin-top:18px"><table class="table-stack">
      <thead><tr><th scope="col">run</th><th scope="col">endpoint</th><th scope="col">status</th><th scope="col">cost</th><th scope="col">ms</th><th scope="col">when</th></tr></thead>
      <tbody>${items.map((r) => `<tr>
        <td class="mono" data-label="run">${esc(r.id)}</td>
        <td data-label="endpoint"><a href="/e/${enc(r.endpoint_id)}">${esc(r.endpoint_id)}</a></td>
        <td data-label="status" class="${r.status === 'ok' ? 'ok' : r.status === 'error' ? 'err' : 'run'}">${esc(r.status)}</td>
        <td data-label="cost">${r.status === 'ok' ? money(r.cost_micros) : 'refunded'}</td>
        <td data-label="ms">${r.elapsed_ms ?? '–'}</td>
        <td data-label="when">${ago(r.created_at)}</td>
      </tr>`).join('') || '<tr class="empty-row"><td colspan="6" class="muted">no runs yet — run an endpoint from the marketplace</td></tr>'}</tbody>
    </table></div>`;
}

// ------------------------------------------------------------------ dashboard
async function viewDashboard() {
  const k = KEY || await demoKey();
  const [wallet, runs] = await Promise.all([api('/v1/wallet', { key: k }), api('/v1/runs?limit=25', { key: k })]);
  setStatus(KEY ? 'your account' : 'demo account');
  return `<header class="page-head">
      <div class="eyebrow">Account / ledger</div>
      <h1 class="page-title">Dashboard</h1>
      <p class="lede">${KEY ? 'Your account on this instance.' : 'You are looking at the shared demo account. Mint your own key below.'}</p>
    </header>
    <div class="split" style="margin-top:18px">
      <div class="panel">
        <h2 class="panel-title">Wallet</h2>
        <div class="passbook">
          <div class="balance-label">Available balance</div>
          <div class="balance">$${(wallet.balance_micros / 1e6).toFixed(4)}</div>
          <div class="balance-sub">held $${(wallet.held_micros / 1e6).toFixed(4)} · spent $${(wallet.spent_micros / 1e6).toFixed(4)}</div>
        </div>
        <dl class="kv">
          <dt>account</dt><dd>${esc(wallet.account_id)}</dd>
          <dt>key prefix</dt><dd>${esc(wallet.key_prefix)}…</dd>
        </dl>
        <div class="row" style="margin-top:16px">
          <button class="ghost" type="button" data-action="topup">Top up demo $1</button>
          <button class="ghost" type="button" data-action="forget">Use demo key</button>
        </div>
      </div>
      <div class="panel">
        <h2 class="panel-title">Mint your own key</h2>
        <form id="mint">
          <div class="field"><label for="mint-email">email</label><input id="mint-email" type="email" name="email" placeholder="you@example.com" /></div>
          <button type="submit">Create key</button>
        </form>
        <div id="minted"></div>
        <div class="notice">Keys are hashed at rest and shown once. New keys start with a $0.50 trial balance.</div>
      </div>
    </div>
    <h2>Recent runs</h2>
    <div class="panel"><table class="table-stack">
      <thead><tr><th scope="col">run</th><th scope="col">endpoint</th><th scope="col">status</th><th scope="col">cost</th><th scope="col">when</th></tr></thead>
      <tbody>${runs.items.map((r) => `<tr><td class="mono" data-label="run">${esc(r.id)}</td><td data-label="endpoint"><a href="/e/${enc(r.endpoint_id)}">${esc(r.endpoint_id)}</a></td>
        <td data-label="status" class="${r.status === 'ok' ? 'ok' : 'err'}">${esc(r.status)}</td><td data-label="cost">${r.status === 'ok' ? money(r.cost_micros) : 'refunded'}</td><td data-label="when">${ago(r.created_at)}</td></tr>`).join('')
        || '<tr class="empty-row"><td colspan="5" class="muted">no runs yet</td></tr>'}</tbody>
    </table></div>`;
}

// ------------------------------------------------------------------ MCP directory
function mcpConnectText(entry) {
  const c = entry.connect && typeof entry.connect === 'object' ? entry.connect : {};
  const lines = [];
  if (typeof c.url === 'string' && c.url) lines.push(`url: ${c.url}`);
  if (c.headers && typeof c.headers === 'object') {
    for (const [name, value] of Object.entries(c.headers)) lines.push(`header ${name}: ${value}`);
  }
  if (typeof c.command === 'string' && c.command) {
    const args = Array.isArray(c.args) ? c.args.map((a) => (/[\s"]/.test(String(a)) ? JSON.stringify(String(a)) : String(a))).join(' ') : '';
    lines.push(`command: ${c.command}${args ? ` ${args}` : ''}`);
    if (c.env && typeof c.env === 'object') {
      for (const [name, value] of Object.entries(c.env)) lines.push(`env ${name}=${value}`);
    }
  }
  if (!lines.length && c.managed_by) lines.push(`managed by ${c.managed_by}`);
  if (c.note) lines.push(`# ${c.note}`);
  return lines.join('\n') || 'managed by OpenBot';
}

function mcpTools(entry) {
  const items = entry.tools.map((t) => `<li><code>${esc(t.name)}</code><span>${esc(t.purpose)}</span></li>`).join('');
  const list = `<ul class="mcp-tools">${items}</ul>`;
  if (entry.tools.length <= 8) return list;
  return `<details class="mcp-tools-wrap"><summary>${num(entry.tools.length)} tools</summary>${list}</details>`;
}

async function viewMcp() {
  const { items } = await api('/public/v1/mcp-servers');
  const publicCount = items.filter((s) => s.visibility === 'public').length;
  const localCount = items.length - publicCount;
  setStatus(`${num(items.length)} MCP servers`);

  const cards = items.map((s, i) => {
    const n = String(i + 1).padStart(2, '0');
    const vis = s.visibility === 'public'
      ? '<span class="badge good">public</span>'
      : '<span class="badge warn">local</span>';
    const transport = `<span class="badge conn">${esc(s.transport)}</span>`;
    const links = [
      external(s.docs_url, 'docs'),
      external(s.source_repo, 'source'),
    ].filter(Boolean).join(' ');
    return `<section class="panel mcp-entry">
      <div class="mcp-no" aria-hidden="true">${n}</div>
      <div class="mcp-head">
        <div class="mcp-title">
          <h2 class="mcp-name">${esc(s.name)}</h2>
          <div class="mono small muted">${esc(s.id)}</div>
        </div>
        <div class="badge-row">${vis} ${transport}</div>
      </div>
      <p class="muted small mcp-desc">${esc(s.description)}</p>
      <div class="split">
        <div>
          <h3 class="mcp-h">Tools (${num(s.tools.length)})</h3>
          ${mcpTools(s)}
        </div>
        <div>
          <h3 class="mcp-h">Connect</h3>
          <pre class="small">${esc(mcpConnectText(s))}</pre>
          <div class="row mcp-links">
            <span class="small muted">auth: ${esc(s.auth)}</span>
            ${links}
          </div>
        </div>
      </div>
    </section>`;
  }).join('');

  return `<header class="page-head">
    <div class="eyebrow">Directory / MCP</div>
    <h1 class="page-title">MCP servers</h1>
    <p class="lede">Servers that give an agent tools. Public entries can be reached from here; local entries run only on this host and are listed for discovery. Priced HTTP endpoints live in the <a href="/">marketplace</a>.</p>
    <div class="stats compact">
      <div class="stat"><div class="n">${num(items.length)}</div><div class="l">servers</div></div>
      <div class="stat"><div class="n">${num(publicCount)}</div><div class="l">public</div></div>
      <div class="stat"><div class="n">${num(localCount)}</div><div class="l">local</div></div>
    </div>
  </header>
  ${cards || '<div class="panel empty"><p>No MCP servers listed.</p></div>'}`;
}

// ------------------------------------------------------------------ docs
async function viewDocs() {
  setStatus('docs');
  const o = location.origin;
  return `<header class="page-head">
      <div class="eyebrow">Manual / REST + MCP</div>
      <h1 class="page-title">Docs</h1>
      <p class="lede">Three calls, one key. Discover, inspect, run — over REST, or as MCP tools in any harness. The web UI uses the same public API.</p>
    </header>
    <div class="panel" style="margin-top:18px">
      <h2 class="panel-title">1. Get a key</h2>
      <pre>curl -s -X POST ${esc(o)}/v1/keys -H 'content-type: application/json' -d '{"email":"you@example.com"}'</pre>
    </div>
    <div class="panel">
      <h2 class="panel-title">2. Discover, inspect, run</h2>
      <pre>KEY=ok_...

curl -s -X POST ${esc(o)}/v1/discover -H "Authorization: Bearer $KEY" \\
  -H 'content-type: application/json' -d '{"query":"page metadata"}'

curl -s -X POST ${esc(o)}/v1/inspect -H "Authorization: Bearer $KEY" \\
  -H 'content-type: application/json' -d '{"endpoint":"webgraph--page_meta"}'

curl -s -X POST ${esc(o)}/v1/run -H "Authorization: Bearer $KEY" \\
  -H 'idempotency-key: demo-1' -H 'content-type: application/json' \\
  -d '{"endpoint":"webgraph--page_meta","input":{"url":"https://example.com"}}'</pre>
    </div>
    <div class="panel">
      <h2 class="panel-title">3. Browse the catalog without a key</h2>
      <p class="small muted" style="margin:0 0 10px">Server-side search and pagination; the UI never requests more than 60 items per response and renders 30 cards at a time.</p>
      <pre>curl -s '${esc(o)}/public/v1/endpoints?q=page&limit=30&offset=0'
curl -s '${esc(o)}/public/v1/endpoints?category=web&provider=webgraph&limit=30'
curl -s '${esc(o)}/public/v1/endpoints/webgraph--page_meta'
curl -s '${esc(o)}/public/v1/providers'
curl -s '${esc(o)}/public/v1/categories'</pre>
    </div>
    <div class="panel">
      <h2 class="panel-title">4. Wire it into a harness (MCP)</h2>
      <p class="small muted" style="margin:0 0 10px">stdio MCP server, five tools: <code>discover</code>, <code>inspect</code>, <code>run</code>, <code>wallet</code>, <code>runs</code>.</p>
      <pre>{
  "mcpServers": {
    "openoid": {
      "command": "node",
      "args": ["/path/to/openoid/src/mcp.mjs"],
      "env": { "OPENOID_API_KEY": "ok_..." }
    }
  }
}</pre>
      <p class="small muted" style="margin:10px 0 0">Machine-readable surface: <a href="/llms.txt">/llms.txt</a> · <a href="/openapi.json">/openapi.json</a> · <a href="/SKILL.md">/SKILL.md</a> · <a href="/mcp">MCP directory</a></p>
    </div>
    <div class="panel">
      <h2 class="panel-title">How metering works</h2>
      <ul class="small muted" style="margin:0;padding-left:18px;line-height:1.9">
        <li>The price is debited before the handler runs, and refunded in full if it fails.</li>
        <li><code>Idempotency-Key</code> makes a retry return the original run instead of billing twice.</li>
        <li>Inputs are validated against each endpoint's JSON Schema before execution.</li>
        <li>URL-fetching endpoints refuse private, loopback, link-local and metadata addresses.</li>
        <li>A connector endpoint whose provider has no credentials returns <code>provider_not_configured</code>; that run is refunded.</li>
      </ul>
    </div>`;
}

// ------------------------------------------------------------------ router
async function render() {
  const seq = ++renderSeq;
  const params = new URLSearchParams(location.search);
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const m = /^\/([epc])\/(.+)$/.exec(path);
  try {
    let html;
    if (m) {
      const id = decodeURIComponent(m[2]);
      if (m[1] === 'e') { nav('home'); html = await viewEndpoint(id); }
      else if (m[1] === 'p') { nav('home'); html = await viewBrowse('provider', id, params); }
      else { nav('home'); html = await viewBrowse('category', id, params); }
    } else if (path === '/') {
      nav('home');
      html = await viewBrowse('marketplace', '', params);
    } else if (path === '/mcp') {
      nav('mcp');
      html = await viewMcp();
    } else if (path === '/runs') {
      nav('runs');
      html = await viewRuns();
    } else if (path === '/dashboard') {
      nav('dashboard');
      html = await viewDashboard();
    } else if (path === '/docs') {
      nav('docs');
      html = await viewDocs();
    } else {
      nav('');
      setStatus('not found', 'error');
      html = `<div class="empty page-empty">
        <div class="eyebrow">Error / 404</div>
        <h1 class="empty-title">Not in the index.</h1>
        <p class="small muted">No such page. Search the marketplace, open the MCP directory, or read the manual.</p>
        <div class="row">
          <a class="ghost-btn" href="/">Back to the marketplace</a>
          <a class="ghost-btn" href="/mcp">MCP directory</a>
          <a class="ghost-btn" href="/docs">Docs</a>
        </div>
      </div>`;
    }
    if (seq !== renderSeq) return;
    app.innerHTML = html;
    window.scrollTo(0, 0);
  } catch (err) {
    if (seq !== renderSeq) return;
    setStatus('error', 'error');
    app.innerHTML = `<div class="notice bad"><strong>${esc(err.status || 'error')}</strong> · ${esc(err.message)}${err.status === 404 ? ' — <a href="/">back to the marketplace</a>' : ''}</div>`;
  }
}

function navigate(href) {
  const target = new URL(href, location.origin);
  if (target.pathname + target.search === location.pathname + location.search) { render(); return; }
  history.pushState({}, '', href);
  render();
}

function flashError(err) {
  const box = document.createElement('div');
  box.className = 'notice bad';
  box.textContent = err?.data?.error?.message || err?.message || 'request failed';
  app.prepend(box);
}

async function doAction(btn) {
  const action = btn.dataset.action;
  try {
    if (action === 'topup') {
      await api('/api/demo/topup', { method: 'POST' });
      DEMO = null;
      if (document.getElementById('runout')) showRun('<div class="notice">Demo account topped up — run it again.</div>');
      else render();
    } else if (action === 'forget') {
      localStorage.removeItem('openoid_key');
      KEY = null;
      render();
    }
  } catch (err) {
    flashError(err);
  }
}

document.addEventListener('click', (ev) => {
  const navEl = ev.target.closest('[data-href]');
  if (navEl) { ev.preventDefault(); navigate(navEl.dataset.href); return; }
  const actionEl = ev.target.closest('[data-action]');
  if (actionEl) { ev.preventDefault(); doAction(actionEl); return; }
  const a = ev.target.closest('a');
  if (!a || a.target || a.hasAttribute('download')) return;
  if (a.origin !== location.origin) return;
  if (/^\/(api|v1|public)\//.test(a.pathname)) return;
  if (/\.(txt|json|md)$/.test(a.pathname)) return;
  ev.preventDefault();
  navigate(a.pathname + a.search);
});

document.addEventListener('change', (ev) => {
  if (ev.target.id !== 'provider-filter') return;
  const u = new URL(location.href);
  if (ev.target.value) u.searchParams.set('provider', ev.target.value);
  else u.searchParams.delete('provider');
  u.searchParams.delete('page');
  navigate(u.pathname + u.search);
});

document.addEventListener('submit', (ev) => {
  const f = ev.target;
  if (!(f instanceof HTMLFormElement)) return;
  if (f.id === 'search') {
    ev.preventDefault();
    const q = String(new FormData(f).get('q') || '').trim();
    const u = new URL(location.href);
    if (q) u.searchParams.set('q', q); else u.searchParams.delete('q');
    u.searchParams.delete('page');
    navigate(u.pathname + u.search);
  } else if (f.id === 'jump') {
    ev.preventDefault();
    const field = f.querySelector('input[name="page"]');
    const max = Math.max(1, Number(field?.max) || 1);
    const raw = Number.parseInt(new FormData(f).get('page'), 10);
    const p = Math.min(Math.max(1, Number.isFinite(raw) ? raw : 1), max);
    const u = new URL(location.href);
    if (p > 1) u.searchParams.set('page', String(p)); else u.searchParams.delete('page');
    navigate(u.pathname + u.search);
  } else if (f.id === 'mint') {
    ev.preventDefault();
    const email = String(new FormData(f).get('email') || '').trim() || undefined;
    api('/v1/keys', { method: 'POST', body: { email } }).then((created) => {
      localStorage.setItem('openoid_key', created.api_key);
      KEY = created.api_key;
      const box = document.getElementById('minted');
      if (box) box.innerHTML = `<div class="notice"><strong class="mono">${esc(created.api_key)}</strong><br/>stored in this browser. Trial balance $${(created.trial_micros / 1e6).toFixed(2)}.</div>`;
      setStatus('your account');
    }).catch((err) => {
      const box = document.getElementById('minted');
      if (box) box.innerHTML = `<div class="notice bad">${esc(err.data?.error?.message || err.message)}</div>`;
    });
  } else if (f.id === 'runform') {
    ev.preventDefault();
    runForm(f);
  }
});

window.addEventListener('popstate', render);
document.getElementById('foot').textContent = location.host;
render();
