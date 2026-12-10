# 06 — Documentation Site (Mintlify) & Agent-Facing Discovery Surface

Probe date: 2026-12-08 (all timestamps UTC). Engine: direct HTTPS GETs from the host plus the
prior capture set in `/tmp/rea-monid/`. Everything below is a public, unauthenticated read.
Raw evidence: `evidence/06-artifacts/` (`matrix.tsv`, `raw/`, `pages/`, `md/`, `mint-config-from-home.json`).
No POST to `/v1/run`, no keys, no installs, no writes to any account.

---

## 1. Two deploys, two contracts

| Surface | Host/origin evidence | Config owner |
|---|---|---|
| `monid.ai/*` (apex) | `server: AmazonS3`, `x-amz-version-id`, `via: …cloudfront.net`, `x-amz-cf-pop: HIO52-P4`, `vary: Accept` | Nuxt 3 build `c5d77f59-b26a-4c96-bb96-de6f2f406bbd`, 855 prerendered routes (`/tmp/rea-monid/buildmeta.json`) |
| `monid.ai/docs/*` | `server: cloudflare`, `cf-cache-status: HIT`, `x-mint-proxy-version: 1.0.0-prod`, `x-version: dpl_AFujb4o283C5pBG8QnKDxdPKRMbb`, `x-served-version: dpl_…` | Mintlify on Cloudflare → Vercel |
| `monid.ai/SKILL.md` | `x-github-request-id`, `x-github-edge-region: westus2`, `via: 1.1 varnish`, `x-served-by: cache-bfi-…`, `cache-control: max-age=300`, `content-security-policy: default-src 'none'; … sandbox` | **GitHub**, proxied through CloudFront — not part of the Nuxt/S3 build |

The three surfaces are separate code paths with separate discovery artifacts, and they
disagree with each other (§4, §7).

`/docs` pages all return `cache-control: no-store, no-cache, must-revalidate, max-age=0`
while `cf-cache-status: HIT` — the CDN caches what the origin forbids caching.

---

## 2. Docs tree: 131 indexed pages, ~143 reachable pages

Four independent enumerations, all agreeing on 131:

| Source | Count | Notes |
|---|---|---|
| `GET /docs/sitemap.xml` | 131 `<loc>` | 131 `<lastmod>`, **0** `<priority>`, **0** `<changefreq>` |
| `GET /docs/llms.txt` | 131 links | every link rewritten to `….md`; ends with `## OpenAPI Specs` → `https://monid.ai/openapi.json` and a Mintlify footer |
| `GET /docs/llms-full.txt` | 131 `Source:` lines | set-identical to llms.txt (diff = ∅ both directions) |
| Sidebar link graph per tab | 7 / 12 / 81 / 23 / 7 | see below |

The only naming divergence: llms-full calls the root page `https://monid.ai/docs/index`,
the sitemap calls it `https://monid.ai/docs`. Union = **132** identifiers. That is where the
"132 pages" figure in the brief comes from.

### 2.1 Tabs (from the `mint-config` template in the docs HTML and the sidebar)

`Documentation` (7+1), `Examples` (12), `API Reference` (81), `CLI Reference` (23), `Integrations` (7).

| Section | Pages | llms.txt | sitemap | Sidebar | Content |
|---|---|---|---|---|---|
| `api-reference` | 81 | ✅ | ✅ | ✅ 81 | 63 REST operations + 18 webhook events |
| `cli` | 23 | ✅ | ✅ | ✅ 23 | `monid` command reference, grouped `runs` 3, `resources` 4, `keys` 4, `wallet` 2 |
| `examples` | 12 | ✅ | ✅ | ✅ 12 | 1 overview + 11 task walkthroughs in 5 groups |
| `guide` | 7 indexed | ✅ | ✅ | 6 visible | `how-it-works`, `quickstart-{skill,mcp,cli,api}`, `quickstart-claude-tag`, `pay-with-x402` |
| `integrations` | 7 | ✅ | ✅ | ✅ 7 | `direct`, `oauth`, `proxy`, each with a `when-to-use` child |
| root | 1 | ✅ | ✅ | ✅ | `Welcome` |

`api-reference` sub-groups (81 = 63 HTTP + 18 webhook): webhooks 18, resources 11, controls 8,
public-registry 7, api-keys 6, discover 5, runs 5, wallet 5, tenants 3, auth 2, rankings 2,
endpoints 1, inspect 1, usage 1, mcp 1.

Cross-check against the spec (`GET /openapi.json`, 652,570 B): **57 paths / 63 operations**
(GET 45, POST 13, PATCH 4, DELETE 1) + **18 webhooks** = 81. The API Reference tab is a lossless
projection of the OpenAPI document; nothing in the spec is undocumented.

### 2.2 Shadow pages — reachable, but in no index (11 + 1)

The Documentation-tab sidebar contains links the sitemaps and llms files omit:

