// Shared views for the content surfaces: categories, blog, docs, brand.
// Imported by public/app.js (browser, after a JSON fetch) and by src/server.mjs
// (node, for the shell body), so a page is byte-identical however it arrives.
// Pure string functions: no DOM, no fetch, no imports.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => Number(n || 0).toLocaleString('en-US');
const price = (micros) => {
  const m = Number(micros) || 0;
  if (m === 0) return 'free';
  const usd = m / 1e6;
  // A floor of 90 micros is $0.00009: four decimals would print $0.0001 and
  // overstate the cheapest subject by 11%. Keep the digit that matters.
  if (usd < 0.0001) return `$${usd.toFixed(5)}`;
  return usd < 0.01 ? `$${usd.toFixed(4)}` : `$${usd.toFixed(2)}`;
};
const day = (iso) => String(iso || '').slice(0, 10);

// ------------------------------------------------------------------ categories
// One table, no cards: 74 subjects is a register, not a gallery. The provider
// column is the first three names per subject, supplied by the caller when it has
// them; an empty cell is honest, a made-up list is not.
export function viewCategories({ categories = [] } = {}) {
  const rows = categories.map((c) => {
    // The caller attaches up to three provider names per subject. No flag gates it:
    // the data is either there or the cell is empty.
    const names = Array.isArray(c.providers) ? c.providers.slice(0, 3).map((p) => esc(p.name || p)).join(', ') : '';
    return `<tr>
      <td><a href="/c/${esc(c.id)}">${esc(c.name)}</a></td>
      <td class="n">${num(c.endpoint_count)}</td>
      <td class="n">${price(c.from_micros)}</td>
      <td>${names}</td>
    </tr>`;
  }).join('');
  return `<header class="page-head">
      <div class="eyebrow">Catalog / subjects</div>
      <h1 class="page-title">Browse by subject</h1>
      <p class="lede">Every endpoint in the catalog belongs to one subject. Counts and the price floor come from the registry, not from a hand-written list.</p>
    </header>
    <div class="panel">
      <table class="cat-table">
        <thead><tr><th>Subject</th><th class="n">Endpoints</th><th class="n">From</th><th>Providers</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

// ------------------------------------------------------------------ blog
export function viewBlogIndex({ posts = [] } = {}) {
  const items = posts.map((p) => `<li class="post-item">
      <time class="post-date" datetime="${esc(day(p.date))}">${esc(day(p.date))}</time>
      <a class="post-title" href="/blog/${esc(p.slug)}">${esc(p.title)}</a>
      <p class="post-excerpt">${esc(p.description)}</p>
      <p class="post-meta">${esc(p.minutes)} min read</p>
    </li>`).join('');
  return `<header class="page-head">
      <div class="eyebrow">Writing</div>
      <h1 class="page-title">Notes from the index</h1>
      <p class="lede">What the catalog measures, how it is built, and what a tool marketplace owes the people reading it.</p>
    </header>
    <ul class="post-list">${items}</ul>`;
}

export function viewPost({ post, prev = null, next = null } = {}) {
  if (!post) return notFoundView('Post');
  return `<header class="page-head">
      <div class="eyebrow"><a href="/blog">Writing</a> / ${esc(day(post.date))}</div>
      <h1 class="page-title">${esc(post.title)}</h1>
      <p class="doc-meta">${esc(day(post.date))} · ${esc(post.minutes)} min read</p>
    </header>
    <article class="prose doc">${post.html}</article>
    ${docNav({ prev, next, base: '/blog' })}`;
}

// ------------------------------------------------------------------ docs
export function viewDocsIndex({ docs = [] } = {}) {
  const cards = docs.map((d) => `<a class="doc-card" href="/docs/${esc(d.slug)}">
      <h2>${esc(d.title)}</h2>
      <p>${esc(d.description)}</p>
    </a>`).join('');
  return `<header class="page-head">
      <div class="eyebrow">Manual</div>
      <h1 class="page-title">Docs</h1>
      <p class="lede">One free key, three calls, one stdio server. Start with the quickstart and read the reference when you need it.</p>
    </header>
    <div class="doc-cards">${cards}</div>`;
}

export function viewDoc({ doc, docs = [], prev = null, next = null } = {}) {
  if (!doc) return notFoundView('Page');
  const side = docs.map((d) => `<a href="/docs/${esc(d.slug)}"${d.slug === doc.slug ? ' class="on" aria-current="page"' : ''}>${esc(d.title)}</a>`).join('');
  const toc = (doc.toc || []).filter((t) => t.level <= 3).map((t) => `<a href="#${esc(t.id)}"${t.level === 3 ? ' class="l3"' : ''}>${esc(t.text)}</a>`).join('');
  return `<div class="doc-layout">
    <aside class="doc-side" aria-label="Docs">${side}</aside>
    <article class="prose doc">
      <header class="page-head">
        <div class="eyebrow">Manual / ${esc(doc.title)}</div>
        <h1 class="page-title">${esc(doc.title)}</h1>
        <p class="lede">${esc(doc.description)}</p>
      </header>
      ${doc.html}
      ${docNav({ prev, next, base: '/docs' })}
    </article>
    <nav class="doc-toc" aria-label="On this page">${toc}</nav>
  </div>`;
}

function docNav({ prev, next, base }) {
  if (!prev && !next) return '';
  const p = prev ? `<a href="${base}/${esc(prev.slug)}">← ${esc(prev.title)}</a>` : '<span></span>';
  const n = next ? `<a href="${base}/${esc(next.slug)}">${esc(next.title)} →</a>` : '<span></span>';
  return `<nav class="doc-nav" aria-label="Pages">${p}${n}</nav>`;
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
        <p>Do: "4,501 endpoints. 152 providers. One key." Do not: "Unlock the power of thousands of tools."</p>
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
