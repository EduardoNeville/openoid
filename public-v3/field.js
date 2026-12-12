// Field — three levels (field → ledger → tool) over the live catalog API.
// Search is server-side (the API caps a page at 200 rows, so the full 4,456
// never live in memory); everything else is client-side and instant.

const $ = (s, r = document) => r.querySelector(s);
const view = $('#view');
const crumb = $('#crumb');
const meta = $('#meta');
const palette = $('#palette');
const presults = $('#presults');
const pq = $('#pq');
const q = $('#q');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const usd = (m) => (m === 0 ? 'free' : m < 1000 ? `$${(m / 1e6).toFixed(4)}` : `$${(m / 1e6).toFixed(3)}`);
const money = (e) => {
  if (e.free) return ['free', 'free'];
  if (e.price_type === 'metered') return [`${usd(e.price_micros)}/u`, 'metered'];
  if (e.price_type === 'starting_at') return [`from ${usd(e.price_micros)}`, 'from'];
  if (e.price_type === 'quote') return ['quote', 'quote'];
  return [usd(e.price_micros), 'fixed'];
};
const stateOf = (p) => (p.configured ? 'run' : p.credential_required ? 'key' : p.connector ? 'off' : 'off');

async function api(path, opts = {}) {
  const res = await fetch(path, opts);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body?.error?.message || res.statusText), { status: res.status, body });
  return body;
}

let STATS = null;
let PROVIDERS = [];

// ------------------------------------------------------------------ field
function tileSize(count) {
  const w = Math.log2(1 + count);
  if (w >= 8) return 's1';
  if (w >= 7) return 's2';
  if (w >= 6) return 's3';
  if (w >= 5) return 's4';
  return 's6';
}

async function boot() {
  [STATS, { items: PROVIDERS }] = await Promise.all([api('/public/v1/stats'), api('/public/v1/providers')]);
  meta.innerHTML = `<b>${STATS.endpoint_count.toLocaleString()}</b> endpoints · <b>${STATS.provider_count}</b> providers`;
  // Initial render handled by router
  history.replaceState({ level: 'field' }, '');
}

function renderField() {
  const maxPrice = Math.max(...PROVIDERS.map((p) => p.from_micros || 1), 1);
  view.innerHTML = `
    <div class="field-head">
      <h1>Supply, by provider</h1>
      <span class="note">area ∝ endpoints · bar length ∝ price floor · click to enter</span>
    </div>
    <div class="field">
      ${PROVIDERS.map((p) => {
        const st = stateOf(p);
        const w = p.from_micros ? 100 - 92 * (Math.log10(p.from_micros + 1) / Math.log10(maxPrice + 1)) : 30;
        return `<button class="tile ${tileSize(p.endpoint_count)}" data-provider="${esc(p.id)}">
          <span class="name">${esc(p.name || p.id)}</span>
          <span class="count">${p.endpoint_count.toLocaleString()}<span class="unit">EP</span></span>
          <span class="sub">${p.connector ? (p.configured ? 'runnable here' : 'needs a key') : 'no connector'}${p.from_micros ? ` · from ${usd(p.from_micros)}` : ''}</span>
          <span class="flags"><i class="dot k-${st}" title="${st === 'run' ? 'runnable now' : st === 'key' ? 'needs a key' : 'no connector'}"></i></span>
          <span class="floor" style="width:${Math.max(6, w).toFixed(0)}%"></span>
          <span class="tag">${p.from_micros ? usd(p.from_micros) : '—'}</span>
        </button>`;
      }).join('')}
    </div>`;
  crumb.innerHTML = '<span>field</span>';
  document.title = 'Openoid — field';
  updateNav('field');
}

// ------------------------------------------------------------------ ledger
async function ledger(providerId) {
  const p = PROVIDERS.find((x) => x.id === providerId);
  const { items, total } = await api(`/public/v1/endpoints?provider=${encodeURIComponent(providerId)}&limit=100`);
  crumb.innerHTML = `<a href="/field" data-back>field</a> / <span>${esc(p?.name || providerId)}</span>`;
  document.title = `${p?.name || providerId} — Openoid`;
  updateNav('field');
  view.innerHTML = `
    <div class="field-head">
      <h1>${esc(p?.name || providerId)}</h1>
      <span class="note">${total.toLocaleString()} endpoints · showing ${items.length}${p?.from_micros ? ` · from ${usd(p.from_micros)}` : ''}</span>
    </div>
    ${p && !p.configured ? `<div class="notice">No credential on this instance: runs return <span class="mono">provider_not_configured</span> and are refunded.${p.docs_url ? ` <a href="${esc(p.docs_url)}" target="_blank" rel="noopener" style="color:var(--lime)">provider docs</a>` : ''}</div>` : ''}
    <div class="ledger"><table>
      <thead><tr>
        <th data-sort="id">endpoint</th>
        <th data-sort="category">category</th>
        <th data-sort="kind">kind</th>
        <th class="num" data-sort="price">price</th>
        <th data-sort="state">state</th>
      </tr></thead>
      <tbody>${items.map((e) => row(e, stateOf(p || {}))).join('')}</tbody>
    </table></div>`;
  sortRows(items, 'id', stateOf(p || {}));
}

