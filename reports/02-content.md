# 02 — Content system: `/blog` (457 routes) and `/tutorial` (34 pages)

Scope: the prerendered content pipeline of monid.ai. All evidence is read-only HTTP GET against the
public CDN (`https://monid.ai`), decoded with local scripts. Raw evidence in `evidence/02-*`.
Build under test: `c5d77f59-b26a-4c96-bb96-de6f2f406bbd`, 855 prerendered routes.

**Headline:** the blog is **not** a plain Markdown site. It is Nuxt Content **v3.5.0** with **four
SQLite-backed collections** (`blogGuides` 315, `blogUnlisted` 78, `blog` 4, `legal` 2 = **399 docs**),
whose **complete SQL dumps (body AST included) are served unauthenticated** at
`/__nuxt_content/<collection>/sql_dump.txt`. `/tutorial` is the opposite: 34 hardcoded Vue pages with
**no** content collection and **no** `_payload.json` data at all.

---

## 1. Real inventory (from the prerendered route list, not from links)

Sources: `/tmp/rea-monid/pages.xml` (847 URLs, `@nuxtjs/sitemap v8.2.1`) + `/tmp/rea-monid/buildmeta.json`
(855 routes). Blog branch = **457** routes, tutorial branch = **35**.

| Route class | Count | Backing store | `_payload.json` | Notes |
|---|---:|---|---|---|
| `/blog` | 1 | `blogGuides` query (`blog-list`) | 207,474 B | index, 319 items |
| `/blog/page/N` (N=2..14) | 13 | same query, same payload | 207,474 B | **`/blog/page/1` is 404** |
| `/blog/guides/<slug>` | 315 | collection `blogGuides` (`.md`) | ~233 KB each | the live corpus |
| `/blog/<slug>` — unlisted | 78 | collection `blogUnlisted` (`.md`) | 19–27 KB | era-2 posts, hidden from index |
| `/blog/<slug>` — announcements | 4 | collection `blog` (`.md`) | 6.0–6.3 KB (1 of 4: 69 B) | June 2026 launches |
| `/blog/<slug>` — campaign landings | 46 | **no collection** (hardcoded `.vue`) | 69 B (42) / 207 KB (4) | "Claude for X", "Stop subscribing to Y" |
| **blog total** | **457** | | | 443 articles + index + 13 pagers |
| `/tutorial` | 1 | hardcoded `.vue` | 1,115 B (provider-name map only) | hub |
| `/tutorial/how-to-*` | 34 | hardcoded `.vue` | **69 B = `{}`** | zero CMS data |

Cross-check that nothing is missed — set arithmetic over all 443 article routes vs all 399 content
records + 46 landings returns an **exact** match (`evidence/02-unlisted-payload-sizes.json`,
`evidence/02-sqldump-*.sql`):

```
315 blogGuides + 78 blogUnlisted + 4 blog + 46 hardcoded landings = 443 article routes  ✓
```

Neighbouring branches (for the funnel later): `/tools` 282, `/compare` 29, `/lp` 17, `/free-tools` 15,
`/legal` 2, plus 10 one-off pages.

### 1.1 Sampling — 8 records across sizes and eras

| Path | Collection | Published | readTime (claim) | Body nodes | Body words | Payload B | Era |
|---|---|---|---:|---:|---:|---:|---|
| `/blog/minimax-is-now-available-on-monid` | `blog` | 2026-06-24 | *null* | 12 | 158 | 6,046 | 0 – hand-written launch |
| `/blog/500-linkedin-emails-without-sales-navigator` | `blogUnlisted` | 2026-07-15 | *null* | 48 | 1,491 (HTML) | 20,933 | 1 – unlisted narrative |
| `/blog/guides/ad-agent-auction-outside-the-account` | `blogGuides` | 2026-08-30 | 5 min | 86 | — | — | 2 – early guide |
| `/blog/guides/best-people-data-apis` | `blogGuides` | 2026-11-30 | 7 min | 86 | 2,263 | 240,793 | 2 – listicle |
| `/blog/guides/how-to-evaluate-apollo-pricing-for-your-lead-list` | `blogGuides` | 2026-11 | 5 min | 102 | 2,676 | 242,432 | 2 – pricing |
| `/blog/guides/mcp-vs-api-for-ai-agents` | `blogGuides` | 2026-11 | 5 min | 93 | 2,677 | 241,754 | 2 – explainer |
| `/blog/guides/threads-search` | `blogGuides` | 2026-12-07 | 10 min | 82 | 1,963 | 233,125 | 2 – newest |
| `/blog/guides/always-on-personal-ai-agent` | `blogGuides` | 2026-12-02 | 25 min | 180 | 5,216 | 404,067 | 2 – outlier, 1 human byline |

