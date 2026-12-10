# monid.ai — full architecture reverse engineering

Target: `https://monid.ai` + sibling hosts. Method: local REA MCP server (`rea-local`, 274 tools) driven by 7 parallel sub-agents, each owning one layer. Every claim below traces to a probe or tool call recorded in `reports/` and `evidence/`.

| report | scope | lines |
|---|---|---|
| `reports/01-catalog.md` | `/tools` catalog, record schemas, counts | 266 |
| `reports/02-content.md` | `/blog`, `/tutorial`, Nuxt Content DB | 528 |
| `reports/03-marketing.md` | homepage, `/lp`, `/compare`, `/free-tools`, conversion | 352 |
| `reports/04-gateway-api.md` | 63 spec'd ops + 3 undocumented contracts, x402, auth | 553 |
| `reports/05-frontend.md` | module/router/state recovery, versions, trackers | 468 |
| `reports/06-docs-and-discovery.md` | Mintlify tree, 43-probe artifact matrix, SKILL.md | 609 |
| `reports/07-runtime-and-ecosystem.md` | waterfall, sibling hosts, CLI, end-to-end flow | 218 |

---

## 0. One paragraph

monid.ai is **two applications and five API contracts**. The public site is a **100% prerendered Nuxt 4.4.2** app on **S3 + CloudFront** whose catalog and comparison data are **compiled into JS chunks at build time** and then partly overridden at runtime by one unauthenticated API call. Content is **Nuxt Content 3.5.0**, and its **SQLite database is publicly downloadable**. The product itself lives on `api.monid.ai`: a **63-operation OpenAPI 3.1 gateway** behind `Authorization: Bearer`, plus **three contracts with no spec at all** (`/odp/*`, `/aep/*`, `/x402/*`) — the last being **x402 v2 USDC payments** that let an agent run tools **with no account**. Docs are a separate **Mintlify** deploy. Distribution is agent-native: `llms.txt`, `.md` twins, a `SKILL.md`, an OAuth MCP server, and a CLI.

---

## 1. Topology

| host / path | stack | edge | notes |
|---|---|---|---|
| `monid.ai/*` | Nuxt 4.4.2 / Vue 3.5.31 / Nitro, `prerender` all-but-5 | S3 + CloudFront | build id `c5d77f59-b26a-4c96-bb96-de6f2f406bbd`; 855 prerendered paths |
| `monid.ai/docs` | Mintlify (Next.js) | Cloudflare → Vercel `iad1` | 131 indexed / ~143 reachable pages, `.md` twin each |
| `monid.ai/SKILL.md` | static file, **not from the site build** | GitHub (Fastly) behind CloudFront | different origin than the app — `cache-control: max-age=300` |
| `api.monid.ai` | gateway | CloudFront → origin | `/v1/*`, `/public/v1/*`, `/odp/*`, `/aep/*`, `/x402/*` |
| `app.monid.ai` | Nuxt SPA | S3 | Clerk login wall + `/v1/status` provisioning gate |
| `mcp.monid.ai/v1` | streamable-HTTP MCP | Cloudflare | OAuth via **Clerk** (`issuer clerk.app.monid.ai`) |
| `status.monid.ai` | **Better Stack** | — | no public JSON API |
| `x402.monid.ai` | alias of `api.monid.ai` | — | |

---

## 2. Layer 1 — the static frontend

**Versions, hard-pinned in the entry bundle:** Nuxt `4.4.2`, Vue `3.5.31`, posthog-js `1.369.3`, Nuxt Content `3.5.0`. Vite / vue-router / unhead are shape-fingerprinted only (Vite embeds no version string).

**Prerender vs router — a real defect.** `builds/meta/<id>.json` lists **855 prerendered paths**; the recovered vue-router config has **129 records**. All 281 `/tools/*` paths are depth-2, so the **`/tools/:top()/:sub()` route is never prerendered** and **404s on hard navigation** (it works only via client-side routing). The other 4 non-prerendered records are redirect stubs.

