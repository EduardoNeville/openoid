# 16 — The agent surface: skill, categories, blog, docs, brand

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

What monid.ai does that we do not, measured from the live site on 2026-12-14, and what we
implement instead. Constraints unchanged: Node built-ins only, no build step, no external
assets or fonts, 60 KB gzip CSS ceiling, every page readable without JS.

## What they have, and what we take from it

| theirs | evidence | ours, after this |
| `SKILL.md` with frontmatter, two setup paths (CLI, MCP), agent rules, link block | 1,732 B, `---\nname: monid\ndescription: …---` | SKILL.md gains the MCP path, four agent rules, and a links block |
| `.well-known/agent-skills/index.json` + `.well-known/api-catalog` (RFC 9727) | both 200 | both, generated from the same data as `/openapi.json` |
| `.md` twin of every page | `/index.md`, `/tools.md`, `/tutorial/….md` | `/index.md`, `/docs/:slug.md`, `/blog/:slug.md` |
| `/tools` catalog by category and provider | Nuxt route | `/categories` index (74 subjects, counts, price floor) |
| `/blog` | Nuxt route | `/blog`, `/blog/:slug`, `/blog/feed.xml` |
| `/docs` on **Mintlify** (external vendor) | `generator: Mintlify`, TOC, cards, anchors, docs sitemap | a docs system of our own: sidebar, TOC, prev/next, cards — no vendor, no external assets |
| `/rankings` (Agent Hunt, voted by agents), `/compare`, `/tutorial` | Nuxt routes | out of scope this round; `/categories` + `/blog` carry the discovery load |
| brand: electric blue `#0016D7`, three families, `/blog` `/tools` in the top nav | computed from their HTML | `/brand` page (mark, palette, type, usage), favicon set, nav gains Categories + Blog |

## Routes

| route | kind | renderer |
| `/categories` | page | `viewCategories()` |
| `/blog` | page | `viewBlogIndex()` |
| `/blog/:slug` | page | `viewPost(slug)` |
| `/blog/:slug.md` | text/markdown | raw source, frontmatter stripped |
| `/blog/feed.xml` | rss | `feed(origin)` |
| `/docs` | page | `viewDocsIndex()` — replaces today's single hand-built page |
| `/docs/:slug` | page | `viewDoc(slug)` |
| `/docs/:slug.md` | text/markdown | raw source |
| `/docs/llms.txt` | text/plain | docs index for agents |
| `/brand` | page | `viewBrand()` |
| `/index.md` | text/markdown | the home page as markdown |
| `/.well-known/agent-skills/index.json` | json | name, description, url, sha256 of SKILL.md |
| `/.well-known/api-catalog` | json | links to `/openapi.json`, `/SKILL.md`, `/llms.txt`, MCP endpoint |

Every new page is in `/sitemap.xml`. Every page keeps its own `<title>` and description, and the
docs/blog pages set `rel=canonical` from `OPENOID_PUBLIC_ORIGIN`, never from the Host header.

## Content files

`content/blog/*.md` and `content/docs/*.md`. Frontmatter between `---` lines, then Markdown.
Slug = filename minus `.md`.

```
---
title: What 4,501 MCP endpoints actually cost
description: One sentence, used for the meta description and the index excerpt.
date: 2026-12-14          # blog only
order: 1                  # docs only; the sidebar sorts on it
---
```

Markdown subset the renderer must support — nothing else: `##` and `###` (auto ids, collected into
the TOC), paragraphs, `-`/`1.` lists, fenced code with an optional language, inline code, `**bold**`,
`*italic*`, `[text](url)`, `>` blockquote, `---` rule, and GFM pipe tables. No raw HTML.

## `src/content.mjs`

```js
export function render(md)                     // -> { html, toc: [{id, text, level}] }
export function list(kind)                     // 'blog' | 'docs' -> entries, sorted (date desc | order asc)
export function get(kind, slug)                // entry | null
export function feed(origin)                   // RSS 2.0 for the blog
export function docsIndex(origin)              // text/plain index of the docs
export function markdownSource(kind, slug)     // frontmatter stripped, for the .md twins
```

Entry: `{ slug, title, description, date, order, html, toc, words, minutes, source }`.
Reads from `content/<kind>/` with `node:fs`, caches in memory after the first call.

## JSON endpoints (for the SPA)

The browser cannot import `src/content.mjs`, so the server exposes the same entries as JSON and the
views render from that. HTML is rendered once, on the server, and shipped as a string — the content is
ours and the renderer escapes it.

| route | body |
| `GET /public/v1/content/:kind` | `{ count, items: [entry] }` — `kind` is `blog` or `docs` |
| `GET /public/v1/content/:kind/:slug` | one entry, `404 not_found` if missing |

## Shared views (`public/views-content.mjs`)

One new browser-safe module that both `public/app.js` and `src/server.mjs` import. Pure functions,
no DOM, no fetch, their own `esc`/`num` helpers (do not import from app.js — that would be a cycle).