---

## 2. The complete post record schema

Authoritative DDL, recovered from the public SQL dump
(`GET https://monid.ai/__nuxt_content/blogGuides/sql_dump.txt` → base64 → gzip → SQL):

```sql
CREATE TABLE IF NOT EXISTS _content_blogGuides (
  id TEXT PRIMARY KEY, "title" VARCHAR, "author" VARCHAR NULL,
  "authorLinkedIn" VARCHAR NULL, "body" TEXT, "category" VARCHAR NULL,
  "cover" VARCHAR NULL, "description" VARCHAR, "draft" BOOLEAN NULL,
  "extension" VARCHAR, "image" VARCHAR NULL, "launchCta" TEXT NULL,
  "listingCover" VARCHAR NULL, "meta" TEXT, "navigation" TEXT DEFAULT true,
  "ogImage" TEXT NULL, "path" VARCHAR, "publishedAt" VARCHAR,
  "readTime" VARCHAR NULL, "seo" TEXT DEFAULT '{}', "skill" VARCHAR NULL,
  "stem" VARCHAR, "tags" TEXT NULL, "toolCategory" VARCHAR NULL,
  "updatedAt" VARCHAR NULL, "__hash__" TEXT UNIQUE);
-- _content_info: version "v3.5.0--BY28_DeK5oBO2cmXG-OG2GecNlI6Cxx_-BnKFHh4iaA"
```

`blog`, `blogUnlisted` share the identical 25-column shape. `legal` is a smaller shape
(`title, body, description, extension, lastUpdated, meta, navigation, path, seo, stem, __hash__`).

### 2.1 Annotated record (real, trimmed) — `GET /blog/guides/threads-search/_payload.json`

```jsonc
"blog-guide-/blog/guides/threads-search": {
  "id":        "blogGuides/blog/guides/threads-search.md",  // <collection>/<repo path>.md  → source is Markdown
  "title":     "Threads Search: Find Public Posts by Keyword",
  "author":    "Jasper Li",                                  // string only, no author object/avatar
  "authorLinkedIn": "https://www.linkedin.com/in/zongrong-jasper-li-61457b287/", // feeds JSON-LD sameAs
  "body": { "type": "minimark", "value": [ /* node array, see §3 */ ], "toc": { /* see §3.2 */ } },
  "category":  "Social and creators",                        // 9 fixed values, see §2.2
  "cover":     "/img/blog/threads-search.png",               // og:image + card fallback
  "description": "Find public Threads posts by keyword, …",  // index card + meta description + JSON-LD
  "draft":     false,                                        // 0 drafts in any collection
  "extension": "md",                                         // proves .md source, never shipped
  "image":     null,                                         // always null in all 315
  "launchCta": null,                                         // always null in all 315
  "listingCover": "/img/blog/threads-search-card.png",       // 2:1 index card, separate from cover
  "meta":      {},                                           // dead slot: {} in all 315
  "navigation": true,
  "ogImage":   null,                                         // null in all 315 (only `blog` uses it: {"url": "…og.png"})
  "path":      "/blog/guides/threads-search",                // canonical route
  "publishedAt": "2026-12-07",                               // DATE STRING, not datetime; drives sort
  "readTime":  "10 min",                                     // free-text string, see §8 item 4
  "seo":       { "title": "…", "description": "…" },         // overrides; identical to title/description here
  "skill":     null,                                         // always null in all 315
  "stem":      "blog/guides/threads-search",                 // path w/o /blog prefix, no extension
  "tags":      ["threads search", "social listening", "social media research"],
  "toolCategory": "threads",                                  // → /tools/threads, the monetisation hook
  "updatedAt": "…",                                           // NULL in 177, ≠ publishedAt in 131
  "__hash__":  "q_nt5f0bC0j4LOFyup7e6eQPwt9hR5v1wx6kukvE4SA"  // content-addressed cache key
},
"blog-guide-related-/blog/guides/threads-search": [ /* 319 items — see §4.3 */ ]
// key prefix = collection alias: blogGuides→"blog-guide", blog/blogUnlisted→"blog"
```

**No field exists** for: author bio/avatar, series, canonical override, hero video, comment count,
locale/translations, featured flag, revision history, or arbitrary front-matter passthrough
(`meta` is the catch-all and is `{}` everywhere — the schema reserved it and never used it).

### 2.2 Taxonomy reality

`category` — 9 live values, mutually exclusive (`evidence/02-rows-blogGuides.json`):