**Data layer.** Pages hydrate from `/<route>/_payload.json` — Nuxt **devalue** format (a flat array; *every integer is an index into that array*, which is why a naive read of `/tools/_payload.json` reports `1832` when the real value is `3278`). Hydration is `payloadExtraction` (`<link rel=preload as=fetch>`); the client **re-fetches its own payload 2–4× after paint** and the `?buildId` query is decorative.

**Prefetch is viewport-scoped, not manifest-scoped:** on `/` exactly the 4 header links' payloads fire; on `/tools`, 3–5 visible provider cards.

**In-browser catalog search does not call the API** — `/api/tools-catalog` is a build-time-only Nitro route that 404s live, so search filters the ≤50 prerendered items per node client-side.

**Trackers — five, no consent gate.** GA4 `G-XPM6E0XRGJ` (static `<head>` snippet, no `gtag` in any chunk), PostHog (session replay + autocapture + surveys), Meta pixel `1010344554743905`, four X pixels, OpenAI ads pixel `W9MRrA1vYq2zadVhNtQRZL`. All fire on first paint of a cold profile; no CMP exists; GA consent state is `granted`. Meta alone refused the headless client ("bot traffic detected"). Attribution lives in `monid_aid` / `monid_fp_ref` / `monid_promo_code` / `monid_landing_utm` cookies → localStorage → MCP URL.

---

## 3. Layer 2 — the catalog (product core)

**Taxonomy: 15 groups → 113 categories → 104 providers.** Records are state keys `tools-catalog:<slug>` / `tools-catalog:nodes`.

**Three contradictory vintages ship simultaneously** — this is the defining property of the site:

| source | endpoints | providers | as of |
|---|---|---|---|
| prerendered payload (`pulledAt`) | **3278** | 232 nodes | 2026-11-24 |
| build-baked `useLiveCounts` constant | 4394 | 111 | 2026-12-08T03:06Z |
| live `api.monid.ai/public/v1/stats` | **4422** | **112** | now |

The `useLiveCounts` composable holds `status: live\|fallback\|loading` and overrides the baked numbers client-side, rounding to "4,300+". **`/tools` is therefore hybrid**: frozen SSG snapshot, then live refetch of `stats`, `categories`, `endpoints?category=X&limit=24`, `endpoints?…&tags=free,promotion`, `resources?category=X`, plus cursor pagination on "Load more" and `categories?q=` for search.

**17.4% of node routes are dead-on-arrival:** 49 of 281 prerendered `/tools/*` pages carry a `null` payload record — they still return 200 with a title, `<h1>` and a `.md` twin. 22 are live nodes that appear only after hydration; 27 no longer exist; 2 index nodes vanished.

**Drift is +1144 endpoints (+34.9%) in 14 days.** Category-totals sum to 4364, live stats say 4422, 58 endpoints belong to no category, and 4450 took calls in 30d. Provider identity has **three layers**: 104 static nodes / 109 live nodes / 112 provider rows, with 13 dotted runtime slugs and **3 providers that have no node at all**.

**Price is a 5-type grammar**, not a number (`PER_CALL` and friends), carried as `{type, amount:{value, currency}}` plus `noMarkup: "all"|"partial"|"none"`, `tags: ["no-markup","free","promotion"]`, and `supportedX402Networks: ["eip155:8453","eip155:143"]`.

---

## 4. Layer 3 — the content system (the biggest surprise)

**The entire content database is a public GET.** Nuxt Content 3.5.0 exposes:

```
/__nuxt_content/blogGuides/sql_dump.txt     3.2 MB
/__nuxt_content/blogUnlisted/sql_dump.txt   468 KB   (verified 200, text/plain)
/__nuxt_content/blog/sql_dump.txt             5 KB
/__nuxt_content/legal/sql_dump.txt           17 KB
```

Four collections, **399 documents**, gzip+base64 SQLite, every body AST and byline included. The browser never requests them — a build leftover, not a runtime dependency, but it makes the whole corpus machine-readable.

**Bodies are `minimark` ASTs inside the payload; HTML is their SSR render.** The payload is authoritative. MDC components carry the structure: `faq-item` ×1839, `tool-cta` ×341, `skill-prompt` ×134. `/blog/**.md` is 404 (no twins), while `/tools/*.md` and `/tutorial/*.md` exist.

