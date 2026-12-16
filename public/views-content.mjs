// Shared views that outlive the retired content routes: brand and the 404 body.
// Imported by public/app.js (browser) and src/server.mjs (node, for the shell
// body), so a page is byte-identical however it arrives. Pure string functions:
// no DOM, no fetch, no imports.

export const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const esc = escapeHtml;

// ---------------------------------------------------------- endpoint page
// One template for /e/:id, imported by both the server shell and the client so
// the title, H1 and description cannot drift. Phrased as the need a model fans
// out to (free/paid + name + API for agents), never the raw endpoint id.
const TITLE_SUFFIX = ' · Openoid';
const AGENT_SUFFIX = ' for agents';
const TITLE_MAX = 65;
const H1_MAX = TITLE_MAX - TITLE_SUFFIX.length;
const DESC_MAX = 160;

const cleanText = (s) => String(s ?? '')
  .replace(/[\u0000-\u001f\u007f]/g, ' ')
  .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/`([^`]+)`/g, '$1')
  .replace(/\*\*([^*]+)\*\*/g, '$1')
  .replace(/\s+/g, ' ')
  .trim();

const clipWords = (s, max) => {
  const t = cleanText(s);
  if (t.length <= max) return t;
  if (max <= 1) return '…';
  const cut = t.slice(0, max - 1);
  const at = cut.lastIndexOf(' ');
  const head = at > max * 0.6 ? cut.slice(0, at) : cut;
  return `${head.trimEnd()}…`;
};

const isFree = (e) => (typeof e?.free === 'boolean' ? e.free : e?.price_micros === 0 && (e?.price_type || 'fixed') === 'fixed');

export function endpointPageMeta(e = {}) {
  const name = cleanText(e.name) || 'Endpoint';
  const free = isFree(e);
  const prefix = free ? 'Free ' : '';
  const api = /api$/i.test(name) ? '' : ' API';
  const trailing = `${api}${AGENT_SUFFIX}`;
  const room = Math.max(8, H1_MAX - prefix.length - trailing.length);
  const shownName = clipWords(name, room);
  const h1 = `${prefix}${shownName}${trailing}`;
  const title = `${h1}${TITLE_SUFFIX}`;

  const provider = clipWords(cleanText(e.provider?.name || e.provider_id || 'Openoid'), 30);
  const category = clipWords(cleanText(String(e.category || 'general').replace(/[-_]+/g, ' ')), 24);
  const tail = `${free ? 'Free' : 'Paid'} ${category} endpoint from ${provider}; call it over MCP or REST.`;
  const raw = cleanText(e.description);
  let lead = `${name}: `;
  let budget = DESC_MAX - tail.length - 2 - lead.length;
  if (!raw || budget < 40) {
    lead = '';
    budget = DESC_MAX - tail.length - 2;
  }
  const summary = raw
    ? clipWords(raw, Math.max(20, budget))
    : clipWords(`${name}${AGENT_SUFFIX}`, Math.max(20, budget));
  const body = `${lead}${summary}`;
  const punct = /[.!?…]$/.test(body) ? '' : '.';
  const description = `${body}${punct} ${tail}`;

  return { title, h1, description };
}

// ------------------------------------------------------------------ brand
const SWATCHES = [
  ['page', '#f8f9fa'], ['raised', '#ffffff'], ['subtle', '#eef1f3'],
  ['line', '#e1e5e9'], ['line-strong', '#b6bec8'],
  ['ink', '#0f1317'], ['ink-muted', '#59626d'],
  ['accent', '#1e3f9e'], ['good', '#157347'],
];
const SCALE = [
  ['display', '44 px', 'The open-source marketplace'],
  ['readout', '28 px', '4,501'],
  ['heading', '20 px', 'Notes from the index'],
  ['body', '16 px', 'Every endpoint in the catalog belongs to one subject.'],
  ['data', '13 px', 'GET /calls/{id} · AgentLine · free'],
  ['label', '12 px', 'Endpoints · Providers · Free to run'],
];

export function viewBrand() {
  const swatches = SWATCHES.map(([name, hex]) => `<div class="swatch">
      <span style="background:${hex}"></span>
      <b>${esc(name)}</b>
      <code>${esc(hex)}</code>
    </div>`).join('');
  const scale = SCALE.map(([name, size, sample]) => `<div class="type-scale" data-size="${esc(name)}">
      <b>${esc(name)}</b>
      <span>${esc(size)}</span>
      <p style="font-size:${esc(size)}">${esc(sample)}</p>
    </div>`).join('');
  return `<header class="page-head">
      <div class="eyebrow">Brand</div>
      <h1 class="page-title">The mark, the palette, the type</h1>
      <p class="lede">One accent, one sans, one mono for values. The mark is a ring on ultramarine: a ledger entry, not a logo that needs explaining.</p>
    </header>
    <div class="brand-mark">
      <svg viewBox="0 0 32 32" width="64" height="64" role="img" aria-label="Openoid mark">
        <rect width="32" height="32" rx="6" fill="#1e3f9e"></rect>
        <circle cx="16" cy="16" r="6.5" fill="none" stroke="#f8f9fa" stroke-width="3.5"></circle>
      </svg>
      <div>
        <p class="brand-word">Openoid</p>
        <p class="small muted">Ultramarine #1e3f9e on paper #f8f9fa. The ring is the record; the square is the ledger.</p>
        <p class="small"><a href="/icon.svg">icon.svg</a> · <a href="/og.png">og.png</a></p>
      </div>
    </div>
    <div class="panel">
      <h2 class="panel-title">Palette</h2>
      <div class="swatches">${swatches}</div>
    </div>
    <div class="panel">
      <h2 class="panel-title">Type scale</h2>
      ${scale}
    </div>
    <div class="panel">
      <h2 class="panel-title">Voice</h2>
      <div class="prose">
        <p>Declarative, present tense, numbers first. Say what the registry holds and what it costs, never what it could unlock.</p>
        <p>Do: "4,388 endpoints. 151 providers. One key." Do not: "Unlock the power of thousands of tools."</p>
        <p>Mono is for values: ids, paths, prices, counts. Never for labels, navigation or headings.</p>
      </div>
    </div>`;
}

export function notFoundView(what = 'Page') {
  return `<div class="empty page-empty">
    <div class="eyebrow">404</div>
    <h1 class="empty-title">${esc(what)} not in the index.</h1>
    <p class="small muted">It may have been renamed or retired. The catalog lists what exists.</p>
    <div class="row"><a class="ghost-btn" href="/">Back to the catalog</a></div>
  </div>`;
}