| category | posts | | category | posts |
|---|---:|---|---|---:|
| Sales and GTM | 74 | | Cars and property | 22 |
| Reading the web, and agents | 59 | | Commerce and pricing | 20 |
| SEO, GEO and news | 50 | | Finance and markets | 9 |
| Social and creators | 50 | | Research and diligence | 7 |
| Generating media | 24 | | *(+ `Product` ×4 in the `blog` collection)* | |

`tags` — free-form, 3–5 per post, **no vocabulary control**: 1,100 distinct strings for 1,411 slots, so
~78 % of tags are used exactly once (singular/plural and case duplicates abound, e.g. `social listening`
vs `social media research`). Tags are index-only: `/blog/tag/<x>` is a 404.

`toolCategory` — 88 distinct values on 315 posts, 1 null. This is the join key to `/tools/<slug>` and it
**mixes categories and providers** (`people-enrichment` 18, `web-extraction` 16, `company-enrichment` 14,
`seo` 13, `ai` 12, `instagram` 12, `zillow` 11, `linkedin` 10, `apify` 7, `serpapi` 7, `real-estate` 7).
There is no `type` column distinguishing "category" from "vendor" — the taxonomy is flat.

`blogUnlisted` uses a **completely different, older taxonomy** (`Sales & enrichment` 23, `Social data` 17,
`Search & RAG` 10, `Ecommerce`, `Generative media`, `Local data`, `Ads intelligence`, 8 nulls) and different
bylines (`The Monid Team` ×68, `Zongrong Li` ×9, `EveryInfra` ×1). The two collections are not
schema-compatible; a migration would have to re-derive categories.

---

## 3. Where the body lives, and which copy is authoritative

**Both, from one source: the payload is primary, the HTML is its SSR render.**

- The payload carries the body as a **Nuxt Content `minimark` AST** — a JSON node array, not HTML and not
  Markdown: `{"type":"minimark","value":[…82 nodes…],"toc":{…}}`.
- The HTML carries the rendered output of that same AST, inline in the SPA shell.
- Proof of identity: the last payload text node (a Shiki `<style>` payload) appears **verbatim** in the
  prerendered HTML (`evidence/02-post_blog_guides_threads-search.html`), and every sampled post's body
  word count is ≤ the HTML article word count (ratio 1.15–1.59, the excess being breadcrumb/related
  chrome).
- `/blog/guides/threads-search.md` → **404**. The Markdown source is never published; only the compiled
  AST and its HTML exist for posts.

**Authority rules actually observed:**

| Reader | Source | Consequence |
|---|---|---|
| Browser (post-hydration) | `_payload.json` body AST → Vue render | payload wins |
| Crawler / no-JS | prerendered HTML | HTML is a frozen build artifact — content changes require a rebuild |
| 46 `/blog/<slug>` campaign landings | **HTML only** (payload is `{}`) | unmodifiable without redeploy; nothing to query |
| 78 `blogUnlisted` posts | payload (`blogUnlisted`) | queries as normal |

The AST also carries **inline presentation**: every paragraph has
`{"style":"font-size:15px !important;line-height:1.6 !important;margin:0 0 16px;color:inherit;"}` and every
document has one top-level `style` node holding Shiki CSS with **randomly-hashed class names**
(`.sBMFI`, `.sfazB`, `.sMK4o`). That is why a 2,500-word post weighs 240 KB of JSON.

### 3.1 Node grammar (top-level counts across all 315 bodies)

| Node | Count | Meaning |
|---|---:|---|
| `p` | 14,241 | paragraph (all carry the inline `style` string) |
| `h3` | 4,427 | subsection |
| `h2` | 2,873 | section (9–15 per post) |
| `pre` | 1,983 | code block; stores **raw `code` prop AND a highlighted `code` child** (double payload) |
| `faq-item` | 1,839 | `{q:"…"}` + children → auto JSON-LD `FAQPage` |
| `table` | 770 | comparison/pricing tables |
| `ul` / `ol` | 435 | |
| `tool-cta` | 341 | `{category:"search", title:"…"}` → CTA card to `/tools/<category>` |
| `style` | 314 | per-document Shiki CSS |
| `skill-prompt` | 134 | `{prompt:"paste this into your agent …"}` |
| `blockquote` | 104 | |
| `pull-quote` | 3 | `{}` + children |

`faq-item`, `tool-cta`, `skill-prompt`, `pull-quote` are **custom MDC components** — they exist only
because the source is MDC-flavoured Markdown compiled at build time. Runtime config confirms the component
map (`prose`, `callout`, `card`, `tabs`, `steps`, `code-group` …) plus
`highlight: {highlighter:"shiki", shikiEngine:"oniguruma", langs:["js","jsx","json","ts","tsx","vue","css","html","bash","md","mdc","yaml"], noApiRoute:true}`
and `content: {wsUrl:""}` in `window.__NUXT__.config.public`.