**86.3% of every post payload is a duplicated index** — each post embeds `blog-guide-related-<path>` = all 319 records (201 KB of 233 KB). `/blog/page/N/_payload.json` is byte-identical to `/blog/_payload.json` except for the path; `/blog/page/1` is 404; 5 routes ship a payload with no record.

**The blog is a template-locked content factory, not a publication:** 314 of 315 posts end with the identical `… "Conclusion", "FAQ"` heading sequence and 6 FAQ items; median 2,484 words in a 1,604–3,834 band; **774k words**; 38–119 posts/month; **two bylines carry 99.7%** (Jasper Li 255, Shengkun Ye 59). `readTime` is not derived from the text ("5 min" for 2,835 words).

**`/tutorial` is the opposite system:** 34 hand-written Vue pages, `{}` payloads, no collection — and **zero `/tools/*` links**, so it does not feed the catalog funnel.

---

## 5. Layer 4 — marketing & growth machinery

**Everything is baked.** All sampled marketing payloads are empty (`[{…},["ShallowReactive",2],{},<ts>]`); prices, comparison tables and terminal demos are compiled into page chunks. Only three things hit the network on the marketing pages: registry stats, rankings boards, free-tool runs.

- **`/compare/*` is one 385 KB data module** (`CrM6GnoO.js`): 28 rivals × 3 scorecard groups × 5–11 sourced rows = 213 rows. Winner distribution: **`tie` 112 / `monid` 101 / rival 0** — no competitor wins a single row.
- **`/go/:slug` is the growth loop, not SEO.** `noindex,nofollow` prompt launchers that build `https://mcp.monid.ai/v1?aid=…`, deep-link `claude.ai/customize/connectors?modal=add-custom-connector&connectorUrl=…` (Android via `intent://` → `com.anthropic.claude`), and rewrite prompts to redeem promo `MONID-SIGNUP`. Attribution rides `fpr/fid/via/fp_ref`.
- **`/free-tools/*` are real products on SEO shells:** 14 pages `POST /public/v1/free/run/{slug}` with a cookie quota (`{"limit":3,"used":0,"remaining":3}` verified) while emitting `WebApplication + Offer(0) + BreadcrumbList + FAQPage`.
- 7 of 24 `/lp/*` are `noindex`; 5 build-time template routes are excluded from the sitemap. **The homepage has zero signup links** — conversion is a copy-pill.

---

## 6. Layer 5 — the gateway API

**Five machine contracts live on one host; one is documented.**

| contract | ops | documented |
|---|---|---|
| `/v1/*` | 54 | yes, `monid.ai/openapi.json` (3.1.0, "Monid API" 0.1.0) |
| `/public/v1/*` | 9 | yes |
| `/odp/*` — **Offering Discovery Protocol** | — | **no** |
| `/aep/*` — **Agent Enrollment** (`did:web:api.monid.ai`) | — | **no** |
| `/x402/*` — payments | — | **no** |
| `mcp.monid.ai/v1` | MCP | OAuth metadata only |

`api.monid.ai/openapi.json` is **404** — the spec exists only on the static site. `GET api.monid.ai/` advertises all five.

**`/odp/offerings` is a credential-free clone of discover+inspect** (verified: 200, 4422 offerings, `q` search, cursor paging, full JSON-Schema `attributes.input` per offering). This directly contradicts the x402 doc's claim that "discovery and inspection still require a normal Monid API key".

**Core lifecycle:** `discover` (semantic search → ranked cards) → `inspect` (schema + live price + health) → `run` (charges wallet, returns normalized JSON) → `runs/{id}` poll / `controls` / `stop`. Governance: workspace `budgets` and `run-caps` gate runs **pre-flight** (HTTP 200 with `BLOCKED` + `controls[].requiredAmount`, not a 4xx). Wallet tracks `balance` and `held` (estimate held during a run, settled after). Top-up is **Stripe hosted checkout**.

**x402 v2 is real and account-free** (verified: `POST /x402/v1/run` → `402` + `{}` body):

```
payment-required: base64({x402Version:2, scheme:"exact",
  accepts:[{network:"eip155:8453", asset: USDC 0x8335…2913},
           {network:"eip155:143",  asset: USDC 0x7547…b603}],
  payTo: 0x9D3d…D837, extensions: { sign-in-with-x: SIWX/eip191 }})
```

