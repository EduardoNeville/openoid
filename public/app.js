// Openoid web UI, plain ES module, no build step.
// Every list is filtered and paginated on the server: the DOM holds at most
// PAGE_SIZE cards no matter how large the catalog grows. Nested quotes and
// API strings always go through esc(); the catalog is untrusted input.
const app = document.getElementById('app');
const statusText = document.getElementById('status-text');
const statusEl = document.querySelector('.status');
const themeBtn = document.getElementById('theme-toggle');
// One canonical origin for any copy a visitor pastes into a shell. Never
// location.origin: behind the tunnel that is the proxy's own address.
const PUBLIC_URL = 'https://openoid.eduardoneville.com';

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
  if (micros === null || micros === undefined || micros === '' || !Number.isFinite(Number(micros))) return '-';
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

// Catalog descriptions arrive as raw markdown. Keep the printed register
// readable: strip heading and list markers, show the first paragraph, and put
// the full text behind a disclosure when it is long.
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

let KEY = localStorage.getItem('openoid_key') || null;
// Identity is only needed to publish. null means signed out, not an error.
let ME = null;
let meLoaded = false;
let NEW_KEY = null; // the one-time key shown right after registration
let renderSeq = 0;
// The last rendered catalog total, so only a real change earns the count tick.
let lastTotal = null;
// The last path that rendered, so only a real route change earns the transition.
let lastPath = null;