### 3.2 TOC

`body.toc = {title:"", searchDepth:2, depth:2, links:[{id,depth,text,children:[…]}]}` — h2 with nested h3,
rendered as a sticky anchor nav (`h2:true, h3:true, h4:true` anchors per config). Median **9** top-level
entries, range 8–15. The TOC is generated by the same build step, so anchors match the AST ids exactly.

### 3.3 Head/SEO surface (post HTML)

- `<link rel="canonical" href="https://monid.ai/blog/guides/threads-search">` — self-referential on every
  orphan and landing page too (no redirects, no cross-canonicals).
- `og:type=article`, `og:title`, `og:description`, `og:url`; `og:image` = **`ogImage.url` when set, else
  `cover`** (proved both ways: `/blog/guides/threads-search` ships `cover`, `/blog/minimax-is-now-available-on-monid`
  ships `/img/blog/minimax-is-now-available-on-monid.og.png` from `ogImage`); plus `article:published` /
  `article:modified` (= `publishedAt` / `updatedAt`).
- **Two JSON-LD blocks**: `Article` (headline, datePublished, dateModified, `author` as `Person` with
  `sameAs` = `authorLinkedIn`, publisher Organization Monid) and `FAQPage` built from the `faq-item` nodes.
- No `BreadcrumbList`, no `HowTo`, no `speakable`.

---

## 4. `/blog` index and pagination

### 4.1 Mechanics

| Property | Value | Evidence |
|---|---|---|
| Items in index payload | **319** (315 guides + 4 announcements) | `GET /blog/_payload.json` |
| Page size | **24** | 24 `<a class="card">` on `/blog` and `/blog/page/2`; page 14 has 7 |
| Total pages | **14** | label `319 posts · page 1 of 14` |
| Pagination style | **real prerendered routes**, not a router query | `/blog/page/2`..`/blog/page/14` in `pages.xml` |
| `/blog/page/1` | **404** (no redirect to `/blog`) | `curl -o /dev/null -w %{http_code}` |
| `/blog/page/0`, `/blog/page/15`, `/blog/page/99` | 404 | same |
| Sort | `publishedAt` **DESC**, then `path` **ASC** | 82/82 date groups strictly ascending by path |
| Filters | 10 category chips, `<button>` only — **no URLs** | `/blog/category/sales-and-gtm` → 404 |
| Author pages | none | `/blog/author/jasper-li` → 404 |
| Tag pages | none | `/blog/tag/apollo` → 404 |

### 4.2 Index payload vs post payload

Both are Nuxt devalue flat arrays (`[{"data":1,"prerenderedAt":207474}, ["ShallowReactive",2], …]`), decoded
with `evidence/02-devalue.py`. The index item schema is a **projection**, 11 of the 25 fields:

```json
{"path","title","description","publishedAt","author","category","tags","readTime","cover","listingCover","image"}
```

i.e. the card contract only — **no `body`, no `toc`, no `toolCategory`, no `__hash__`**. That is a deliberate
split: 207 KB instead of 315 × 240 KB.

Transport detail: payloads are fetched with the build id as a cache-buster
(`https://monid.ai/blog/_payload.json?c5d77f59-b26a-4c96-bb96-de6f2f406bbd` — 20 such requests in
`/tmp/rea-monid/scenario-net.json`), but the HTML's own `data-src="/blog/_payload.json?"` interpolates an
**empty** build id, so the first client fetch is cache-keyed differently from the inlined hint. The same
capture shows **zero** requests to `/__nuxt_content/*` — the public SQL dumps are build leftovers, not a
runtime dependency.

### 4.3 The pagination defect

`/blog/page/N/_payload.json` is **byte-identical to `/blog/_payload.json` except `path` and
`prerenderedAt`** (`cmp` → first difference at byte 207,468, the final integer). Pagination therefore has
two inconsistent implementations living together:

- **SSR**: page N's HTML is prerendered with the correct 24-item slice, and the pager links to real routes.
- **Hydration**: the client receives all 319 items and must re-slice locally; the inlined
  `<script id="__NUXT_DATA__">` even carries `{"blog-list":-1}` (devalue `-1` = undefined), so the client
  *cannot* render before the payload fetch resolves.

Same root cause as the biggest payload defect:

> **86.3 % of every post payload is a duplicate of the blog index.** Each post payload ships
> `blog-guide-related-<path>` containing **all 319 records** (201,294 B of a 233,125 B payload). It is named
> "related" but is unfiltered — the page shows a "related" strip, yet the data behind it is the whole
> corpus. A post page therefore costs 61.5 KB gzipped where ~8 KB would do.