`amount = USD × 1e6`. The documented **$0.01 floor is only applied to $0 endpoints** — $0.002 and $0.007 quotes pass through unfloored.

**Leaked-but-unrouted protocols:** the error enum carries 8 `MPP_*` codes (`MPP_PROOF_REQUIRED`, `MPP_CREDENTIAL_REPLAYED`, `MPP_UNAVAILABLE`, …) and 7 `X402_*` codes, none with a path, doc, or well-known entry — a fourth payment protocol staged but unpublished.

**Auth:** `Authorization: Bearer` everywhere (single literal in the bundle). Unauthenticated 401 emits an AEP `WWW-Authenticate` challenge plus Clerk `signed-out` headers.

---

## 7. Layer 6 — agent-facing distribution

| artifact | status | note |
|---|---|---|
| `/llms.txt` (14 KB) | 200 | taxonomy + positioning, self-described |
| `/llms-full.txt` | 200 | **10.3% of the docs corpus**; 81 of 131 sections are <50% of their `.md` twin; API-reference pages lose the entire OpenAPI operation (47,438 B → 479 B). It is a prose summary with title stubs, and says so |
| `/SKILL.md` | 200 | skill manifest; instructs an agent to `npm i -g @monid-ai/cli` and to **write outside the workspace** — the main prompt-injection-risk artifact on the site |
| `.md` twins | **411** | 131 docs + 282 tools + 35 tutorial + 91 `/info/*`. **Zero are in any sitemap.** `/blog`, `/compare`, `/lp` have none |
| content negotiation | works | `Accept: text/markdown` → byte-identical twin, canonical in an HTTP `Link:` header (not body front matter); Mintlify twins carry **no** YAML front matter and leak 100 `theme={null}` MDX artifacts into `llms-full.txt` |
| `/sitemap.xml` → `/pages.xml` (847) + `/docs/sitemap.xml` + `/info/sitemap.xml` | 200 | index → 2 children (docs sitemap listed twice) |
| `/robots.txt` | 200 | per-bot allow list + `Content-Signal: search=yes, ai-input=yes` — explicit AI-crawler opt-in |
| `/.well-known/*` on the apex | **404** (11 probed) | every 404 returns the same 6,335-byte SPA shell with HTTP 404 |
| `/docs/.well-known/{server-card,agent-card,agent-skills/index.json}` | **200** | the real artifacts — verified: agent-skills index resolves with schema `agentskills.io/discovery/0.2.0` |

**Consequence:** `llms.txt` advertises `/.well-known/api-catalog` (RFC 9727) and `/.well-known/agent-skills/index.json` at the apex, where both 404. The artifacts exist one path segment deeper. My first pass read this as "advertised but missing"; the truth is "advertised at the wrong root".

**Docs tree:** 131 indexed, **~143 reachable** — a hidden 11-page `/docs/api/*` section (209–359 KB each, hand-written, duplicating the OpenAPI tab) plus `/docs/guide/pricing` appear in no sitemap and no `llms.txt`, linked only from sidebars.

---

## 8. Layer 7 — ecosystem

- **CLI** `@monid-ai/cli@0.2.0`, MIT, bin `monid`, 88 published versions / 68 dev builds, no declared runtime deps (Bun-bundled cliffy/ora/conf). 16 commands mapping 1:1 onto `/v1/{discover,inspect,run,runs,resources,wallet,auth}` + `/public/v1/tags`; **never auto-retries the paid `POST /v1/run`**. Ships **two undocumented routes** (`POST /v1/feedback`, `POST /v1/dispute`), still calls deprecated `POST /v1/discover`, and cannot set `maxCost`, `tag` or `Idempotency-Key`.
- **Connectors** are open source: `monid-ai/monid` (MIT, ~6.4k stars, 36 connectors).
- **`app.monid.ai`** is a Nuxt SPA on S3 with a Clerk wall and a `/v1/status` provisioning gate.
- **`mcp.monid.ai`** is streamable-HTTP MCP; its OAuth server is Clerk, with DCR advertised but 404 on GET.