```js
export function viewCategories({ categories, providers })   // categories: [{id,name,endpoint_count,from_micros}]
export function viewBlogIndex({ posts, origin })            // posts: entries without html
export function viewPost({ post, prev, next })              // post: entry with html + toc
export function viewDocsIndex({ docs, origin })             // docs: entries without html
export function viewDoc({ doc, docs, prev, next })          // doc: entry with html + toc
export function viewBrand()                                 // static: mark, palette, type scale
```

Server rendering uses these for the shell body; `app.js` uses the same functions after fetching JSON,
so a page looks identical whether it arrived as HTML or was routed to in the browser. That is the
whole point: one markup source, two delivery paths.

## Views (`public/app.js`)

| view | markup contract |
| `viewCategories()` | `.page-head` + `.panel` + `table.cat-table` with columns subject / endpoints / from / providers. Rows link to `/c/:id`. |
| `viewBlogIndex()` | `.page-head` + `ul.post-list` > `li.post-item` > `.post-date`, `.post-title` (a), `.post-excerpt`, `.post-meta` |
| `viewPost(slug)` | `.page-head` (title, `.doc-meta` date · minutes) + `article.prose` + `nav.doc-nav` (prev/next) |
| `viewDocsIndex()` | `.page-head` + `.doc-cards` > `a.doc-card` (h2 + p) |
| `viewDoc(slug)` | `.doc-layout` > `aside.doc-side` (all docs, current `.on`) + `article.prose` + `nav.doc-toc` (h2/h3 links) + `nav.doc-nav` |
| `viewBrand()` | `.brand-mark`, `.swatches` > `.swatch` (name, hex), `.type-scale` rows |

Views must render server-side too: `src/server.mjs` renders the same HTML for crawlers, using the
same strings where practical. No `opacity: 0` resting state; no JS required to read.

## CSS contract (`public/style.css`)

New classes only, all built on the existing tokens (`--t1…--t6`, `--line`, `--ink`, `--accent`):

`.cat-table` · `.post-list` `.post-item` `.post-date` `.post-title` `.post-excerpt` `.post-meta` ·
`.doc-layout` `.doc-side` `.doc-side a` `.doc-side a.on` `.doc` `.doc-meta` `.doc-toc` `.doc-nav` ·
`.doc-cards` `.doc-card` · `.swatches` `.swatch` `.brand-mark` `.type-scale`

Responsive: the docs TOC is hidden below 1100 px, the sidebar becomes a horizontal scroller below
900 px, and nothing introduces horizontal scroll at 360 px. Budget: **+3 KB gzip maximum**.

## Nav

`index.html`: Catalog · Categories · Docs · Blog · Publish · About (`data-nav` = catalog, categories,
docs, blog, publish, about). Below 700 px keep Catalog, Categories, Docs; hide Blog, Publish, About,
and the GitHub icon (all are in the footer). Footer gains Blog, Categories, Brand, status.

## 8. What shipped

Built across three waves (content module + content + styles + shell; shared views; router + SPA).
Measured after the fact:

| surface | shipped |
| skill | `SKILL.md` 4,000 B: frontmatter, two setup paths (MCP stdio config, REST), six agent rules, link block; `/.well-known/agent-skills/index.json` carries its SHA-256 |
| categories | `/categories` and `/public/v1/categories` now share one row source: 74 subjects, count, price floor, top three providers |
| blog | 3 posts in `content/blog/`, 820–877 words, figures computed from `data/catalog.json`; `/blog`, `/blog/:slug`, `.md` twins, RSS |
| docs | 5 pages in `content/docs/`, three-column layout (sidebar 220, article 68ch, TOC 200), prev/next, `/docs/llms.txt`, `.md` twins |
| brand | `/brand`, `/icon.svg`, six-item nav, RSS autodiscovery, two `theme-color` values |
| parity | one `public/views-content.mjs` imported by both `public/app.js` and `src/server.mjs`, so the crawler and the SPA draw identical markup; `/public/v1/content/:kind` is the SPA's data path |

Cost: CSS 7,580 B gz (+1.0 KB), shared views 3,192 B gz, content JSON on demand only. Total first
load 33.3 KB gz of the 60 KB ceiling.

Three defects found by verification and fixed before commit: `views-content.mjs` was served as
`application/octet-stream` because the MIME map had no `.mjs` (the whole SPA failed to boot); the
categories `providers` column rendered empty because the view gated it behind a flag the server never
passed, and the SPA was reading `/public/v1/categories` while the server used a different row set;
and the price floor printed `$0.0001` for 90 micros — an 11% overstatement — until the formatter kept
the fifth decimal.

Not built this round: `/rankings` and `/compare` (monid has both), a vendor docs product (we own the
four surfaces instead), and per-page generated OG images.

## Build order

| wave | lanes | files (one owner each) |
| 1 | content module · blog posts · docs pages · styles · brand+shell | `src/content.mjs` · `content/blog/*` · `content/docs/*` · `public/style.css` · `index.html` + `public/icon.svg` |
| 2a | shared views | `public/views-content.mjs` |
| 2b | router · SPA wiring | `src/server.mjs` · `public/app.js` |
| 3 | tests · visual QA | `test/content.test.mjs` · screenshots at 1440/390/dark |