Compression: `/blog/_payload.json` 207,474 B raw → **52,565 B gzip**; post 233,125 B → **61,508 B**.

### 4.4 Index HTML quality

The index is server-rendered properly for SEO (24 `<a class="card">` with title, excerpt, author, date,
category, `loading="lazy"` card image, absolute hrefs), the pager is a real `<nav aria-label="Blog pages">`
with `rel="prev"`/`rel="next"` and `aria-current="page"`, and `pages.xml` embeds **all 319 card images** as
`image:image` entries for the `/blog` URL. Cards are *not* lazy-mounted, so no infinite scroll.

---

## 5. `/tutorial` — a different system entirely

| Property | Finding | Evidence |
|---|---|---|
| Routes | 1 hub + **34** pages (`/tutorial/how-to-monid-*` ×33, `/tutorial/how-to-use-monid-in-muse`) | `pages.xml` |
| CMS | **none** — `tutorial` is not a collection (`/__nuxt_content/tutorial/sql_dump.txt` → 404) | status probe |
| Payload | `{}` (69 B) for every page; the hub only ships `tutorial-hub:provider-names` (41 slug→label pairs) | `evidence/02-tut-seo-payload.json` |
| Mechanism | hand-written Vue SFCs with hardcoded prose, prerendered | `data-v-33786902` scoped styles, 0 CMS queries |
| Size | 182–202 KB HTML, **1,591–2,862 words** of prose, exactly 5 `<h2>` + 10 `<h3>` on all 34 (outlier: `how-to-use-monid-in-muse`, 140 KB / 986 words) | `evidence/02-tutorial-inventory.json` |
| Consistency | identical template: hero → 5 sections → pricing table → "works with" provider strip | all 34 |
| Rendering | `prose` MDC classes present but no MDC nodes — the prose is static template markup | HTML |
| Markdown twins | **yes** — `/tutorial.md` (6,133 B) and `/tutorial/<page>.md` (9,865 B) served as `text/markdown` | status probe |
| Count claim | `/tutorial.md` says "**34** how-to guides"; 34 article routes ✓ | `GET /tutorial.md` |

### 5.1 Does `/tutorial/*` deep-link `/tools/<slug>` or endpoint ids?

**No to both.**

- **0** `href="/tools/…"` on all 34 pages (`evidence/02-tutorial-inventory.json`: `tool_links: []` for every
  route). Only the global nav's `/tools` appears.
- **0** outbound links to endpoint pages. Endpoint ids appear **as plain text only**, e.g. on
  `/tutorial/how-to-monid-seo`: `site-explorer/backlinks-stats`, `site-explorer/organic-keywords`,
  `serp-overview/serp-overview`, `keywords-explorer/related-terms`, `google/search` — rendered in a pricing
  table as `Provider endpoint args … $price`, not links.
- Each tutorial links **2 specific blog posts** + `/blog` (4 blog hrefs total). The funnel direction is
  **tutorial → blog post**, not → tool page.
- Multi-modal: `/tutorial.md` is a machine-readable index of all 34 with `title: description` one-liners.

So tutorials are SEO/answer-engine assets pointing at blog posts; the blog posts are what converts to
`/tools/*`. Inverted relative to what the IA implies.

---

## 6. Authoring pipeline

### 6.1 Verified probes (HTTP status, `monid.ai`)

| Path | Status | Type | Reading |
|---|---:|---|---|
| `/rss.xml` | **200** | `application/xml` 1,814 B | exists but **stale/decorative**, §6.3 |
| `/feed.xml`, `/blog/rss.xml`, `/atom.xml` | 404 | text/html (Nuxt 404) | no alternates |
| `/sitemap.xml` | 200 | `application/xml` 434 B | sitemap **index** → `pages.xml`, `docs/sitemap.xml` |
| `/sitemap_index.xml` | 200 | same 434 B | alias |
| `/pages.xml` | 200 | 854,930 B | 847 URLs, 630 with `<lastmod>`, 457 blog URLs |
| `/docs/sitemap.xml` | 200 | 18,796 B | Mintlify (other slice) |
| `/__sitemap__/style.xsl` | 200 | `application/xslt+xml` | `@nuxtjs/sitemap` v8.2.1, generated 2026-12-08T03:12Z |
| `/api/_content/query` | **404** | | content API route disabled in prod |
| `/__nuxt_content/blogGuides/sql_dump.txt` | **200** | `text/plain` **3,176,748 B** | ⚠ public content DB |
| `/__nuxt_content/blogUnlisted/sql_dump.txt` | 200 | 468,476 B | 78 records |
| `/__nuxt_content/blog/sql_dump.txt` | 200 | 4,896 B | 4 records |
| `/__nuxt_content/legal/sql_dump.txt` | 200 | 17,080 B | 2 records (`terms`, `privacy`) |
| `/__nuxt_content/tutorial/sql_dump.txt` | 404 | | confirms §5 |
| `/blog/guides/threads-search.md` | 404 | | Markdown source not published |
| `/blog.md`, `/compare/*.md`, `/sitemap.md` | 404 | | |
| `/tools.md`, `/tutorial.md`, `/tutorial/<page>.md` | **200** | `text/markdown` | LLM twins for tools + tutorials **only** |
| `/llms.txt` | 200 | 14,092 B | marketing doc; **1** mention of `/blog` — blog not surfaced to agents |
| `/llms-full.txt` | 200 | 51,326 B | |
| `/blog/author/*`, `/blog/category/*`, `/blog/tag/*` | 404 | | no taxonomy routes |
| `/blog/page/1` | 404 | | off-by-one in pagination |