// Inside a provider the `provider--` prefix is noise, and the catalog's `name`
// is often the raw path, so both are normalised for display.
const short = (id) => String(id).replace(/^[a-z0-9._@-]+--/, '');
const method = (e) => (e.kind === 'native' ? 'local' : (e.request?.method || 'GET').toLowerCase());
const pretty = (e) => {
  const n = String(e.name || '');
  if (!n || /^[\/:]/.test(n) || n.includes('/')) {
    const seg = (e.request?.path || n).split('/').filter(Boolean).pop() || n;
    return seg.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return n;
};

function row(e, providerState = 'key') {
  const [price] = money(e);
  const st = e.kind === 'native' || e.free || providerState === 'run' ? 'run' : 'key';
  return `<tr data-endpoint="${esc(e.id)}" title="${esc(e.id)}">
    <td>${esc(short(e.id))}</td>
    <td><span class="kind">${esc(e.category)}</span></td>
    <td><span class="kind">${esc(method(e))}</span></td>
    <td class="num">${price}</td>
    <td><span class="pill ${st}">${st === 'run' ? 'run' : 'key'}</span></td>
  </tr>`;
}

let CURRENT = [];
let PSTATE = 'key';
function sortRows(items, key, providerState = PSTATE) {
  PSTATE = providerState;
  CURRENT = [...items].sort((a, b) => {
    if (key === 'price') return a.price_micros - b.price_micros;
    if (key === 'category') return String(a.category).localeCompare(String(b.category));
    return String(a.id).localeCompare(String(b.id));
  });
  const tb = view.querySelector('tbody');
  if (tb) tb.innerHTML = CURRENT.map((e) => row(e, PSTATE)).join('');
}

// ------------------------------------------------------------------ tool
async function tool(endpointId) {
  const e = await api(`/public/v1/endpoints/${encodeURIComponent(endpointId)}`);
  const [price] = money(e);
  const props = e.input_schema?.properties || {};
  const required = e.input_schema?.required || [];
  const title = pretty(e);
  crumb.innerHTML = `<a href="/field" data-back>field</a> / <a href="/p/${esc(e.provider_id)}" data-provider="${esc(e.provider_id)}">${esc(e.provider.name)}</a> / <span>${esc(short(e.id))}</span>`;
  document.title = `${title} — Openoid`;
  updateNav('field');
  const others = (await api(`/public/v1/endpoints?provider=${encodeURIComponent(e.provider_id)}&limit=8`)).items
    .filter((x) => x.id !== e.id).slice(0, 6);
  view.innerHTML = `
    <div class="tool">
      <div>
        <h1>${esc(title)}</h1>
        <p class="note" style="font-family:var(--mono);font-size:11px;color:var(--ink-faint);margin:0 0 10px">${esc(e.id)}</p>
        <p class="desc">${esc(e.description)}</p>
        <div class="facts">
          <div class="fact"><div class="n">${price}</div><div class="l">${esc(e.price_type || 'fixed')}</div></div>
          <div class="fact"><div class="n">${esc(e.category)}</div><div class="l">category</div></div>
          <div class="fact"><div class="n">${esc(e.kind)}</div><div class="l">connector</div></div>
        </div>
        <div class="panel" style="margin-bottom:16px">
          <h3>run</h3>
          <div class="body">
            <form id="run">
              ${Object.entries(props).map(([k, s]) => field(k, s, required.includes(k))).join('') || '<p class="note" style="color:var(--ink-faint);font-family:var(--mono);font-size:11px">no input</p>'}
              <button class="act" type="submit">run${e.price_micros ? ` · ${price}` : ''}</button>
              <span class="note" id="runstate" style="margin-left:10px;font-family:var(--mono);font-size:11px;color:var(--ink-faint)"></span>
            </form>
            <div id="result"></div>
          </div>
        </div>
        ${others.length ? `<div class="panel"><h3>more from ${esc(e.provider.name)}</h3><div class="body" style="padding:0"><table><tbody>${others.map((o) => `<tr data-endpoint="${esc(o.id)}"><td>${esc(short(o.id))}</td><td class="num">${money(o)[0]}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
      </div>
      <div>
        <div class="panel" style="margin-bottom:16px">
          <h3>schema</h3>
          <div class="body"><pre>${esc(JSON.stringify(e.input_schema, null, 1))}</pre></div>
        </div>
        <div class="panel">
          <h3>call it</h3>
          <div class="body"><pre>curl -s -X POST $OPENOID/v1/run \\
  -H "Authorization: Bearer $KEY" \\
  -H 'content-type: application/json' \\
  -d '{"endpoint":"${esc(e.id)}","input":${esc(JSON.stringify(Object.fromEntries(Object.keys(props).map((k) => [k, props[k].default ?? ''])) ))}}'</pre></div>
        </div>
      </div>
    </div>`;

  $('#run').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const btn = ev.target.querySelector('button');
    const state = $('#runstate');
    const input = {};
    for (const [k, s] of Object.entries(props)) {
      const raw = ev.target.elements[k]?.value;
      if (raw === undefined || raw === '') continue;
      input[k] = s.type === 'integer' || s.type === 'number' ? Number(raw) : raw;
    }
    btn.disabled = true; state.textContent = 'running…';
    try {
      const key = await api('/api/demo/key');
      const r = await api('/v1/run', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key.api_key}` },
        body: JSON.stringify({ endpoint: e.id, input }),
      });
      state.textContent = '';
      $('#result').innerHTML = `<div class="notice" style="margin-top:14px">ok · charged ${usd(r.cost_micros)} · ${r.elapsed_ms}ms · <span class="mono">${esc(r.run_id)}</span></div><pre>${esc(JSON.stringify(r.output, null, 2))}</pre>`;
    } catch (err) {
      const code = err.body?.error?.code || err.status;
      const msg = err.body?.error?.message || err.message;
      const detail = err.body?.error?.details?.issues;
      state.textContent = '';
      $('#result').innerHTML = `<div class="notice bad" style="margin-top:14px"><b>${esc(code)}</b> · ${esc(msg)}${Array.isArray(detail) ? `<div class="mono" style="margin-top:6px;font-size:11px">${detail.map((d) => `${esc(d.path || 'input')}: ${esc(d.message)}`).join(' · ')}</div>` : ''}${code === 'provider_not_configured' ? '<div style="margin-top:6px;font-size:11.5px;color:var(--ink-dim)">No credential for this provider on this instance — the run was refunded.</div>' : ''}</div>`;
    } finally {
      btn.disabled = false;
    }
  });
}

function field(k, s, required) {
  const label = `<span>${esc(k)}${required ? ' *' : ''}</span>`;
  if (s.enum) {
    return `<label class="f">${label}<select name="${esc(k)}">${s.enum.map((v) => `<option>${esc(v)}</option>`).join('')}</select></label>`;
  }
  const type = s.type === 'integer' || s.type === 'number' ? 'number' : 'text';
  return `<label class="f">${label}<input type="${type}" name="${esc(k)}" value="${esc(s.default ?? '')}" placeholder="${esc(s.description || '')}" /></label>`;
}

// ------------------------------------------------------------------ search
let results = [];
let sel = 0;
let timer = null;

async function search(term) {
  if (!term.trim()) { results = PROVIDERS.slice(0, 12).map((p) => ({ kind: 'provider', id: p.id, label: p.name, note: `${p.endpoint_count} endpoints` })); }
  else {
    const [p, e] = await Promise.all([
      api(`/public/v1/providers`).then((r) => r.items.filter((x) => (x.name || x.id).toLowerCase().includes(term.toLowerCase())).slice(0, 5)),
      api(`/public/v1/endpoints?q=${encodeURIComponent(term)}&limit=12`).then((r) => r.items),
    ]);
    results = [
      ...p.map((x) => ({ kind: 'provider', id: x.id, label: x.name || x.id, note: `${x.endpoint_count} endpoints` })),
      ...e.map((x) => ({ kind: 'endpoint', id: x.id, label: x.name, note: x.provider_id, price: money(x)[0] })),
    ];
  }
  sel = 0;
  paint();
}

function paint() {
  presults.innerHTML = results.length
    ? results.map((r, i) => `<li role="option" aria-selected="${i === sel}" data-i="${i}"><span>${esc(r.label)}</span><span class="p">${esc(r.note)}</span><span class="p">${esc(r.price || (r.kind === 'provider' ? 'provider' : ''))}</span></li>`).join('')
    : '<li><span class="p">no matches</span></li>';
}

q.addEventListener('input', () => {
  pq.value = q.value;
  if (!palette.matches(':popover-open')) palette.showPopover();
  clearTimeout(timer);
  timer = setTimeout(() => search(q.value), 130);
});
q.addEventListener('focus', () => {
  pq.value = q.value;
  if (!palette.matches(':popover-open')) palette.showPopover();
  search(q.value);
});
pq.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => search(pq.value), 130); });

function choose(i) {
  const r = results[i];
  if (!r) return;
  palette.hidePopover();
  q.value = '';
  if (r.kind === 'provider') { location.pathname = `/p/${encodeURIComponent(r.id)}`; }
  else { location.pathname = `/e/${encodeURIComponent(r.id)}`; }
}

document.addEventListener('keydown', (ev) => {
  if (ev.key === '/' && document.activeElement !== q && document.activeElement !== pq) { ev.preventDefault(); q.focus(); return; }
  if (!palette.matches(':popover-open')) {
    if (ev.key === 'Escape' && location.pathname !== '/') { ev.preventDefault(); location.pathname = '/'; }
    return;
  }
  if (ev.key === 'ArrowDown') { ev.preventDefault(); sel = Math.min(results.length - 1, sel + 1); paint(); }
  if (ev.key === 'ArrowUp') { ev.preventDefault(); sel = Math.max(0, sel - 1); paint(); }
  if (ev.key === 'Enter') { ev.preventDefault(); choose(sel); }
  if (ev.key === 'Escape') { palette.hidePopover(); q.blur(); }
});

presults.addEventListener('click', (ev) => {
  const li = ev.target.closest('li[data-i]');
  if (li) choose(Number(li.dataset.i));
});

function updateNav(active) {
  document.querySelectorAll('.nav-links a').forEach(a => {
    a.classList.toggle('active', a.dataset.nav === active);
  });
}

function renderPlaceholder(title, message) {
  view.innerHTML = `
    <div class="placeholder">
      <h1>${esc(title)}</h1>
      <p>${esc(message)}</p>
      <p class="hint">Not implemented yet.</p>
    </div>`;
  crumb.innerHTML = `<a href="/field" data-back>field</a> / <span>${esc(title)}</span>`;
  document.title = `${title} — Openoid`;
  updateNav(title.toLowerCase());
}

// ------------------------------------------------------------------ routing
document.addEventListener('click', (ev) => {
  const tile = ev.target.closest('[data-provider]');
  if (tile) { ev.preventDefault(); location.pathname = `/p/${encodeURIComponent(tile.dataset.provider)}`; return; }
  const tr = ev.target.closest('[data-endpoint]');
  if (tr) { location.pathname = `/e/${encodeURIComponent(tr.dataset.endpoint)}`; return; }
  const th = ev.target.closest('th[data-sort]');
  if (th) { sortRows(CURRENT.length ? CURRENT : [], th.dataset.sort); return; }
  const back = ev.target.closest('[data-back]');
  if (back) { ev.preventDefault(); location.pathname = '/field'; }
});
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('.tile');
  if (t) location.pathname = `/p/${encodeURIComponent(t.dataset.provider)}`;
});

async function route() {
  const path = location.pathname;
  const [, kind, raw] = path.split('/');
  try {
    if (path === '/') {
      // Home page is rendered by home.js
      if (window.homeRender) window.homeRender();
      updateNav('home');
      // The header strip and footer belong to the atlas, not the landing page.
      if (meta) meta.innerHTML = '';
      const footLeft = document.getElementById('foot-left');
      if (footLeft) footLeft.textContent = 'openoid \u00b7 self-hosted tool router';
      document.title = 'Openoid \u2014 one key for every tool your agent needs';
      return;
    }
    if (path === '/field') return renderField();
    if (kind === 'p' && raw) return await ledger(decodeURIComponent(raw));
    if (kind === 'e' && raw) return await tool(decodeURIComponent(raw));
    if (kind === 'runs') return renderPlaceholder('Runs', 'Run history and ledger — coming soon.');
    if (kind === 'dashboard') return renderPlaceholder('Dashboard', 'Wallet, keys, and usage — coming soon.');
    if (kind === 'docs') return renderPlaceholder('Docs', 'API reference and guides — coming soon.');
    if (kind === 'mcp') return renderPlaceholder('MCP', 'Model Context Protocol server — coming soon.');
    location.pathname = '/field';
  } catch (err) {
    view.innerHTML = `<div class="notice bad">${esc(err.message)}</div>`;
  }
}

window.addEventListener('popstate', route);
$('#foot-left').textContent = 'field · 13 connectors';
await boot();
await route();
