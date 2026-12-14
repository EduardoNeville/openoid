// Markdown content behind /blog and /docs. No dependencies: this subset is all the
// site needs, and a hand-rolled renderer keeps the escaping in one place — the pages
// render into the same origin as the app, so nothing here may pass raw HTML through.
import { readFileSync, readdirSync } from 'node:fs';

const KINDS = new Set(['blog', 'docs']);
const SITE_DESCRIPTION = 'Open-source marketplace for MCP servers: discover, inspect and run hosted tools over REST or MCP.';

// Parsed entries per kind. One process, content only changes on deploy, and views
// call list() more than once per request.
const cache = new Map();

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const xml = (s) => esc(s).replace(/'/g, '&apos;');

// Heading ids: lowercase, non-alphanumerics to -, collapsed, trimmed.
const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// Heading text without inline markup, for ids and the TOC.
const plain = (s) => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '').trim();

// Only these targets may become an anchor. Anything else stays literal text.
const SAFE_URL = /^(?:https?:|\/|#|mailto:)/i;

function inline(text) {
  // Code spans are cut out first: their contents must stay literal, and a `*` or
  // `[` inside one must not be read as emphasis or a link.
  return text.split(/(`[^`]*`)/).map((part, i) => {
    if (i % 2 === 1) return `<code>${esc(part.slice(1, -1))}</code>`;
    return esc(part)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]*)\]\(([^)\s]*)\)/g, (m, label, href) => (SAFE_URL.test(href) ? `<a href="${href}">${label}</a>` : m));
  }).join('');
}

// `|---|---:|` under a header row is the only table syntax GFM needs.
const isTableDelim = (line) => /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(line);

const tableCells = (line) => line.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());

const startsBlock = (line) => /^(?:```|#{2,3}\s|>\s?|-\s|\d+\.\s)/.test(line) || /^---\s*$/.test(line);

function blocks(lines, toc) {
  const out = [];
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    const fence = line.match(/^```(\S*)\s*$/);
    if (fence) {
      const lang = fence[1].replace(/[^\w-]/g, '');
      const buf = [];
      for (i++; i < lines.length && !/^```\s*$/.test(lines[i]); i++) buf.push(lines[i]);
      i++; // closing fence, or end of input for an unclosed one
      out.push(`<pre><code${lang ? ` class="language-${lang}"` : ''}>${esc(buf.join('\n'))}</code></pre>`);
      continue;
    }

    // Level 1 stays out: the page template owns the <h1>.
    const heading = line.match(/^(#{2,3})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const text = plain(heading[2]);
      const id = slugify(text);
      // toc.text is escaped so a view can interpolate it straight into the page.
      toc.push({ id, text: esc(text), level });
      out.push(`<h${level} id="${id}">${inline(heading[2])}</h${level}>`);
      i++;
      continue;
    }

    if (/^---\s*$/.test(line)) { out.push('<hr>'); i++; continue; }

    if (/^>\s?/.test(line)) {
      const buf = [];
      for (; i < lines.length && /^>\s?/.test(lines[i]); i++) buf.push(lines[i].replace(/^>\s?/, ''));
      out.push(`<blockquote>${blocks(buf, toc)}</blockquote>`);
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && lines[i + 1].includes('-') && isTableDelim(lines[i + 1])) {
      const head = tableCells(line);
      const rows = [];
      for (i += 2; i < lines.length && lines[i].trim() && lines[i].includes('|'); i++) rows.push(tableCells(lines[i]));
      out.push(
        '<table><thead><tr>' + head.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead>'
        + (rows.length ? '<tbody>' + rows.map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody>' : '')
        + '</table>',
      );
      continue;
    }

    const ordered = /^\d+\.\s+/.test(line);
    if (ordered || /^-\s+/.test(line)) {
      const marker = ordered ? /^\d+\.\s+/ : /^-\s+/;
      const items = [];
      while (i < lines.length && lines[i].trim()) {
        if (marker.test(lines[i])) { items.push(lines[i].replace(marker, '')); i++; continue; }
        // an indented line continues the item it sits under
        if (/^\s+\S/.test(lines[i]) && items.length) { items[items.length - 1] += ' ' + lines[i].trim(); i++; continue; }
        break;
      }
      const body = items.map((item) => `<li>${inline(item)}</li>`).join('');
      out.push(ordered ? `<ol>${body}</ol>` : `<ul>${body}</ul>`);
      continue;
    }

    const buf = [];
    while (i < lines.length && lines[i].trim() && !startsBlock(lines[i])) buf.push(lines[i++].trim());
    out.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return out.join('\n');
}

export function render(md) {
  const toc = [];
  return { html: blocks(String(md).replace(/\r\n?/g, '\n').split('\n'), toc), toc };
}

// `---` fence, then `key: value` lines only. Anything else in there is a typo,
// not a nested document.
function frontmatter(raw) {
  const text = String(raw).replace(/\r\n?/g, '\n');
  const lines = text.split('\n');
  if (lines[0].trim() !== '---') return { fields: {}, body: text };
  const end = lines.findIndex((line, idx) => idx > 0 && line.trim() === '---');
  if (end < 0) return { fields: {}, body: text };
  const fields = {};
  for (const line of lines.slice(1, end)) {
    const pair = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
    if (!pair) continue;
    // Two spaces before # marks a trailing comment; one space can be part of a value.
    fields[pair[1]] = pair[2].trim().replace(/\s{2,}#.*$/, '').replace(/^(["'])(.*)\1$/, '$2').trim();
  }
  return { fields, body: lines.slice(end + 1).join('\n') };
}

function parse(kind, slug, raw) {
  const { fields, body } = frontmatter(raw);
  const prose = body.replace(/```[\s\S]*?```/g, ' ');
  const words = prose.split(/\s+/).filter(Boolean).length;
  const order = fields.order === undefined ? null : Number(fields.order);
  const { html, toc } = render(body);
  return {
    slug,
    title: fields.title || slug,
    description: fields.description || '',
    date: fields.date || null,
    order: Number.isFinite(order) ? order : null,
    html,
    toc,
    words,
    minutes: Math.max(1, Math.round(words / 220)),
    source: String(raw),
  };
}

const byDateDesc = (a, b) => String(b.date || '').localeCompare(String(a.date || ''));
// A page without an order sinks below the numbered ones instead of landing first.
const byOrder = (a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER);

function load(kind) {
  if (cache.has(kind)) return cache.get(kind);
  let names = [];
  if (KINDS.has(kind)) {
    // A missing directory is "no content yet", not an error: the pages that write
    // these files may not exist in every deployment.
    try { names = readdirSync(new URL(`../content/${kind}/`, import.meta.url)); } catch { names = []; }
  }
  const entries = names
    .filter((name) => name.endsWith('.md'))
    .map((name) => parse(kind, name.slice(0, -3), readFileSync(new URL(`../content/${kind}/${name}`, import.meta.url), 'utf8')));
  entries.sort(kind === 'blog' ? byDateDesc : byOrder);
  cache.set(kind, entries);
  return entries;
}

export function list(kind) {
  return load(kind).slice();
}

export function get(kind, slug) {
  return load(kind).find((entry) => entry.slug === slug) || null;
}

export function feed(origin) {
  const base = String(origin).replace(/\/+$/, '');
  const items = list('blog').map((post) => {
    const link = `${base}/blog/${post.slug}`;
    const at = post.date ? Date.parse(post.date) : NaN;
    return [
      '    <item>',
      `      <title>${xml(post.title)}</title>`,
      `      <link>${xml(link)}</link>`,
      `      <guid isPermaLink="true">${xml(link)}</guid>`,
      ...(Number.isNaN(at) ? [] : [`      <pubDate>${new Date(at).toUTCString()}</pubDate>`]),
      `      <description>${xml(post.description || post.title)}</description>`,
      '    </item>',
    ].join('\n');
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    '  <channel>',
    '    <title>Openoid</title>',
    `    <link>${xml(`${base}/blog`)}</link>`,
    `    <description>${xml(SITE_DESCRIPTION)}</description>`,
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

export function docsIndex(origin) {
  const base = String(origin).replace(/\/+$/, '');
  const lines = list('docs').map((doc) => `- [${doc.title}](${base}/docs/${doc.slug})${doc.description ? `: ${doc.description}` : ''}`);
  return lines.length ? lines.join('\n') + '\n' : '';
}

export function markdownSource(kind, slug) {
  const entry = get(kind, slug);
  return entry ? frontmatter(entry.source).body : null;
}