### 6.2 The pipeline, reconstructed

```
private repo (NOT github.com/monid-ai/monid — that is the connector catalog, 5,146 files, 0 content/)
  content/blog/guides/*.md        → collection blogGuides   (315)   path /blog/guides/<file>
  content/blog/*.md              → collection blogUnlisted  (78)   path /blog/<file>
  content/blog/announcements/*.md→ collection blog           (4)   path /blog/<file>
  content/legal/*.md             → collection legal          (2)
        │  MDC (custom components: faq-item, tool-cta, skill-prompt, pull-quote)
        │  + Shiki (oniguruma, 12 langs) + per-doc inline styles + TOC extraction
        ▼
  Nuxt Content v3.5.0 → SQLite → _payload.json (devalue minimark AST) + prerendered HTML
        ▼
  S3 + CloudFront, 855 routes, build id c5d77f59-…
```

Verified components: `extension:"md"` on every record (source format), `id:"<collection>/<path>.md"`
(source tree shape), `__hash__` (content hash → cache/rebuild trigger), `@nuxtjs/sitemap v8.2.1`
(generator string in `sitemap.xml`), Nuxt Content `v3.5.0` + `structureVersion`/checksum rows in
`_content_info`, MDC config in `__NUXT__.config.public.mdc`.

NOT present: any headless CMS (no Sanity/Contentful/Strapi host in the HTML or `scenario-net.json`), no
editor route, no preview/draft flag in use (`draft` is `NULL`/`false` on all 399 records), no git-based
publish webhook observable from outside.

### 6.3 RSS is a hand-maintained fossil

`GET /rss.xml` = hand-written RSS 2.0, **4 items total** — exactly the `blog` collection (June 24 – Jul 7,
2026) and nothing from the 315 posts published since. Defects visible in the bytes:

- No `<generator>`, no `xmlns:content`, no `<lastBuildDate>` → not generated by the Nuxt build.
- Item 3's title contains a **literal newline** — and so does the record in `_content_blog`
  (`"Introducing\nClaude for 3D models"`), which leaks to `<title>`, `og:title` and renders the `<h1>` as
  `IntroducingClaude for 3D models` (no space). `GET /blog/introducing-suzanne-chatgpt-for-3d-models`.
- Item 1 (`Akta Pro`) has an empty `<description>` while its record has one — the feed is hand-copied, not
  derived.

Conclusion: the feed is a Dec-2026-dead artifact from the first week of the blog; nothing consumes it.

### 6.4 Sitemap `lastmod`

630/847 URLs carry `<lastmod>` (397/457 for blog). Formats are **inconsistent**: full ISO-8601
(`2026-11-24T05:20:05Z`), bare date (`2026-07-16`), and absent entirely on 217 URLs (the 46 campaign
landings and part of `/tools`). `updatedAt` is the likely source, but 177/315 guides have `updatedAt = NULL`
yet still emit a `lastmod` — so blog `lastmod` is probably build time, not edit time.

---

## 7. Funnel role: what the 319 index posts actually are

### 7.1 By title archetype (315 `blogGuides`; rules in `evidence/02-classification.json`)

| Archetype | Posts | Share | Example |
|---|---:|---:|---|
| Task how-to ("How to …") | 114 | 36 % | *How to Give Your AI Agent an Email Inbox with AgentMail* |
| Vendor-neutral explainer | 114 | 36 % | *Address Autocomplete API: Complete a List of Partial Addresses* |
| Alternative roundup | 23 | 7 % | *Apify Alternatives: You Probably Want a Different Way to Buy It* |
| Vendor pricing breakdown | 20 | 6 % | *How to Evaluate Ahrefs Pricing for Your SEO Task* |
| Best-of listicle | 15 | 5 % | *The Best AI Browser Agents for Authenticated Workflows in 2027* |
| Head-to-head | 12 | 4 % | *Ahrefs vs KWFinder: Pull Ahrefs Link Data Without a Seat* |
| Question explainer | 9 | 3 % | *Rotating Proxy for AI Agents: Do You Need One or a Fetch Call?* |
| Vendor API how-to | 8 | 3 % | *How to Use the GitHub API for Repository Data* |