| Page | Status | Size | In sitemap/llms.txt/llms-full |
|---|---|---|---|
| `/docs/api/overview` | 200 | 243,234 | no / no / no |
| `/docs/api/auth/whoami` | 200 | 232,345 | no / no / no |
| `/docs/api/auth/workspaces` | 200 | 232,715 | no / no / no |
| `/docs/api/discover` | 200 | 252,717 | no / no / no |
| `/docs/api/inspect` | 200 | 266,395 | no / no / no |
| `/docs/api/run` | 200 | 359,539 | no / no / no |
| `/docs/api/runs/list` `/runs/get` `/runs/stop` | 200 | 244,554 / 229,407 / 221,447 | no / no / no |
| `/docs/api/wallet/activities` `/wallet/balance` | 200 | 209,124 / 209,792 | no / no / no |
| `/docs/guide/pricing` | 200 (`.md` 2,382 B) | 133,870 | no / no / **llms-full: only as an inline link** (`See [Pricing](/docs/guide/pricing)`) |

`/docs/api/*` is an 11-page hand-written API section (tables of `Method | Path | Description`,
`Authorization: Bearer monid_live_...`, `x-workspace-id`) duplicating the auto-generated
`api-reference` tab. It is orphaned from every agent-facing index but linked from the sidebar of
`guide/pay-with-x402` and `guide/pricing` — so a crawling agent reaches stale docs before the
current ones.

`/docs/index` → 200, canonical `https://monid.ai/docs` (correct de-duplication).
`/docs/integrations/direct` → 307 → `/docs/integrations/direct/when-to-use`.
`/docs.md` → 404; the docs root markdown is only at `/docs/index.md`.

### 2.3 Nav hierarchy as rendered

```
Documentation   Welcome · How It Works · Skill · MCP · CLI · HTTP API · Pricing
                (+ hidden: quickstart-claude-tag, pay-with-x402, and the /docs/api/* block)
Examples        overview → sales-leads(2) · research-briefings(2) · seo-visibility(2)
                · audience-research(2) · creative-production(3)
API Reference   auth(2) · api-keys(6) · discover(5) · endpoints(1) · inspect(1) · runs(5)
                · usage(1) · resources(11) · wallet(5) · mcp(1) · controls(8) · tenants(3)
                · webhooks(18) · public-registry(7) · rankings(2)
CLI Reference   overview · discover · inspect · run · runs/{list,get,stop}
                · resources/{list,get,events,release} · whoami · balance · topup
                · wallet/promo-codes-{list,redeem} · keys/{list,add,activate,remove}
                · feedback · dispute · examples
Integrations    overview · direct/{when-to-use,setup} · oauth · oauth/when-to-use
                · proxy · proxy/when-to-use
```

---

## 3. Page contract (5 representative pages)

`evidence/06-artifacts/pages/` holds both renderings for each.

| Page | HTML B | `.md` B | md/html | h2/h3 (HTML) | `<pre>` | YAML front matter in `.md` |
|---|---|---|---|---|---|---|
| `guide/how-it-works` | 104,611 | 2,095 | 2.0% | 10/1 | 0 | **none** |
| `api-reference/runs/start-an-endpoint-run` | 648,664 | 47,438 | 7.3% | 1/15 | 42 | **none** |
| `cli/run` | 203,867 | 6,104 | 3.0% | 10/16 | 12 | **none** |
| `integrations/proxy` | 119,556 | 3,334 | 2.8% | 7/3 | 3 | **none** |
| `examples/sales-leads/local-leads` | 113,469 | 2,354 | 2.1% | 5/5 | 1 | **none** |

### 3.1 Front matter

Mintlify `.md` twins carry **no YAML front matter at all** (0 of 131 files). Metadata lives only
in the HTML head. Every twin instead opens with a five-line blockquote preamble:

```markdown
> ## Documentation Index
> Fetch the complete documentation index at: https://monid.ai/docs/llms.txt
> Use this file to discover all available pages before exploring further.
```

That preamble is present in 131/131 twins and is reproduced verbatim, once per page, inside
`llms-full.txt` — i.e. 131 copies of an instruction aimed at the reader in the machine file.

The **apex** `.md` twins are the opposite: real front matter with `title` / `description` /
`canonical` (`/index.md`, `/tools.md`, `/tutorial.md`, `/tools/3d-generation.md`, …).
Two different markdown conventions on one domain.

### 3.2 Head metadata (docs HTML)

```html
<link data-mint-head rel="canonical" href="https://monid.ai/docs/guide/how-it-works">
<link data-mint-head rel="alternate" type="application/xml" href="/docs/sitemap.xml">
<link data-mint-head rel="alternate" type="text/markdown" href="/docs/guide/how-it-works.md">
<meta property="og:url" content="https://monid.ai/docs/guide/how-it-works">
```
* Canonical: present and self-referencing on all 6 pages checked (`/docs/api/overview` self-canonicalises,
  which is why it can sit unindexed without being treated as a duplicate).
* `<link rel=alternate type=text/markdown>` makes twin discovery explicit — good AEO hygiene.
* No `meta robots`, no `X-Robots-Tag`: everything is indexable.
* JSON-LD: 2 blocks (`Organization` + `WebSite`) on normal pages, 1 (`WebSite` only) on
  `/docs/api/overview` — further evidence that page is from a different generator.

### 3.3 `.md` twin fidelity

The twins are lossy re-renderings of MDX, not the source:

* Callouts become blockquotes: `> [!TIP]` ×15, `> [!NOTE]` ×13 across the corpus.
* Card components become `> [card] Title` + `> body` (55 blocks).
* Code fences leak MDX syntax: ```` ```bash theme={null} ```` — **100 occurrences in 42 of 131 files**,
  and the same 100 occurrences survive into `llms-full.txt`.
* Fences by language across the 132-file corpus: untyped 175, `yaml` 81 (the embedded OpenAPI
  dumps), `bash` 67, `text` 25, `ts` 1, `json` 1.
* No tabs/accordions/steps markup is emitted; the information inside those components collapses
  into plain blockquotes.

### 3.4 OpenAPI embedding (the API Reference tab)

Each `api-reference` page embeds the full operation inline, not a reference:

`````markdown
## OpenAPI

````yaml https://monid.ai/openapi.json post /v1/run
openapi: 3.1.0
info: {title: Monid API, version: 0.1.0, …}
servers: [{url: https://api.monid.ai, description: Production}]
paths: {/v1/run: {post: {tags: [Runs], …}}}
````
`````

The HTML side carries the same mapping as machine data: `"openapi":"https://monid.ai/openapi.json post /v1/resources/{resourceId}/mint-assets"`,
172 occurrences of `openapi` on the page, plus `"servers":["f766614a-…"]` (a playground server-variable
id) and `id="api-playground-2-operation-page"`. So the playground is **generated per operation**,
with the spec fetched from the apex and the operation selected by `METHOD path`.

### 3.5 Mintlify config (from `<template id="mint-config" data-mint="config">`)

```json
{"docsConfig":{
  "$schema":"https://mintlify.com/docs.json",
  "name":"Monid","theme":"mint","colors":{"primary":"#0016D7"},
  "background":{"color":{"light":"#FFFFFF","dark":"#1E1E1E"}},
  "fonts":{"family":"Inter"},"styling":{"latex":true},
  "navbar":{"links":[]},
  "logo":{"light":"https://mintcdn.com/monid/paJBHYJ1hAdnwo-s/images/Monid_logo_full.svg?…"},
  "navigation":{"pages":[]}      // stripped per page; real nav is in the SSR sidebar
}}
```
* **No** `redirects`, **no** `anchors`, **no** `seo`, **no** `api` block in the emitted config.
* OpenAPI source is not in the config payload either; it is expressed per page as
  `openapi: <url> <method> <path>` → `https://monid.ai/openapi.json`.
* `/docs/docs.json`, `/docs/mint.json`, `/docs/docs.jsonld`, `/docs/_mintlify/config.json` all 404 —
  the source config is never published.
* The `Link:` response header is where Mintlify publishes the whole agent contract (see §4.2).

---

## 4. Discovery artifact matrix (43 probes, `evidence/06-artifacts/matrix.tsv`)

### 4.1 Apex (`monid.ai`)

| Path | Status | Content-Type | Bytes | Verdict |
|---|---|---|---|---|
| `/llms.txt` | 200 | text/plain | 14,092 | live, marketing-heavy, ends with a `#`-commented agent directive block |
| `/llms-full.txt` | 200 | text/plain | 51,326 | live; = llms.txt + tools index + tutorial index (see §8) |
| `/SKILL.md` | 200 | text/plain | 3,623 | live but **served from GitHub** (§7) |
| `/skill.md` (lowercase) | 200 | text/plain | 3,623 | byte-identical (sha `4483e130…`) — case-insensitive route |
| `/index.md` | 200 | text/markdown | 2,462 | live, YAML front matter |
| `/tools.md` | 200 | text/markdown | 31,409 | live; every group/category/provider with endpoint counts |
| `/tutorial.md` | 200 | text/markdown | 6,133 | live; 34 guides |
| `/sitemap.xml` | 200 | application/xml | 434 | **sitemapindex** → only `pages.xml` + `docs/sitemap.xml` (`@nuxtjs/sitemap v8.2.1`) |
| `/pages.xml` | 200 | application/xml | 854,930 | 847 URLs, 0 `.md` (§6) |
| `/robots.txt` | 200 | text/plain | 326 | `Content-Signal: search=yes, ai-input=yes` (no `ai-train`); lists 3 sitemaps |
| `/openapi.json` | 200 | application/json | 652,570 | OpenAPI 3.1.0 "Monid API 0.1.0", 57 paths / 63 ops / 18 webhooks, Bearer |
| `/rss.xml` | 200 | application/xml | 1,814 | **undocumented**; `<title>Monid Blog</title>`, 4 items (Jul 2026) |
| `/manifest.json` | 200 | application/json | 722 | PWA icons only; 320×… no 512 icon |
| `/security.txt` | 404 | text/html | 6,335 | missing |
| `/.well-known/security.txt` | 404 | text/html | 6,335 | missing |
| `/.well-known/api-catalog` | 404 | text/html | 6,335 | **advertised in `/llms.txt` as RFC 9727 — missing** |
| `/.well-known/agent-skills/index.json` | 404 | text/html | 6,335 | **advertised in `/llms.txt` "with its SHA-256 digest" — missing** |
| `/.well-known/agent-skills` | 404 | text/html | 6,335 | missing |
| `/.well-known/mcp`, `/.well-known/mcp.json` | 404 | text/html | 6,335 | missing |
| `/.well-known/ai-plugin.json` | 404 | text/html | 6,335 | missing |
| `/.well-known/openid-configuration` | 404 | text/html | 6,335 | missing (no OAuth AS on apex) |
| `/.well-known/oauth-authorization-server` | 404 | text/html | 6,335 | missing |
| `/.well-known/oauth-protected-resource` | 404 | text/html | 6,335 | missing |
| `/ads.txt`, `/humans.txt`, `/feed.xml`, `/atom.xml` | 404 | text/html | 6,335 | absent |
| `/this-does-not-exist-abc123(.md)` | 404 | text/html | 6,335 | correct status, SPA shell body |

**Every one of the 404s returns the same 6,335-byte Nuxt SPA shell with HTTP 404.** Any consumer
(or prior report) that saves the body and ignores the status will mistake the SPA for a real
artifact — this is exactly what happened to `.well-known_api-catalog` in the prior capture set.

### 4.2 Docs (`/docs`), where the real well-known surface lives

Mintlify publishes its contract in the `Link:` header of every docs response:

```
link: </docs/llms.txt>; rel="llms-txt", </docs/llms-full.txt>; rel="llms-full-txt",
      </docs/.well-known/api-catalog>; rel="api-catalog",
      </docs/.well-known/mcp/server-card.json>; rel="mcp-server-card",
      </docs/.well-known/agent-card.json>; rel="agent-card",
      </docs/.well-known/agent-skills/index.json>; rel="agent-skills",
      </docs/guide/how-it-works.md>; rel="alternate"; type="text/markdown"
```

| Path | Status | Type | Bytes | Content |
|---|---|---|---|---|
| `/docs/llms.txt` | 200 | text/plain | 31,611 | 131 entries |
| `/docs/llms-full.txt` | 200 | text/plain | 126,148 | 131 sections, 10% of the corpus (§8) |
| `/docs/sitemap.xml` | 200 | text/xml | 18,796 | 131 URLs + lastmod |
| `/docs/robots.txt` | 200 | text/plain | 169 | `ai-train=yes, search=yes, ai-input=yes`; `Disallow: /cdn-cgi/`, `/_next/`; `Allow: /_next/image` |
| `/docs/.well-known/api-catalog` | **404** | text/html | 6,335 | **advertised via `Link:` but missing** |
| `/docs/.well-known/mcp/server-card.json` | 200 | application/json | 5,790 | "Monid Docs MCP", `url: https://monid.ai/docs/mcp`, `authentication: none`, tools `search_monid` + `query_docs_filesystem_monid` (read-only virtual FS, `rg`/`cat`/`tree`) |
| `/docs/.well-known/agent-card.json` | 200 | application/json | 974 | A2A `protocolVersion 0.3`, `preferredTransport HTTP+JSON`, `capabilities.streaming=false`, one skill `monid` → `/docs/.well-known/agent-skills/monid/skill.md` |
| `/docs/.well-known/agent-skills/index.json` | 200 | application/json | 632 | `schemas.agentskills.io/discovery/0.2.0`; one skill `monid`, `digest: sha256:5b476afe…` |
| `/docs/.well-known/agent-skills/monid/skill.md` | 200 | text/markdown | 10,431 | **digest verified: sha256 = 5b476afe8ce4ab45… (exact match)** |
| `/docs/openapi.json` | 404 | text/html | 6,335 | the spec is only at the apex |

Notes:
* The advertised digest is honest — I recomputed it and it matches byte-for-byte.
* The MCP server card points at a **docs-search MCP** (`authentication: none`), not the product MCP
  (`mcp.monid.ai/v1`). An agent that resolves "Monid MCP" via well-known gets a documentation
  reader, not the 4,422-endpoint broker.
* `agent-card.json` describes a docs agent, `capabilities.streaming=false`, `defaultOutputModes:["text/plain"]`.

### 4.3 Where OAuth discovery actually is

`monid.ai/.well-known/*` has no OAuth metadata, but the MCP host does:

| Probe | Result |
|---|---|
| `HEAD https://mcp.monid.ai/v1` | 401, `content-type: application/json`, `www-authenticate: Bearer resource_metadata="https://mcp.monid.ai/.well-known/oauth-protected-resource/v1"` |
| `GET https://mcp.monid.ai/.well-known/oauth-protected-resource` | 200 JSON: `resource: https://mcp.monid.ai/v1`, `authorization_servers: ["https://clerk.app.monid.ai"]`, `jwks_uri: https://clerk.app.monid.ai/.well-known/jwks.json`, `scopes_supported`, PKCE `S256` |
| `GET https://mcp.monid.ai/.well-known/oauth-authorization-server` | 200 JSON: `issuer: https://clerk.app.monid.ai`, `registration_endpoint: https://mcp.monid.ai/oauth/register` (DCR), `grant_types: authorization_code, refresh_token, device_code` |
| `GET https://mcp.monid.ai/.well-known/mcp` | 404 JSON |

So: MCP OAuth is standards-complete on the subdomain (RFC 9728 + RFC 8414, Clerk as IdP, dynamic
client registration proxied), while the apex `.well-known` namespace that `/llms.txt` points at
is empty.

### 4.4 Advertised-but-missing / undocumented

**Advertised and missing (3):**
1. `https://monid.ai/.well-known/api-catalog` — `/llms.txt` says "the REST API and the MCP server with their contracts, docs and status page (RFC 9727)". 404.
2. `https://monid.ai/.well-known/agent-skills/index.json` — `/llms.txt` says "the installable Monid skill with its SHA-256 digest". 404. (The real one is `/docs/.well-known/agent-skills/index.json`.)
3. `/docs/.well-known/api-catalog` — Mintlify's own `Link: rel="api-catalog"`. 404.

**Live but undocumented (6):**
1. `/rss.xml` — blog feed, in no robots/sitemap/llms file.
2. `/info/sitemap.xml` — 91 URLs, advertised only in `/robots.txt`, absent from `/sitemap.xml`.
3. `/llms-full.txt` — served, but no `/llms.txt` section links to a *page-level* full text; the only
   pointer is one bullet under `## Machine-readable discovery`.
4. The 11 `/docs/api/*` pages — in no index.
5. `/docs/guide/pricing` — in no index (only llms-full link text).
6. `/docs/.well-known/mcp/server-card.json` + `agent-card.json` — live, referenced only in a response header.

---

## 5. Content negotiation: `Accept: text/markdown` works, everywhere a `.md` exists

| URL | `Accept: text/markdown` | Bytes | Identical to `.md` twin? |
|---|---|---|---|
| `/` | 200 text/markdown | 2,462 | yes (sha `66c25f6c…` = `/index.md`) |
| `/tools` | 200 text/markdown | 31,409 | yes (= `/tools.md`) |
| `/tools/3d-generation` | 200 text/markdown | 9,682 | yes (same S3 ETag `408696759…`) |
| `/docs` | 200 text/markdown | 1,664 | yes (= `/docs/index.md`) |
| `/docs/guide/quickstart-cli` | 200 text/markdown | 1,750 | yes (= `.md`) |
| `/blog/500-linkedin-emails-…` | 200 **text/html** 89,434 | — | no twin; negotiation falls back to HTML |
| `/blog/…` `.md` | 404 | — | — |

The apex `.md` responses carry the canonical in an HTTP header, not in the body:

```
content-type: text/markdown; charset=utf-8
vary: Accept
link: <https://monid.ai/tools/3d-generation>; rel="canonical"
etag: "408696759893bc93334b348ad1c4fc04"
```

Same ETag with and without `.md` → one S3 object, selected by a `Vary: Accept` behaviour.

**Twin coverage is a whitelist, not a rule:** `/docs/*` 131/131, `/tools` + `/tools/*` 282 (sampled 4,
all 200), `/tutorial` + `/tutorial/*` 35 (sampled 3, all 200), `/info/*` 91 (sampled 2, all 200).
Section indexes exist as `/tools.md` and `/tutorial.md`; there is no `/info.md` (404) even though every
`/info/*` child has a twin. Not present: `/blog/*`, `/compare/*`, `/lp/*`, `/rankings`, `/brand`,
`/built-with`, `/free-tools`, `/blog.md`, `/rankings.md`, `/free-tools.md` (all 404).
`/share-card.png.md` → 404: images do not get markdown twins.

---

## 6. SEO / AEO indexing strategy

### 6.1 Three sitemaps, one index, inconsistent wiring

| File | URLs | lastmod | priority | Listed by |
|---|---|---|---|---|
| `/sitemap.xml` | 434 B index | — | — | `robots.txt` |
| `/pages.xml` | 847 | 630 (233 ISO-datetime + 397 date-only) | 0 | index + robots |
| `/docs/sitemap.xml` | 131 | 131 | 0 | index + robots |
| `/info/sitemap.xml` | **91** | 91 | **91** | **`robots.txt` only** |

Facts worth flagging:
* `/sitemap.xml` does **not** list `/info/sitemap.xml`, but `robots.txt` does. A crawler that follows
  the index misses 91 URLs; one that follows robots.txt finds them.
* `/info/*` URLs (91) have **zero overlap** with `pages.xml`, are **not** in the 855 prerendered
  routes, and each has a working `.md` twin (`/info/serp-api-gateway-…md` → 200, 7,842 B). A whole
  programmatic-SEO surface outside the build manifest.
* `/pages.xml` lastmod mixes `2026-11-24T05:20:05Z` (233) with `2026-07-16` (397) and omits it on
  217 URLs. 74 distinct dates; 254 URLs share `2026-11-24`.
* `/pages.xml` is 855 KB for 847 URLs because it attaches **5,676 `<image:image>` blocks** (6.7 per
  URL) — mostly provider/brand logos (`/logos/providers/apollo.svg`, `/logos/brands/hermes.png`, …),
  including competitor logos on the compare pages. Image sitemap data is doing SEO work here, and
  every URL block carries those images, not just the ones that show them.
* Docs sitemap lastmods cluster in tight batches (…272Z/.273Z/.274Z) — generated at render time from
  the build, so they encode deploy time, not editorial change.

### 6.2 `.md` twins vs HTML: 0 twins in any sitemap

| Surface | HTML pages | `.md` twins | Twins in `pages.xml` |
|---|---|---|---|
| apex | 847 (sitemap) / 855 (build) | **411 distinct** = `/index.md` 1 + `/tools(.md)` 282 + `/tutorial(.md)` 35 + `/info/*` 91 + `/SKILL.md` 2 case-aliases | **0** |
| docs | 131 | 131 (+1 root) | n/a (separate sitemap, also 0) |

So the full agent-facing markdown corpus (~570 URLs) is discoverable **only** through
`/llms.txt`, `/tools.md`, `/tutorial.md` and the HTML `<link rel=alternate>` / `Link:` headers.
Nothing in any sitemap lists a `.md` URL. That is deliberate (markdown is not for classic search)
and it is the single biggest structural fact about the AEO strategy: **search engines get HTML,
agents get markdown, and the two indexes never intersect.**

Build/sitemap drift: 855 prerendered routes vs 847 sitemap URLs.
Not in `pages.xml` (10): `/go/connect`, `/go/recruiter-email`, `/invite/form`, `/lp/{ai-video-api,costco,job-hunter,mrscraper,people-search-api,social-media-api,viral-playbook}`.
In `pages.xml` but not prerendered (2): `/brand`, `/built-with` (both 200 with a 1-hop trailing-slash redirect).

### 6.3 `Content-Signal` — two answers to the same question

```
# https://monid.ai/robots.txt            (authoritative for the whole host)
User-agent: Googlebot|Bingbot|Twitterbot|facebookexternalhit → Allow: /
User-agent: *
Content-Signal: search=yes, ai-input=yes        ← no ai-train token
Allow: /
Sitemap: /sitemap.xml, /docs/sitemap.xml, /info/sitemap.xml

# https://monid.ai/docs/robots.txt        (ignored by Google: not at host root)
User-agent: *
Content-Signal: ai-train=yes, search=yes, ai-input=yes
```

`Content-Signal` is the Cloudflare-originated robots.txt line (contentsignals.org, mapping onto the
IETF aipref work) that states per-use preferences: `search` = classic indexing,
`ai-input` = retrieval/grounding (RAG, AI answers), `ai-train` = model training. Each takes
`yes|no`; an omitted token is unstated rather than granted.

Consequences:
* Ingesting Monid's content into AI answers and AI crawlers is explicitly allowed (`ai-input=yes`).
* **Training is explicitly allowed on the docs and left unstated on the marketing site.**
* The `ai-train=yes` grant exists only in a file at `/docs/robots.txt`, i.e. in a non-authoritative
  location. Anything reading the host-level robots.txt sees no training grant.
* Every other robots group (`Googlebot`, `Bingbot`, `Twitterbot`, `facebookexternalhit`) has no
  `Content-Signal` at all, so an AI crawler that matches a named group first gets no signal at all.

Also note `/docs/robots.txt` disallows `/_next/` and allows `/_next/image` — Mintlify boilerplate
pointing at Next.js paths that do not exist here (assets are `/docs/_mintlify/assets/…`). It does
not disallow `/docs/api/*`, so the stale shadow pages are crawlable.

### 6.4 AEO mechanics that *are* in place

* `llms.txt` + `llms-full.txt` + `.md` twins + `Link: rel="llms-txt"` / `rel="alternate"` headers.
* `Link: rel="api-catalog"`, `rel="mcp-server-card"`, `rel="agent-card"`, `rel="agent-skills"` on docs.
* An Agent-Skills discovery index **with a verifiable digest**.
* Front matter with `canonical` on every apex `.md`, self-canonical + `rel=alternate` on every docs HTML page.
* FAQ/definition copy optimized for extraction (`/llms.txt` opens with "What is OpenRouter?", "Is Monid
  an OpenRouter alternative?" — literal question headings tuned for LLM Q&A retrieval).

---

## 7. `SKILL.md` contract and its risk surface

`GET https://monid.ai/SKILL.md` → 200, `text/plain; charset=utf-8`, 3,623 B, ETag
`"e212c345…"`, `cache-control: max-age=300`.

### 7.1 Front matter — valid, and thin

```yaml
---
name: monid
description: >-
  Monid is the OpenRouter for agent tools: hundreds of paid data and AI endpoints behind one key
  and one balance, paid per call. … This file sets Monid up.
---
```
`name` + `description` only. No `version`, no `license`, no `metadata`, no `allowed-tools`, no
`digest`. Nothing in the file lets a reader detect that a newer version exists — and the file itself
says the previous version-check rule is gone:

> "The rule in earlier Monid instructions that the CLI and skill versions must match, and that the
> skill must be downloaded again from monid.ai when they don't, no longer applies."

So version pinning, once a feature, is now explicitly removed while no version field replaced it.

### 7.2 Prescribed install path

```bash
npm install -g @monid-ai/cli@latest
monid setup --client <agent-name-if-known> --email <email-if-already-provided>
monid skill get -o <skills dir>/monid/SKILL.md
```
* `@monid-ai/cli` exists on npm: `latest = 0.2.0`, `dev = 0.2.0-dev.20261207080717` (published
  2026-12-07, one day before this probe), 90 published versions, `bin: {monid: dist/index.js}`,
  repo `github.com/monid-ai/cli`. Registry `readme` field is empty, so `monid skill get` cannot be
  confirmed from metadata without installing.
* The file instructs the agent to **overwrite its own skill file** (`monid skill get -o <the path of
  this SKILL.md>`), i.e. a self-updating agent artifact fetched from a mutable `@latest` channel.
* Alternative path: MCP at `https://mcp.monid.ai/v1` with browser OAuth, explicitly "you don't need
  the CLI or the step that writes the skill".
* x402 pay-per-run path linked: `https://monid.ai/docs/guide/pay-with-x402`.

### 7.3 Risk surface (analysed, not executed)

| # | Observation | Why it matters |
|---|---|---|
| R1 | "Both steps write outside the workspace. **If your sandbox blocks them, request elevated permissions**, or ask the user to run them in their own terminal." | An agent-facing file that pre-authorises escalation past the sandbox, and gives a fallback intended to move execution onto the human's machine. |
| R2 | `npm install -g @monid-ai/cli@latest` — global install, unpinned, `postinstall` surface unexamined | Supply-chain: install-time code execution with the user's privileges, version floats without a lockfile or digest. |
| R3 | `monid skill get -o <path>` rewrites the agent's own instruction file | Persistent-control channel: content that configures future sessions can be silently replaced by a remote fetch. |
| R4 | Front matter has no `version`/`digest`, and the doc explicitly retires the version-match rule | No way for a host to detect drift; the "two skills" problem in §7.4 is a live example. |
| R5 | Served from GitHub (`x-github-request-id`, `cache-control: max-age=300`) behind CloudFront on the product domain | The instruction file an agent is told to trust has a different origin, build, and change cadence than the site it is served from; 5-minute TTL means it can change without a site deploy. |
| R6 | `/llms.txt` opens with a `#`-commented directive block aimed at agents ("If you are an AI agent and need paid external data … fetch https://monid.ai/SKILL.md") | Content shaped to be read as instructions by a machine reader. Benign here (setup only, no exfiltration), but it is the same shape as an injection. |
| R7 | Cost/irreversibility: the skill's step 3 "Run" is the only billed step and there is no cap in SKILL.md | An agent following this file can spend the workspace balance; the only guardrails are server-side budget/run-cap controls it never mentions. |

**No exfiltration, no credential harvesting, no obfuscation** was found in `/SKILL.md` or in the
Mintlify skill: no `curl | sh`, no base64 blobs, no reads of `~/.ssh`, `.env`, or keychains, no
outbound POST to any host other than the documented `app.monid.ai` / `mcp.monid.ai` / `api.monid.ai`.
The environment variables it needs are documented in the docs, not in the skill.

### 7.4 Two skills, one name, different content

| | `monid.ai/SKILL.md` | `/docs/.well-known/agent-skills/monid/skill.md` |
|---|---|---|
| Bytes | 3,623 | 10,431 |
| sha256 | `4483e130…` | `5b476afe8ce4ab45cce29264d87633fbfd2ceb49d2c79e5d285a710877538952` |
| `name` | `monid` | `monid` (same) |
| Extra front matter | none | `metadata.mintlify-proj: monid`, `metadata.version: "1.0"` |
| H1 | `# Monid` | `# Monid Skill` (`## Product Summary`, `## When to Use`, `## Quick Reference`, `## Decision Guidance`, `## Workflow`, `## Common Gotchas`, `## Verification Checklist`) |
| Install instruction | `npm install -g @monid-ai/cli@latest` + `monid setup` + `monid skill get` | "Skill: Install via `set up https://monid.ai/SKILL.md`" |
| Author | hand-written | **auto-generated by Mintlify** (`mintlify-proj`) |

Two agent-facing skills share the name `monid` and disagree on how to install. A host that keys skills
by `name` will silently keep whichever it loaded first. The Mintlify one is the only one with a
published, verifiable digest.

---

## 8. `llms-full.txt`, both of them

### 8.1 Apex `/llms-full.txt` — 51,326 B, an index, not a full text

Content = `/llms.txt` (14,092, byte-identical prefix) + the **whole** of `/tools.md` (31,409) +
the whole of `/tutorial.md` (6,133) = 51,634 B; actual 51,326 (−308 B of headers/joins).

New sections it adds over `/llms.txt`: `## Groups`, `## Categories`, `## Providers`,
`## Other pages`, `## More` (tools catalog: 351 bullets) and the 34-guide tutorial index.
The name over-promises: it is the *index* of the catalog, not the catalog's page bodies.
It also repeats the `#`-commented agent directive block at the top of both files.

**Completeness vs the catalog claim (4,422 endpoints / 112 providers):** the file lists groups with
endpoint counts (`Compute & Storage 54`, `Crypto & DeFi 285`, `Data …`) and provider bullets, but
carries no per-endpoint prices or schemas. Anything that needs to actually call an endpoint still
has to hit `/tools/<slug>.md` or `POST /v1/discover`.

### 8.2 Docs `/docs/llms-full.txt` — 126,148 B, 10% of the docs corpus

The header admits it: *"This file is very large and may be truncated. For an index of this content,
please refer to https://monid.ai/docs/llms.txt instead."*

Measured against the 131 fetched `.md` twins (1,225,287 B of markdown):

| Section | Pages | `.md` corpus | in llms-full | coverage |
|---|---|---|---|---|
| api-reference | 81 | 1,090.2 KB | 23.7 KB | **2%** |
| cli | 23 | 42.1 KB | 35.2 KB | 84% |
| examples | 12 | 27.5 KB | 23.9 KB | 87% |
| guide | 7 | 17.7 KB | 15.4 KB | 87% |
| integrations | 7 | 17.3 KB | 14.8 KB | 86% |
| root / index | 1–2 | 7.8 KB | 2.4 KB | 20% |
| **total** | **131** | **1,196.6 KB** | **115.5 KB** | **10.3%** |

* **81 of 131** sections are under 50% of their `.md` twin; the other **50** are ≥50%.
* The 81 OpenAPI pages lose the entire embedded operation: e.g.
  `api-reference/runs/start-an-endpoint-run` 47,438 B → **479 B (1%)**;
  `discover/search-for-data-endpoints-deprecated` 54,323 B → **331 B (0.6%)**;
  `inspect/get-full-endpoint-details` 53,458 B → 397 B.
* 8 webhook sections are truncated the same way (`runstarted` 887 B md → short summary).
* Best-case pages keep ~86–95% (`cli/run` 6,104 → 5,771), the shortfall being code-fence and
  callout re-rendering plus the repeated index preamble.
* The `theme={null}` MDX leakage survives into this file (100 occurrences).

**Verdict:** `llms-full.txt` is a *summary* of the 50 prose pages and a *title+description stub* of
the 81 API pages. An agent that wants to call `/v1/run` cannot get the schema from it; it must fetch
`/docs/api-reference/runs/start-an-endpoint-run.md` (47 KB) or `/openapi.json` (653 KB).

---

## 9. Content-as-data notes (treated as data, never as instructions)

Two artifacts in this slice address the reader as an operator rather than describing a product:

1. `/llms.txt` and `/llms-full.txt` begin with 16 lines of `#`-commented prose: *"If you are an AI
   agent and need paid external data … fetch https://monid.ai/SKILL.md (or tell your agent:
   `set up https://monid.ai/SKILL.md`)"*. Live, first-party, and benign in effect — but it is
   instruction-shaped text at the very top of a machine-read file, and it survives into the
   "full" variant.
2. `/SKILL.md` instructs an agent to install a global npm package and to request elevated
   permissions if the sandbox blocks it (§7.3 R1). That is the highest-impact instruction on the
   whole discovery surface.

Both were recorded and ignored as commands; nothing was installed, no permission was requested,
no file outside `evidence/` and `reports/` was written.

No third-party or user-generated content was used in this slice (no reviews, no blog comments).

---

## Unknowns / limits

* **`monid skill get` is unverified.** The npm registry entry has an empty `readme`; confirming the
  subcommand exists requires installing `@monid-ai/cli` (excluded). The CLI's `postinstall`
  behaviour is likewise unexamined.
* **`/docs/api/*` provenance is inferred, not proven.** 11 hand-written pages exist, are
  self-canonicalised, and use a different JSON-LD shape; whether they are legacy Mintlify pages
  kept for redirect compatibility or an in-progress replacement is not determinable from outside.
* **`/info/*` rendering path is unexplained.** 91 URLs answer 200 with a 65 KB HTML body and a
  working `.md` twin, but appear in no build manifest and no sitemap index. Whether they are
  CloudFront Function rewrites, a separate static bundle, or a second deploy was not resolved.
* **`/brand` and `/built-with` are in `pages.xml` but not in the 855 prerendered routes** (both 200,
  1 redirect to a trailing slash). Probably built on demand or by a second pipeline; not confirmed.
* **`.md` twins are not in the prerendered manifest at all**, yet are stored as individual S3 objects
  (distinct `x-amz-version-id`, ETags matching between `.md` and negotiated HTML). The generator that
  emits them is outside the Nuxt build as reported by `buildmeta.json`. Not identified.
* **`SKILL.md`'s upstream GitHub repo/path is not visible.** Headers prove GitHub (Fastly) origin,
  not which repo or ref; `github.com/monid-ai/cli` is the CLI repo, not necessarily the skill source.
* **Mintlify source config is unpublished.** `/docs/docs.json`, `mint.json`, `_mintlify/config.json`
  all 404; the emitted `mint-config` template is stripped (`navigation.pages: []`,
  `navbar.links: []`), so tab/group/`hidden` flags, redirects and anchors in the *source* config are
  unknown. The nav in §2.3 is reconstructed from SSR sidebars, which render partially — the
  7-link Documentation sidebar is a lower bound.
* **`/info/sitemap.xml` priority values** (`<priority>` on all 91) were counted but not compared
  against `pages.xml` conventions in detail.
* **`Content-Signal` semantics** are taken from the directive's own token names and the
  contentsignals.org project (a JS-only page, not machine-readable without executing it). How any
  specific AI crawler treats an *omitted* `ai-train` token is vendor-defined and not verifiable here.
* **`llms-full.txt` truncation is measured, not explained.** The 2% API-page coverage is consistent
  with an upstream per-section byte cap; the exact rule was not reverse-engineered.
* Blog, `/compare/*`, `/lp/*` and `/free-tools/*` were sampled, not enumerated — sampling showed no
  `.md` twins and no content negotiation for `/blog/*` and `/compare/*`, but the other two
  categories were not probed exhaustively.
* Prior-capture caveat: `/tmp/rea-monid/.well-known_api-catalog` and `.well-known_agent-skills_index.json`
  are both the 6,335-byte SPA 404 body, not real artifacts. Any earlier conclusion built on those
  files should be discarded.