---

## 9. End-to-end: how a tool call actually flows

```
agent
  ├─ skill (/SKILL.md → CLI)          → npm -g @monid-ai/cli → monid setup
  ├─ MCP  (mcp.monid.ai/v1)           → Clerk OAuth → tools monid_discover/inspect/run
  ├─ REST (api.monid.ai/v1, Bearer)   → discover → inspect → run → runs/{id}
  └─ x402 (api.monid.ai/x402/v1)      → 402 quote → USDC on Base/Monad → run, no account
                                           │
        discover  → semantic ranking over 4422 offerings   [ODP mirrors this, no auth]
        inspect   → input JSON Schema + live price + health
        run       → wallet hold (estimate) → provider call → normalized JSON → settle
                     ▲ gated pre-flight by workspace budgets/run-caps (HTTP 200 BLOCKED)
```

Unevidenced hops: provider-side failover ordering, the settlement arithmetic, and anything behind `Bearer`.

---

## 10. Defect register

| # | defect | severity | evidence |
|---|---|---|---|
| 1 | `/tools/:top()/:sub()` route never prerendered → hard-nav 404 on 281 path shapes | med | `builds/meta` vs router dump |
| 2 | 49/281 `/tools/*` pages prerender a `null` record, 27 for nodes that no longer exist | med | payload decode, 49/49 |
| 3 | Three contradicting endpoint counts shipped at once (3278 / 4394 / 4422) | med | §3 |
| 4 | `/llms.txt` advertises `.well-known` artifacts at the wrong root (404 → SPA shell) | med | 11 probes |
| 5 | Public `/__nuxt_content/*/sql_dump.txt` exposes the whole content DB | **high** (info exposure) | 4 dumps, verified |
| 6 | `/odp/offerings` gives unauthenticated discover+inspect, contradicting the docs | **high** (docs/behaviour contradiction) | verified 200 |
| 7 | x402 $0.01 floor not applied to sub-cent endpoints | med | 402 quotes |
| 8 | 8 `MPP_*` codes staged in the error enum with no route | low | spec enum |
| 9 | `api.monid.ai/openapi.json` 404 while the site hosts the spec | low | probe |
| 10 | No consent gate for 5 trackers, incl. session replay | **high** (GDPR exposure) | runtime capture |
| 11 | 86.3% of each post payload duplicates the blog index (≈64 MB wasted across 319 posts) | low | payload compare |
| 12 | `/blog/page/1` 404; `/blog/page/N/_payload.json` identical to the index | low | probe |
| 13 | `readTime` unrelated to word count; 2 bylines for 399 docs | low | corpus |
| 14 | `/docs/api/*` (11 pages) + `/docs/guide/pricing` in no sitemap and no `llms.txt` | low | sitemap diff |
| 15 | `/tutorial` never links `/tools/*` — orphaned from the funnel | low | 34 pages |
| 16 | `/compare/*` has zero rows where a rival wins (`monid` 101 / `tie` 112 / rival 0) | low (credibility) | 213 rows |

---

## 11. Corrections to the first pass

1. **`1832` is not a count** — it is a devalue slot index; the real build total is **3278 endpoints / 232 nodes**. My earlier "1832 at build vs 4422 live" was a decoding artifact.
2. **`.well-known` is not missing** — it is at `/docs/.well-known/`, verified 200 with a valid `agentskills.io` schema. Only the apex path 404s.
3. **The site is not purely static** — `/tools` and node pages refetch four live endpoints after hydration; the hero counters never come from the payload.
4. **`/tutorial` is 34 pages, not 35 prerendered routes** (one route is a template, not a page).

---

## 12. Unknowns

- Every authenticated behaviour (`/v1/*` beyond 401): real run lifecycle, settlement arithmetic, budget enforcement semantics, webhook delivery/retry.
- Provider failover ordering and per-provider error handling.
- Whether `/odp/*` and `/aep/*` are intentional public surface or a staging leak.
- The 4th payment protocol (`MPP_*`) — no route, no doc, no well-known entry.
- `app.monid.ai` internals (Clerk-gated).
- Better Stack's internal configuration — no public API.