**Answer to the question as asked:** these are **search-demand pages, not provider landing pages.**
Only **78 (25 %)** are explicitly vendor-anchored (alternative 23 + pricing 20 + best-of 15 + vs 12 +
API how-to 8); **237 (75 %)** are job/task/explainer content that merely *routes* to a tool page. The
provider-landing
function is served by the **46 hardcoded `/blog/<slug>` campaign pages** (20 × `claude-for-*`,
1 × "Stop subscribing to Apollo", the `seedance-2*` / `minimax-h3-max` / provider pages), which are
deliberately **excluded** from the index.

### 7.2 By monetisation target

| Metric | Value |
|---|---:|
| Posts with ≥1 `/tools/*` link in the body | **313 / 315** |
| Links to `/tools/<slug>` in bodies | **2,024** |
| Distinct `/tools/*` targets | **125** of 282 `/tools` routes (44 %) |
| Most-linked target is a *category*-shaped slug (`web-extraction`, `people-enrichment`, `seo`) | 284 |
| Most-linked target is a *provider*-shaped slug (`apify`, `zillow`, `ahrefs`) | 29 |
| Posts with no `/tools/*` link at all | 2 |
| `?ref=blog-<slug>-{inline,cta-bottom}` attributed links | **1,491** across **134** posts |
| `tool-cta` blocks (structured CTA cards) | 341 (median 1/post, max 3) |
| `skill-prompt` blocks ("paste this into your agent") | **134** posts |
| Links to `/docs` | 389 |
| Links to `https://monid.ai` (homepage, ref-tagged) | 931 |
| External (outbound, non-monid) links | 2,522 |

Top inbound blog targets: `/tools/apify` 114, `/tools/web-extraction` 97, `/tools/serpapi` 94,
`/tools/company-enrichment` 91, `/tools/people-enrichment` 82, `/tools/dataforseo` 81, `/tools/zillow` 74,
`/tools/litescrape` 63, `/tools/web-search` 62, `/tools/ahrefs` 60.

So the funnel is **blog post → category page (mostly) → endpoint → `?ref=` attribution**, with a
copy-paste agent prompt as the conversion device. The `ref` encoding (`blog-<stem>-inline`,
`blog-<stem>-cta-bottom`) is the only first-party attribution mechanism visible, and it is a query param on
a static link — trivially spoofable, no signed token.

### 7.3 Volume and cadence (this is the "content factory" signal)

| Month | `blogGuides` | `blogUnlisted` |
|---|---:|---:|
| 2026-06 | 0 | 0 (4 in `blog`) |
| 2026-07 | 4 | **65** |
| 2026-08 | 73 | 12 |
| 2026-09 | 57 | 0 |
| 2026-10 | 38 | 1 |
| 2026-11 | **119** | 0 |
| 2026-12 (7 days) | 24 | 0 |

- **774,053 words** total in `blogGuides`; median **2,484** words/post, range 1,604–3,834 (a word budget,
  not natural variance).
- **314 / 315** posts end with the identical heading sequence `…, <"When is another route a better fit?"
  | "When should you use something else?" | "Which tool fits the job?">, "Conclusion", "FAQ"`. 306 have ≥3
  question-form `<h2>`s. Exactly **one** post (`always-on-personal-ai-agent`, by Shawn Esquivel, 25 min,
  180 nodes) breaks the template — the only post that looks human-written.
- **6 FAQ items** per post (median; 0–9), 1,839 total → 1,839 `FAQPage` questions generated to farm SERP
  features.
- Bylines: **255 "Jasper Li" / 59 "Shengkun Ye" / 1 "Shawn Esquivel"**. Two names carry 99.7 % of 774k
  words; every post attributed to a named person carries the same
  `authorLinkedIn` (`zongrong-jasper-li-…` for all 255) — a persona, not a staff writer.

Verdict: **programmatically generated, template-locked, byline-attributed SEO content** at 38–119
posts/month (peak 119 in Nov 2026), with a human-written outlier. The `blogUnlisted` collection is era-1 of the same programme
(July spike, older taxonomy, team byline), retired from the index but kept live and still receiving **172
internal links from live guides** (166 to `blogUnlisted`, 6 to landings).

---

## 8. Defects found (all verified, not inferred)