async function api(path, { method = 'GET', body, key, idem } = {}) {
  const headers = {};
  // Cookie-authenticated mutations must announce JSON or the server refuses
  // them, so every non-GET carries the header, body or not.
  if (body !== undefined || method !== 'GET') headers['content-type'] = 'application/json';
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

// A failed session read, 401 included, is simply anonymous: the catalog never
// needs an identity, and the signed-out view is the safe one.
async function loadMe() {
  if (meLoaded) return ME;
  meLoaded = true;
  try { ME = await api('/v1/me'); } catch { ME = null; }
  return ME;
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
  paintAccountLink();
}

// The header carries a Sign in link on every page; once a session exists it
// reads Account instead, so the entry point is never hidden in the footer.
function paintAccountLink() {
  const el = document.getElementById('acct-link');
  if (!el) return;
  el.textContent = ME ? 'Account' : 'Sign in';
  el.dataset.signedIn = ME ? '1' : '0';
}

function makeHref(base, v = {}) {
  const u = new URLSearchParams();
  if (v.q) u.set('q', v.q);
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
  const req = e.request && typeof e.request === 'object' ? e.request : null;
  return `<article class="card" style="--i:${Math.min((index || 1) - 1, 15)}">
    <div class="card-no" aria-hidden="true">${String(index).padStart(3, '0')}</div>
    <div class="card-body">
      <h3><a href="/e/${enc(e.id)}" title="${esc(summary(e.description, 220) || e.name)}">${esc(e.name)}</a></h3>
      <div class="card-meta">
        ${req ? `<span class="path">${esc(req.method || 'GET')} ${esc(req.path || '')}</span>` : '<span class="path">native</span>'}
        <a class="provider" href="/p/${enc(e.provider_id)}">${esc(p?.name || e.provider_id)}</a>
        <span class="sep" aria-hidden="true">·</span>
        <a class="cat-link" href="/c/${enc(e.category)}">${esc(e.category)}</a>
      </div>
    </div>
    <div class="card-aside">
      <span class="price ${priceLabel(e) === 'free' ? 'free' : ''}" title="what the provider charges you">${priceLabel(e)}</span>
      ${priceLabel(e) === 'free' ? '' : '<span class="small">provider price</span>'}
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
    const res = await api('/v1/run', { method: 'POST', body: { endpoint: id, input } });
    showRun(`<div class="notice"><strong class="ok">ok</strong> · ${esc(res.elapsed_ms)}ms · <span class="mono">${esc(res.run_id)}</span>${res.idempotent_replay ? ' · replayed' : ''}</div>
      <pre class="json">${esc(JSON.stringify(res.output, null, 2))}</pre>`);
  } catch (err) {
    const d = err.data?.error || {};
    const code = d.code || `http_${err.status || 'error'}`;
    const notConfigured = code === 'provider_not_configured';
    const failed = err.status === 422 || err.status === 500;
    const issues = Array.isArray(d.details?.issues) ? d.details.issues : null;
    showRun(`<div class="notice bad">
      <strong>${esc(code)}</strong> · ${esc(d.message || err.message)}
      ${err.status === 401 ? '<div class="small" style="margin-top:6px">A free key from the <a href="/docs">docs</a> opens the paid endpoints; the free ones run without one.</div>' : ''}
      ${notConfigured ? `<div class="small" style="margin-top:6px">Provider <strong>${esc(providerName)}</strong> has no credentials on this instance, so the run did not happen.</div>`
        : failed ? '<div class="small" style="margin-top:6px">The run failed and returned nothing.</div>' : ''}
      ${issues ? `<ul class="small" style="margin:8px 0 0;padding-left:18px">${issues.map((i) => `<li><span class="mono">${esc(i.path || 'input')}</span> ${esc(i.message)}</li>`).join('')}</ul>` : ''}
      ${d.details && !issues ? `<pre class="json small">${esc(JSON.stringify(d.details, null, 2))}</pre>` : ''}
    </div>`);
  } finally {
    form.dataset.busy = '0';
    if (btn) { btn.disabled = false; btn.textContent = label; }
  }
}

// ------------------------------------------------------------------ landing
// The catalog is the product, but a stranger needs the statement first: one claim,
// one sentence, two ways in, and the three figures that prove the catalog is real.
const landing = (search, figures = {}) => `<section class="landing" aria-labelledby="landing-title">
  <div class="hero">
    <div class="hero-copy">
      <p class="eyebrow">Open source · hosted for you · MIT licensed</p>
      <h1 id="landing-title">The open-source marketplace for MCP servers.</h1>
      <p class="landing-statement">Publish an MCP server and we host it, so anyone with a key can call your tools. Free to use, and you bring your own provider key only where a tool needs the provider's own account.</p>
      <div class="landing-cta">
        <a class="landing-btn primary" href="#catalog">Browse the catalog</a>
        <a class="landing-btn" href="/publish">Publish your server</a>
      </div>
    </div>
    <aside class="hero-panel" aria-label="The catalog at a glance">
      <div class="hero-stats">
        <div class="stat"><span class="n">${num(figures.endpoints ?? 0)}</span><span class="l">endpoints</span></div>
        <div class="stat"><span class="n">${num(figures.providers ?? 0)}</span><span class="l">providers</span></div>
        <div class="stat"><span class="n">${figures.free === null || figures.free === undefined ? '—' : num(figures.free)}</span><span class="l">free to run</span></div>
      </div>
      <ul class="hero-facts">
        <li>One key for every provider</li>
        <li>MCP over stdio, REST without an SDK</li>
        <li>Every run recorded, nothing charged</li>
      </ul>
      <p class="hero-note">Live from <code>/public/v1/stats</code> · no key to browse</p>
    </aside>
  </div>
  ${search}
</section>`;

// ------------------------------------------------------------------ browse
async function viewBrowse(mode, id, params) {
  const q = (params.get('q') || '').trim();
  const requestedPage = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1);
  const category = mode === 'category' ? id : '';
  const provider = mode === 'provider' ? id : '';

  const query = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String((requestedPage - 1) * PAGE_SIZE) });
  if (q) query.set('q', q);
  if (category) query.set('category', category);
  if (provider) query.set('provider', provider);

  const [list, cats, provs, figures] = await Promise.all([
    api('/public/v1/endpoints?' + query.toString()),
    category ? cached('/public/v1/categories').catch(() => null) : Promise.resolve(null),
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

  // Same strings entityMeta() renders server-side for /p/:id and /c/:id.
  if (mode === 'provider' && prov) {
    loadedPage = [clipped(`${prov.name} · Openoid`, 60), clipped(prov.description || `${prov.endpoint_count ?? total} endpoints from ${prov.name} in the Openoid catalog.`, 155)];
  } else if (mode === 'category' && cat) {
    loadedPage = [clipped(`${cat.name} · Openoid`, 60), clipped(cat.description || `${cat.endpoint_count ?? total} endpoints in ${cat.name}.`, 155)];
  }

  const base = mode === 'category' ? `/c/${enc(id)}` : mode === 'provider' ? `/p/${enc(provider)}` : '/';
  const href = (over) => makeHref(base, { q, ...over });

  const placeholder = mode === 'provider' ? `Search ${prov?.name || provider}…` : 'Search by need or subject…';
  const search = `<div class="desk">
    <form class="search" id="search" role="search">
      <label class="search-label" for="q">${mode === 'provider' ? 'Search this provider' : 'Look up a tool'}</label>
      <div class="search-field">
        <input id="q" type="text" name="q" value="${esc(q)}" placeholder="${esc(placeholder)}" autocomplete="off" />
        <button type="submit">Search</button>
      </div>
    </form>
  </div>`;

  let header;
  if (mode === 'marketplace') {
    header = landing(search, {
      endpoints: Number(figures?.endpoint_count) || total,
      providers: Number(figures?.provider_count) || provItems.length,
      free: figures?.free_endpoints,
    });
  } else if (mode === 'category') {
    const count = cat?.endpoint_count ?? total;
    const catDesc = summary(cat?.description, 280);
    const catMore = descriptionMore(cat?.description, catDesc);
    const chipHref = (catId) => makeHref(catId ? `/c/${enc(catId)}` : '/', { q });
    const chip = (c) => `<a class="chip ${category === c.id ? 'on' : ''}" href="${esc(chipHref(c.id))}" data-href="${esc(chipHref(c.id))}">${esc(c.name)} <span class="muted">${num(c.endpoint_count)}</span></a>`;
    header = `<header class="page-head">
      <div class="eyebrow"><a href="/">Catalog</a> / subject</div>
      <h1 class="page-title">${esc(cat?.name || id)}</h1>
      <p class="lede">${esc(catDesc || 'Endpoints in this category.')}</p>
      <div class="mini-stats">
        <span class="mono">${num(count)}</span> <span class="muted">endpoints</span>
        <span class="muted">·</span>
        <span class="mono">${money(cat?.from_micros)}</span> <span class="muted">${money(cat?.from_micros) === 'free' ? 'free to run' : 'from the provider'}</span>
      </div>
      ${catMore ? `<details class="desc-more"><summary>Full description</summary><div class="desc-body">${esc(catMore)}</div></details>` : ''}
      ${search}
      ${catItems.length > 1 ? `<details class="subjects subjects-fold"><summary>Browse other subjects (${num(catItems.length)})</summary>
        <div class="chips">${catItems.map(chip).join('')}</div>
      </details>` : ''}
    </header>`;
  } else {
    const badges = [configuredBadge(prov?.connector ? prov?.configured : null), prov?.docs_url ? external(prov.docs_url, 'provider docs') : ''].filter(Boolean).join(' ');
    const provDesc = summary(prov?.description, 280);
    const provMore = descriptionMore(prov?.description, provDesc);
    header = `<header class="page-head">
      <div class="eyebrow"><a href="/">Catalog</a> / provider</div>
      <h1 class="page-title">${esc(prov?.name || provider)}</h1>
      <p class="lede">${esc(provDesc)}</p>
      ${badges ? `<div class="badge-row">${badges}</div>` : ''}
      <div class="mini-stats">
        <span class="mono">${num(prov?.endpoint_count ?? total)}</span> <span class="muted">endpoints</span>
        <span class="muted">·</span>
        <span class="mono">${money(prov?.from_micros)}</span> <span class="muted">${money(prov?.from_micros) === 'free' ? 'free to run' : 'from the provider'}</span>
      </div>
      ${provMore ? `<details class="desc-more"><summary>Full description</summary><div class="desc-body">${esc(provMore)}</div></details>` : ''}
      ${search}
    </header>
    ${prov?.configured === false ? '<div class="notice warn"><strong>Provider not configured.</strong> Connector endpoints are listed, but their runs fail with <code>provider_not_configured</code> and return nothing.</div>' : ''}`;
  }

  const clearHref = href({ q: undefined, page: undefined });
  // The tick is on the number only, and only when it differs from the previous
  // render: the first paint and a page-2 navigation stay still.
  const tick = lastTotal !== null && lastTotal !== total ? ' data-tick=""' : '';
  const resultsHead = `<div class="results-head">
    <div class="mono small">${total ? `${num(start)}–${num(end)} of <strong${tick}>${num(total)}</strong>` : `<strong${tick}>0</strong> results`}${q ? ` for <span class="query">“${esc(q)}”</span>` : ''}${q ? ` · <a href="${esc(clearHref)}" data-href="${esc(clearHref)}">clear</a>` : ''}</div>
    <div class="small muted">${pages > 1 ? `page ${num(page)} / ${num(pages)}` : ''}</div>
  </div>`;

  // The wire is gone: forty provider names drifting between the results head and the
  // first row read as a second header, and the hero panel already states the count.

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

  // The dot is the registry's health, so a filtered view says how many it found
  // rather than claiming the catalog just shrank to zero.
  setStatus(q || category || provider ? `${num(total)} found` : `${num(total)} endpoints`);
  // After the string is built, so this render's tick compares against the previous one.
  lastTotal = total;

  return `${header}
    <section class="results" id="catalog" aria-labelledby="results-title">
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
  // Same string entityMeta() renders server-side for /e/:id.
  loadedPage = [clipped(`${e.name} · ${e.provider_id} · Openoid`, 60), clipped(e.description, 155)];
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
  const origin = PUBLIC_URL;

  setStatus(`${providerName} · ${priceLabel(e)}`);

  const sourceLink = external(e.source, 'upstream');
  const source = sourceLink ? ` · ${sourceLink}` : '';
  const req = e.request && typeof e.request === 'object' ? e.request : null;
  const notConfigured = configured !== false || !(e.kind === 'http' || req) ? ''
    : `<div class="notice warn"><strong>Provider not configured.</strong> This instance has no credentials for <strong>${esc(providerName)}</strong>. Runs fail with <code>provider_not_configured</code> and return nothing.</div>`;

  return `<header class="page-head">
      <div class="eyebrow"><a href="/">Catalog</a> / <a href="/p/${enc(e.provider_id)}">${esc(providerName)}</a> / <span class="mono">${esc(e.id)}</span></div>
      <h1 class="page-title">${esc(e.name)}</h1>
      <p class="lede">${esc(desc)}</p>
      <div class="badge-row">${kindBadge(e)} ${configuredBadge(e.kind === 'http' ? configured : null)} <a class="small" href="/c/${enc(e.category)}">${esc(e.category)}</a>${source}</div>
      <div class="stats compact">
        <div class="stat"><div class="n mono">${priceLabel(e)}</div><div class="l">the provider's price</div></div>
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
          <form id="runform" data-endpoint="${esc(e.id)}" data-provider="${esc(providerName)}" data-schema="${esc(encodeURIComponent(JSON.stringify(schema)))}">
            ${entries.length
              ? `<div class="fields">${fields}</div>`
              : '<div class="notice">No input required: this endpoint runs with an empty object.</div>'}
            <div class="row run-actions">
              <button type="submit" id="runbtn">Run · ${priceLabel(e)}</button>
              <span class="small muted">${KEY ? 'using your key' : 'no key: the free endpoints run anonymously'}</span>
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

// ------------------------------------------------------------------ docs
async function viewDocs() {
  setStatus('docs');
  const o = PUBLIC_URL;
  return `<header class="page-head">
      <div class="eyebrow">Manual / REST + MCP</div>
      <h1 class="page-title">Docs</h1>
      <p class="lede">One free key and three calls: discover, inspect, run. The same catalog is also an MCP server for any harness.</p>
    </header>
    <div class="panel">
      <h2 class="panel-title">1. Get a key</h2>
      <pre>curl -s -X POST ${esc(o)}/v1/keys -H 'content-type: application/json' -d '{"email":"you@example.com"}'</pre>
      <p class="small muted" style="margin:12px 0 0">The email is optional and the key is free: no password, no card. It is stored only as a hash, so copy it now, it is shown once.</p>
      <form id="mint" style="margin-top:14px">
        <div class="field"><label for="mint-email">email (optional)</label><input id="mint-email" type="email" name="email" autocomplete="email" placeholder="you@example.com" /></div>
        <button type="submit">Create a key</button>
      </form>
      <div id="minted" aria-live="polite"></div>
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
      <p class="small muted" style="margin:12px 0 0">Browsing the catalog needs no key at all: <code>curl -s '${esc(o)}/public/v1/endpoints?q=page&amp;limit=30'</code>.</p>
    </div>
    <div class="panel">
      <h2 class="panel-title">3. Wire it into a harness (MCP)</h2>
      <p class="small muted" style="margin:0 0 10px">The stdio server ships in the repository (<code>git clone https://github.com/EduardoNeville/openoid</code>), with four tools: <code>discover</code>, <code>inspect</code>, <code>run</code>, <code>runs</code>. The key comes from <code>OPENOID_API_KEY</code>.</p>
      <pre>{
  "mcpServers": {
    "openoid": {
      "command": "node",
      "args": ["/path/to/openoid/src/mcp.mjs"],
      "env": { "OPENOID_API_KEY": "ok_..." }
    }
  }
}</pre>
    </div>
    <div class="panel">
      <h2 class="panel-title">4. Status codes</h2>
      <table class="table-stack">
        <thead><tr><th scope="col">code</th><th scope="col">meaning</th></tr></thead>
        <tbody>
          <tr><td data-label="code">200</td><td data-label="meaning">the run id, the output and <code>elapsed_ms</code>; the catalog price is what the provider charges upstream</td></tr>
          <tr><td data-label="code">400</td><td data-label="meaning">the request or the input does not match the schema; <code>details.issues</code> names each field</td></tr>
          <tr><td data-label="code">401</td><td data-label="meaning">missing or unknown key on a keyed endpoint; mint one above, keys are free</td></tr>
          <tr><td data-label="code">404</td><td data-label="meaning">no such endpoint or route; browse the catalog for the ids that exist</td></tr>
          <tr><td data-label="code">410</td><td data-label="meaning">a page or route that has been removed for good; start again from the catalog</td></tr>
          <tr><td data-label="code">422</td><td data-label="meaning">the tool itself failed, or its provider has no credential on this instance; nothing was returned</td></tr>
          <tr><td data-label="code">429</td><td data-label="meaning">rate limited: 120 requests per minute per IP, 240 for <code>/public/</code>. Abuse quotas reset every 5 hours: 300 anonymous runs, 30 keys, 20 accounts, 40 sign-ins per IP.</td></tr>
        </tbody>
      </table>
    </div>
    <div class="panel">
      <h2 class="panel-title">5. Machine-readable surface</h2>
      <ul class="page-list">
        <li><a href="/llms.txt">/llms.txt</a>, the catalog summary written for a model reader.</li>
        <li><a href="/llms-full.txt">/llms-full.txt</a>, everything in one file: the summary, the skill, the FAQ.</li>
        <li><a href="/SKILL.md">/SKILL.md</a>, the skill file: when to call, which tools, what the answers look like.</li>
        <li><a href="/openapi.json">/openapi.json</a>, the REST surface as OpenAPI.</li>
      </ul>
    </div>`;
}

// ------------------------------------------------------------------ publish
// One contract with a publisher, and no step here may promise work we do not do.
function publishForm() {
  return `<div class="panel">
      <h2 class="panel-title">New submission</h2>
      <div id="publishout" aria-live="polite"></div>
      <form id="publishform">
        <div class="field"><label for="pub-name">server name <span class="req">required</span></label><input id="pub-name" type="text" name="name" maxlength="80" required /></div>
        <div class="field"><label for="pub-repo">repository url <span class="req">required</span></label><input id="pub-repo" type="url" name="repo_url" maxlength="300" required placeholder="https://github.com/you/your-server" /><div class="hint">https only.</div></div>
        <div class="field"><label for="pub-home">homepage url</label><input id="pub-home" type="url" name="homepage_url" maxlength="300" placeholder="https://your-server.example" /></div>
        <div class="field"><label for="pub-transport">transport</label><select id="pub-transport" name="transport"><option value="stdio">stdio</option><option value="http">http</option></select></div>
        <div class="field"><label for="pub-tools">tools, one per line <span class="req">required</span></label><textarea id="pub-tools" name="tools" rows="5" required placeholder='search_pages&#10;fetch_page'></textarea><div class="hint">One name per line, up to 20 tools, each up to 80 characters.</div></div>
        <div class="field check"><label for="pub-key"><input id="pub-key" type="checkbox" name="needs_provider_key" /> needs a provider key</label><div class="hint">Tick this if the server only works with a provider's own account.</div></div>
        <div class="field"><label for="pub-license">license <span class="req">required</span></label><input id="pub-license" type="text" name="license" maxlength="40" required placeholder="MIT" /></div>
        <div class="field"><label for="pub-notes">notes</label><textarea id="pub-notes" name="notes" rows="3" maxlength="2000"></textarea></div>
        <button type="submit">Submit for review</button>
      </form>
    </div>`;
}

async function viewPublish() {
  setStatus('publish');
  const me = await loadMe();
  const repo = 'https://github.com/EduardoNeville/openoid';
  const gate = `<div class="panel">
      <h2 class="panel-title">Step 1: a login is only needed to publish</h2>
      <ol class="steps">
        <li class="step"><span class="step-no">01</span><span class="step-name">Create an account</span><span class="step-line">Email and a password, free. Browsing the catalog and calling the MCP server never ask for one.</span></li>
        <li class="step"><span class="step-no">02</span><span class="step-name">Submit the server</span><span class="step-line">Name, repository, transport and tool list, on this page once you are signed in.</span></li>
        <li class="step"><span class="step-no">03</span><span class="step-name">We review and host it</span><span class="step-line">Reviewed by hand, then hosted here so every caller reaches its tools with one key.</span></li>
      </ol>
      <a class="landing-btn primary" href="/account">Create an account or sign in</a>
    </div>`;
  return `<header class="page-head">
      <div class="eyebrow">Contribute / publish</div>
      <h1 class="page-title">Publish your MCP server</h1>
      <p class="lede">Publishers bring the MCP servers; we review them, host them, and their tools become one key away. Publishing is free: there is no listing fee and no revenue share to negotiate.</p>
    </header>
    ${me ? publishForm() : gate}
    ${me ? `<ol class="steps">
      <li class="step"><span class="step-no">01</span><span class="step-name">Submit</span><span class="step-line">Send the name, the repository, the transport and the tool list. One form and a login is the whole gate.</span></li>
      <li class="step"><span class="step-no">02</span><span class="step-name">We review</span><span class="step-line">We check the transport, the tool list and how a harness authenticates, and ask for whatever is missing.</span></li>
      <li class="step"><span class="step-no">03</span><span class="step-name">We host it</span><span class="step-line">Once it is merged, the server is hosted here and every caller reaches its tools with one key.</span></li>
    </ol>` : ''}
    <div class="panel">
      <h2 class="panel-title">What we need from you</h2>
      <dl class="kv kv-prose">
        <dt>repository</dt><dd>where your server's source lives, plus a homepage URL if it has one</dd>
        <dt>transport</dt><dd><code>stdio</code> or <code>http</code>, and the command, URL or headers a harness needs to connect</dd>
        <dt>tools</dt><dd>each tool's name, one per line: that list is what callers search</dd>
        <dt>provider key</dt><dd>whether it only works with a provider's own account, so we can list it as BYOK rather than host-only</dd>
        <dt>license</dt><dd>the license your server ships under, and whether it may be hosted here</dd>
      </dl>
    </div>
    <div class="panel">
      <h2 class="panel-title">The written contract</h2>
      <ul class="page-list">
        <li><strong>Guide:</strong> <a href="${esc(repo)}/blob/main/docs/publish.md" target="_blank" rel="noopener noreferrer">docs/publish.md ↗</a> is the format a maintainer reviews against.</li>
        <li><strong>Repository:</strong> <a href="${esc(repo)}" target="_blank" rel="noopener noreferrer">EduardoNeville/openoid ↗</a> is MIT licensed; the catalog, the router and this UI live in it.</li>
      </ul>
    </div>`;
}

// ------------------------------------------------------------------ agents
// Written for the harness, not the human: an agent that lands here should be
// able to decide on one screen whether to call Openoid or write its own fetcher.
async function viewAgents() {
  setStatus('agents');
  const o = PUBLIC_URL;
  return `<header class="page-head">
      <div class="eyebrow">For agents / machine readers</div>
      <h1 class="page-title">Openoid for agents</h1>
      <p class="lede">Openoid is an open-source, hosted marketplace for MCP servers: thousands of tools behind hundreds of providers, many of them free to run, and a key that is free and anonymous. Call it when a task needs live web data instead of a fetcher you would have to write and maintain.</p>
    </header>
    <div class="panel">
      <h2 class="panel-title">Use it when</h2>
      <ul class="page-list">
        <li>The task needs third-party web data you do not already hold, and the environment has an MCP harness or can POST JSON.</li>
        <li>You would otherwise need several provider accounts and several auth styles for one job.</li>
        <li>You want the input schema and the provider's own price before spending anything.</li>
      </ul>
    </div>
    <div class="panel">
      <h2 class="panel-title">Write your own fetcher when</h2>
      <ul class="page-list">
        <li>There is one known public URL, no auth and no rate limit: a direct <code>fetch</code> has fewer moving parts than any gateway.</li>
        <li>You need a binary or a streaming response, or the data must never leave your own network.</li>
      </ul>
    </div>
    <div class="panel">
      <h2 class="panel-title">MCP config</h2>
      <p class="small muted" style="margin:0 0 10px">The stdio server ships in the repository: <code>git clone https://github.com/EduardoNeville/openoid</code>, then point a harness at <code>src/mcp.mjs</code>. Four tools: <code>discover</code>, <code>inspect</code>, <code>run</code>, <code>runs</code>.</p>
      <pre>{
  "mcpServers": {
    "openoid": {
      "command": "node",
      "args": ["/path/to/openoid/src/mcp.mjs"],
      "env": { "OPENOID_API_KEY": "ok_..." }
    }
  }
}</pre>
    </div>
    <div class="panel">
      <h2 class="panel-title">REST endpoints</h2>
      <pre>POST ${esc(o)}/v1/keys      {"email":"you@example.com"}  → api_key
POST ${esc(o)}/v1/discover  {"query":"page metadata"}
POST ${esc(o)}/v1/inspect   {"endpoint":"webgraph--page_meta"}
POST ${esc(o)}/v1/run       {"endpoint":"webgraph--page_meta","input":{"url":"https://example.com"}}

GET  ${esc(o)}/public/v1/endpoints?q=page&amp;limit=30   # no key needed
GET  ${esc(o)}/public/v1/providers
GET  ${esc(o)}/public/v1/stats</pre>
    </div>
    <div class="panel">
      <h2 class="panel-title">Machine-readable surface</h2>
      <ul class="page-list">
        <li><a href="/llms.txt">/llms.txt</a>, the catalog summary written for a model reader.</li>
        <li><a href="/llms-full.txt">/llms-full.txt</a>, everything in one file: the summary, the skill, the FAQ.</li>
        <li><a href="/SKILL.md">/SKILL.md</a>, the skill file: when to call, which tools, what the answers look like.</li>
        <li><a href="/openapi.json">/openapi.json</a>, the REST surface as OpenAPI.</li>
        <li><a href="/docs">/docs</a>, the same calls for a human reader.</li>
      </ul>
    </div>`;
}

// ------------------------------------------------------------------ about
async function viewAbout() {
  setStatus('about');
  const repo = 'https://github.com/EduardoNeville/openoid';
  return `<header class="page-head">
      <div class="eyebrow">Colophon / about</div>
      <h1 class="page-title">An open marketplace, hosted</h1>
      <p class="lede">Openoid is an open-source marketplace for MCP servers, run in public and free to use.</p>
    </header>
    <div class="panel">
      <h2 class="panel-title">Who runs it</h2>
      <div class="prose">
        <p>Openoid is run by its maintainers and contributors on <a href="${esc(repo)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>. A maintainer reviews every submission before it is hosted, and issues are answered in the open. The code, the catalog and this site live in one MIT-licensed repository, so there is nothing behind a curtain.</p>
      </div>
    </div>
    <div class="panel">
      <h2 class="panel-title">Why free</h2>
      <div class="prose">
        <p>There is no subscription, no seat, no card and no markup of ours. What a key buys you for nothing is the part that is work: one catalog, one key, and hosting that keeps every provider account from becoming yours. Where a provider requires its own account you bring your own key and pay that provider directly.</p>
      </div>
    </div>
    <div class="panel">
      <h2 class="panel-title">License</h2>
      <div class="prose">
        <p>MIT. The code is on <a href="${esc(repo)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>, Node built-ins only, with no build step and no runtime dependencies. Read exactly what a run does, or run your own copy.</p>
      </div>
    </div>
    <div class="panel">
      <h2 class="panel-title">Security, in five lines</h2>
      <ul class="page-list">
        <li><strong>Passwords.</strong> scrypt (N=16384, r=8, p=1) with a 16-byte random salt per password, compared in constant time. Minimum 10 characters.</li>
        <li><strong>Session tokens.</strong> 32 random bytes, stored only as a SHA-256 hash, in an HttpOnly, SameSite=Lax cookie that expires after 30 days.</li>
        <li><strong>Provider keys.</strong> sealed at rest with AES-256-GCM under <code>OPENOID_SECRET</code>, opened in memory only for the call, and never returned by any endpoint.</li>
        <li><strong>URL fetching.</strong> loopback, private, link-local, CGNAT and cloud-metadata addresses are refused, <code>169.254.169.254</code> included.</li>
        <li><strong>Telemetry.</strong> none: no analytics, no third-party scripts, no external fonts or assets.</li>
      </ul>
    </div>`;
}

// ------------------------------------------------------------------ account
// An account only exists to publish. Sign in and register share one panel; the
// licensed view shows the identity, the publisher name and its submissions.
function signedOutAccount() {
  return `<header class="page-head">
      <div class="eyebrow">Account / sign in</div>
      <h1 class="page-title">Sign in to publish</h1>
      <p class="lede">Browsing the catalog and calling the MCP server never needs an account. Publishing does, because it identifies who submitted a server.</p>
    </header>
    <div class="panel">
      <div class="tabs" role="tablist" aria-label="Account access">
        <button type="button" role="tab" id="tab-signin" aria-controls="signin" aria-selected="true" data-action="tab" data-tab="signin">Sign in</button>
        <button type="button" role="tab" id="tab-register" aria-controls="register" aria-selected="false" data-action="tab" data-tab="register">Create account</button>
      </div>
      <form id="signin" role="tabpanel" aria-labelledby="tab-signin">
        <div class="field"><label for="signin-email">email</label><input id="signin-email" type="email" name="email" autocomplete="email" required /></div>
        <div class="field"><label for="signin-password">password</label><input id="signin-password" type="password" name="password" autocomplete="current-password" required /></div>
        <button type="submit">Sign in</button>
      </form>
      <form id="register" role="tabpanel" aria-labelledby="tab-register" hidden>
        <div class="field"><label for="register-email">email</label><input id="register-email" type="email" name="email" autocomplete="email" required /></div>
        <div class="field"><label for="register-password">password</label><input id="register-password" type="password" name="password" autocomplete="new-password" minlength="10" maxlength="200" required /><div class="hint">At least 10 characters. Stored as a scrypt hash, never in the clear.</div></div>
        <button type="submit">Create account</button>
      </form>
    </div>`;
}

async function viewAccount() {
  const me = await loadMe();
  if (!me) {
    setStatus('signed out');
    return signedOutAccount();
  }
  setStatus('signed in');
  const { items } = await api('/v1/me/submissions');
  const rows = (Array.isArray(items) ? items : []).map((s) => `<tr>
      <td class="mono" data-label="submission">${esc(s.id)}</td>
      <td data-label="server">${esc(s.name)}</td>
      <td data-label="status">${esc(s.status)}</td>
      <td data-label="submitted">${esc(String(s.created_at || '').slice(0, 10))}</td>
    </tr>`).join('');
  return `<header class="page-head">
      <div class="eyebrow">Account / signed in</div>
      <h1 class="page-title">Your account</h1>
      <p class="lede">Publishing is the only thing an account is for: the catalog and the MCP server never ask for one.</p>
    </header>
    ${NEW_KEY ? `<div class="panel">
      <h2 class="panel-title">Your API key, shown once</h2>
      <p class="small muted" style="margin:0 0 10px">This is the only time the key is shown. Store it now: it is kept only as a hash and cannot be read back.</p>
      <pre class="small">${esc(NEW_KEY)}</pre>
      <div class="row" style="margin-top:10px"><button class="ghost" type="button" data-action="copy" data-value="${esc(NEW_KEY)}">Copy key</button></div>
    </div>` : ''}
    <div class="split" style="margin-top:18px">
      <div class="panel">
        <h2 class="panel-title">Identity</h2>
        <dl class="kv">
          <dt>email</dt><dd>${esc(me.email)}</dd>
          <dt>account id</dt><dd>${esc(me.account_id)}</dd>
          <dt>key prefix</dt><dd>${esc(me.key_prefix || '-')}</dd>
        </dl>
        <form id="publisherform" style="margin-top:18px">
          <div class="field"><label for="publisher-name">publisher name</label><input id="publisher-name" type="text" name="publisher_name" maxlength="80" value="${esc(me.publisher_name || '')}" /><div class="hint">Shown next to the servers you submit, 1 to 80 characters.</div></div>
          <div class="row"><button type="submit">Save</button><button class="ghost" type="button" data-action="signout">Sign out</button></div>
        </form>
        <div id="accountmsg" aria-live="polite"></div>
      </div>
      <div class="panel">
        <h2 class="panel-title">Submissions</h2>
        ${rows ? `<table class="table-stack">
          <thead><tr><th scope="col">submission</th><th scope="col">server</th><th scope="col">status</th><th scope="col">submitted</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>` : '<p class="small muted" style="margin:0">No submissions yet. <a href="/publish">Publish a server</a>.</p>'}
      </div>
    </div>`;
}

// ------------------------------------------------------------------ router
// One title and description per route, copied verbatim from ROUTES in
// src/server.mjs so hydration does not overwrite what the server rendered.
// The canonical is absolute.
const PAGES = {
  '/': ['Openoid: the open-source marketplace for MCP servers', 'An open-source catalog of tools for agents, hosted for you. Browse without a login, run free endpoints without a key, and reach it over REST or MCP.'],
  '/docs': ['Openoid docs: get a key, then discover, inspect and run', 'Mint a free anonymous key, search the catalog, inspect a schema, run it over REST or MCP, and read the status codes. No login and no card at any step.'],
  '/publish': ['Publish your MCP server on Openoid', 'One submission form, one review, then we host the server and list its tools in the catalog. Publishing needs an account; the catalog never does.'],
  '/about': ['About Openoid', 'Who runs Openoid, what free means here, why the code is MIT, and the five things we do to keep the gateway safe.'],
  '/agents': ['Openoid for agents', 'The machine-readable entry point: llms.txt, llms-full.txt, SKILL.md, the OpenAPI document and the MCP connection details.'],
  '/account': ['Your Openoid account', 'Sign in or register to publish a server. Your identity and submissions live here; browsing the catalog and the MCP server never need an account.'],
};
const NOT_FOUND = ['Not found', 'There is no page at this address.'];
// Same clipping as the server, so an entity title the server rendered and the
// one the client writes after loading the record are the same string.
const clipped = (s, n) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};
// Set by the entity views once the record is in hand. Null leaves the title the
// server rendered in place instead of stamping the landing copy onto a detail page.
let loadedPage = null;

function applyMeta(page, path) {
  if (!page) return;
  document.title = page[0];
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute('content', page[1]);
  const link = document.querySelector('link[rel="canonical"]');
  if (link) link.setAttribute('href', PUBLIC_URL + path);
}

const notFoundView = () => `<div class="empty page-empty">
    <div class="eyebrow">Error / 404</div>
    <h1 class="empty-title">Not in the index.</h1>
    <p class="small muted">No such page. Browse the catalog, read the manual, or publish a server.</p>
    <div class="row">
      <a class="ghost-btn" href="/">Catalog</a>
      <a class="ghost-btn" href="/docs">Docs</a>
      <a class="ghost-btn" href="/publish">Publish</a>
    </div>
  </div>`;

async function render() {
  const seq = ++renderSeq;
  const params = new URLSearchParams(location.search);
  const path = location.pathname.replace(/\/+$/, '') || '/';
  if (path !== '/account' && path !== '/login' && path !== '/signin' && path !== '/signup') NEW_KEY = null;
  loadedPage = null;
  const m = /^\/([epc])\/(.+)$/.exec(path);
  try {
    let html;
    let page = PAGES[path];
    if (m) {
      const id = decodeURIComponent(m[2]);
      nav('catalog');
      html = m[1] === 'e'
        ? await viewEndpoint(id)
        : await viewBrowse(m[1] === 'p' ? 'provider' : 'category', id, params);
      page = loadedPage;
    } else if (path === '/') {
      nav('catalog');
      html = await viewBrowse('marketplace', '', params);
    } else if (path === '/docs') {
      nav('docs');
      html = await viewDocs();
    } else if (path === '/publish') {
      nav('publish');
      html = await viewPublish();
    } else if (path === '/about') {
      nav('about');
      html = await viewAbout();
    } else if (path === '/agents') {
      nav('');
      html = await viewAgents();
    } else if (path === '/account' || path === '/login' || path === '/signin' || path === '/signup') {
      nav('');
      html = await viewAccount();
    } else {
      nav('');
      setStatus('not found', 'error');
      page = NOT_FOUND;
      html = notFoundView();
    }
    if (seq !== renderSeq) return;
    applyMeta(page, path);
    // Continuity is one 220 ms crossfade, and only on a real route change: never on
    // the first paint, never for pagination, search or a tab re-render of this path.
    const swap = () => {
      // The server-rendered shell already ran the hero sequence; this first paint
      // replaces those nodes, so mark the document entered once and never remove it.
      if (lastPath === null) document.documentElement.setAttribute('data-entered', '');
      app.innerHTML = html;
      paintAccountLink();
      // A #section jump also fires popstate; leave the browser's scroll position alone.
      if (!location.hash) window.scrollTo(0, 0);
      lastPath = path;
    };
    // Continuity is one 220 ms crossfade on a real route change. It also covers the
    // first paint, where the app replaces the shell's hero mid-sequence: without it
    // the incoming hero snaps from partial opacity to full.
    const animate = (lastPath === null || path !== lastPath)
      && typeof document.startViewTransition === 'function'
      && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate) swap();
    else try { document.startViewTransition(swap); } catch { swap(); }
  } catch (err) {
    if (seq !== renderSeq) return;
    setStatus('error', 'error');
    app.innerHTML = `<div class="notice bad"><strong>${esc(err.status || 'error')}</strong> · ${esc(err.message)}${err.status === 404 ? ', <a href="/">back to the catalog</a>' : ''}</div>`;
  }
}

function navigate(href) {
  const target = new URL(href, location.origin);
  if (target.pathname + target.search === location.pathname + location.search) { render(); return; }
  history.pushState({}, '', href);
  render();
}

function flashError(err, host = app) {
  const box = document.createElement('div');
  box.className = 'notice bad';
  const d = err?.data?.error || {};
  box.textContent = [d.code, d.message || err?.message].filter(Boolean).join(' · ') || 'request failed';
  host.prepend(box);
}

async function doAction(btn) {
  const action = btn.dataset.action;
  try {
    if (action === 'tab') {
      for (const tab of app.querySelectorAll('[role="tab"]')) tab.setAttribute('aria-selected', String(tab === btn));
      for (const panel of app.querySelectorAll('[role="tabpanel"]')) panel.hidden = panel.id !== btn.dataset.tab;
      document.getElementById(`${btn.dataset.tab}-email`)?.focus();
    } else if (action === 'copy') {
      try {
        await navigator.clipboard.writeText(btn.dataset.value || '');
        if (!btn.dataset.label) btn.dataset.label = btn.textContent;
        btn.textContent = 'Copied';
        btn.dataset.copied = '';
        clearTimeout(btn._copyTimer);
        btn._copyTimer = setTimeout(() => {
          btn.removeAttribute('data-copied');
          btn.textContent = btn.dataset.label;
        }, 1600);
      } catch {
        flashError(new Error('Copy failed: select the key and copy it by hand.'));
      }
    } else if (action === 'signout') {
      await api('/v1/sessions', { method: 'DELETE' });
      meLoaded = false;
      ME = null;
      NEW_KEY = null;
      await render();
    }
  } catch (err) {
    flashError(err);
  }
}

// Continuity, phase 4: the card being left behind lends its title to the page it
// becomes. On #app so it runs before the document router below; the click abandons
// the list, so one name at most. Meanwhile a category or provider page already names
// its own .page-title, and the duplicate is dropped: those clicks keep the crossfade.
app.addEventListener('click', (ev) => {
  const card = ev.target.closest('.card');
  if (!card || !ev.target.closest('a[href^="/e/"]')) return;
  // A category or provider page already names its h1; two elements with one name in the
  // outgoing snapshot makes the browser skip the whole transition, crossfade included.
  if (document.querySelector('.page-title')) return;
  card.querySelector('h3')?.style.setProperty('view-transition-name', 'page-title');
});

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
  // Same-page section links keep native hash navigation; the router would wipe the hash.
  if (a.hash && a.pathname === location.pathname) return;
  ev.preventDefault();
  navigate(a.pathname + a.search);
});

document.addEventListener('submit', async (ev) => {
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
      if (box) box.innerHTML = `<div class="notice"><strong class="mono">${esc(created.api_key)}</strong>
        <div class="small" style="margin-top:6px">Shown once and kept in this browser. Copy it now; it cannot be read back.</div>
        <div class="row" style="margin-top:8px"><button class="ghost" type="button" data-action="copy" data-value="${esc(created.api_key)}">Copy key</button></div>
      </div>`;
    }).catch((err) => {
      const box = document.getElementById('minted');
      if (box) box.innerHTML = `<div class="notice bad">${esc(err.data?.error?.message || err.message)}</div>`;
    });
  } else if (f.id === 'runform') {
    ev.preventDefault();
    runForm(f);
  } else if (f.id === 'signin' || f.id === 'register') {
    ev.preventDefault();
    const fd = new FormData(f);
    const button = f.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const body = { email: String(fd.get('email') || '').trim(), password: String(fd.get('password') || '') };
      if (f.id === 'signin') await api('/v1/sessions', { method: 'POST', body });
      else NEW_KEY = (await api('/v1/accounts', { method: 'POST', body })).api_key;
      meLoaded = false;
      await loadMe();
      render();
    } catch (err) {
      flashError(err, f.closest('.panel') || app);
    } finally {
      button.disabled = false;
    }
  } else if (f.id === 'publisherform') {
    ev.preventDefault();
    const publisher_name = String(new FormData(f).get('publisher_name') || '').trim();
    const msg = document.getElementById('accountmsg');
    try {
      const updated = await api('/v1/me', { method: 'PATCH', body: { publisher_name } });
      ME = { ...ME, ...updated };
      if (msg) msg.innerHTML = '<div class="notice">Publisher name saved.</div>';
    } catch (err) {
      if (msg) msg.innerHTML = `<div class="notice bad">${esc(err.data?.error?.message || err.message)}</div>`;
    }
  } else if (f.id === 'publishform') {
    ev.preventDefault();
    const out = document.getElementById('publishout');
    const fd = new FormData(f);
    const button = f.querySelector('button[type="submit"]');
    const body = {
      name: String(fd.get('name') || '').trim(),
      repo_url: String(fd.get('repo_url') || '').trim(),
      transport: String(fd.get('transport') || 'stdio'),
      tools: String(fd.get('tools') || '').split('\n').map((t) => t.trim()).filter(Boolean),
      needs_provider_key: fd.get('needs_provider_key') !== null,
      license: String(fd.get('license') || '').trim(),
    };
    const homepage = String(fd.get('homepage_url') || '').trim();
    if (homepage) body.homepage_url = homepage;
    const notes = String(fd.get('notes') || '').trim();
    if (notes) body.notes = notes;
    button.disabled = true;
    try {
      const created = await api('/v1/publish', { method: 'POST', body });
      if (out) out.innerHTML = `<div class="notice"><strong>Submission ${esc(created.submission_id)}</strong> received, status ${esc(created.status)}. A maintainer reviews it and we reply on the repository.</div>`;
      f.reset();
    } catch (err) {
      const signIn = err.status === 401 ? ' <a href="/account">Sign in again</a>.' : '';
      if (out) out.innerHTML = `<div class="notice bad">${esc(err.data?.error?.message || err.message)}${signIn}</div>`;
    } finally {
      button.disabled = false;
    }
  }
});

window.addEventListener('popstate', render);

// Masthead rule + hidden-tab state: attributes only, no layout reads.
document.documentElement.toggleAttribute('data-scrolled', window.scrollY > 8);
window.addEventListener('scroll', () => document.documentElement.toggleAttribute('data-scrolled', window.scrollY > 8), { passive: true });
document.documentElement.toggleAttribute('data-hidden', document.hidden);
document.addEventListener('visibilitychange', () => document.documentElement.toggleAttribute('data-hidden', document.hidden));

// One session read per page load so the header says Account for a signed-in
// reader on any route, not only after they visit /account.
loadMe().then(paintAccountLink);
render();