1. **Public content DB.** `/__nuxt_content/{blogGuides,blogUnlisted,blog,legal}/sql_dump.txt` serve the
   full SQLite dump — every body AST, every byline, every unpublished-looking field — with no auth and no
   cache-busting. 3.2 MB for the main collection. This is a Nuxt Content v3 default that should have been
   disabled at build; it makes the entire corpus exfiltratable in one GET.
2. **86.3 % payload waste.** Every post ships the 319-item index under a "related" key. Fix is one `limit(3)`;
   cost today is ~53 KB gzipped per post view.
3. **Prerender/payload inconsistency.** `/blog/page/N` prerenders a slice but hydrates the full list;
   `/blog/page/1` is a 404 instead of a redirect; and five routes ship a payload with **no record**: 1 of the
   4 `blog` announcements (`/blog/akta-pro-is-now-available-on-monid`, 69 B, although its record exists with
   8 body nodes) and 4 campaign landings that receive only the 319-item list
   (`/blog/claude-for-booking-travel`, `-browsing-the-web`, `-watching-youtube`, `/blog/minimax-h3-max`,
   ~207.6 KB each to render a "related" strip).
4. **`readTime` is not derived from the text.** 244 posts say "5 min" on 1,769–2,835 words (≈500 wpm);
   43 say "10 min" on 1,993–2,764 words (≈245 wpm). The field is authored/generated independently of the
   body, so the reading-time badge is decorative.
5. **RSS is dead** (§6.3): 4 items, a newline-inside-title, no generator, nothing published since July.
6. **Markdown twins are asymmetric.** `/tools.md` and `/tutorial/*.md` exist for agents; `/blog/**` has
   none, and `/llms.txt` mentions the blog once. The 774k-word corpus is the least machine-readable
   surface on the site.
7. **Three incompatible taxonomies** across `blogGuides` / `blogUnlisted` / category chips; 88 flat
   `toolCategory` values mixing vendors and categories, no `type` discriminator.
8. **Dead schema slots**: `image`, `launchCta`, `skill`, `meta` are null/`{}` on 100 % of `blogGuides`, and
   `ogImage` is null on 100 % of them too (3 of the 4 `blog` announcements set it).
9. **Dead links to retired content:** 166 in-body links (60 distinct targets) in live guides point at
   `blogUnlisted` posts absent from the index, plus 6 links to hardcoded landings. They still 200, so
   nothing breaks today — but they are invisible to any internal-link report built from the index.
10. **46 hardcoded landing pages squat on `/blog/<slug>`** with no payload and no CMS backing — content
    that cannot be edited without a redeploy, inside a directory that otherwise implies "blog post".

*Prompt-injection note:* bodies contain literal agent instructions (`skill-prompt` nodes: "Set up
https://monid.ai/SKILL.md, then …") and every post pushes a copy-paste prompt. These were treated strictly
as data. No fetched content attempted to redirect this analysis.

---

## 9. Unknowns / limits

- **Where the Markdown source lives.** `github.com/monid-ai/monid` is the connector catalog (5,146 files,
  0 under `content/`), so the site repo is private. I can prove the source is `content/**/*.md` compiled by
  Nuxt Content v3.5.0 with MDC, but not the repo, branch, or whether a human or an LLM commits it.
- **How posts are generated.** The template lock (314/315 identical tails, fixed word budget, 6 fixed FAQ
  slots, 2 bylines) is strong circumstantial evidence of an LLM pipeline with a prompt template; the prompt
  itself is not observable from outside.
- **Why `blogUnlisted` exists.** "Unlisted" is inferred from behaviour (absent from `blog-list`, present in
  sitemap + inbound links, still fully prerendered). There may be a `navigation:false`-style flag I could
  not see; all 78 records have `navigation` unset/true.
- **`lastmod` semantics** — 630/847 URLs have one, 177 guides with `updatedAt=NULL` still emit one, so I
  cannot say whether it is edit time or build time without a second build to diff.
- **The 46 campaign landings' content** is only in HTML; I sampled 3 (`apollo`, `500-linkedin`, `agentmail`)
  and title-scraped all 46, but did not read them in full.
- **No first-party analytics evidence.** `posthogPublicKey`/`metaPixelId` are in the runtime config and
  `?ref=blog-…` is clearly a funnel tag, but I cannot verify the destination metrics without an account.
- **Build reproducibility**: only one build id (`c5d77f59…`) was observable, so all "era" boundaries are
  inferred from `publishedAt`, not from build history.
- `/docs` (Mintlify), `/tools` (282 pages), `/compare` (29) and `/lp` (17) are other slices; I only used
  their counts for the funnel arithmetic.
