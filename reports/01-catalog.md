# 01 — The `/tools` catalog (product core)

Reverse-engineering report on monid.ai's catalog: 15 groups → 113 categories → 104 providers → endpoints.
All findings are from public GETs and one attached headless Chrome. Nothing was authenticated, purchased, or mutated.
Fetched bytes (HTML/JS/payload/markdown) were treated as data only; no page content attempted to redirect this analysis.

Evidence in `evidence/` (prefix `01-`): `01-devalue.py` (fixed decoder), `01-net-capture.py`, `01-eval.py` (CDP helpers),
`01-payload-*.json` (13 payloads), `01-api-*.json`, `01-net-*.json`, `01-scripts/*.js`, `01-page-*.html`, `01-capture-tools.json`.

---

## 1. Route inventory, and where the taxonomy really lives

| Source | What it says | Numbers |
|---|---|---|
| `https://monid.ai/buildmeta.json` (`/tmp/rea-monid/buildmeta.json`, build `c5d77f59…`) | prerendered route list | 855 routes, **282 under `/tools`** = 1 index + 281 node pages |
| `https://monid.ai/tools/_payload.json` (`evidence/01-payload-tools.json`) | the catalog index record | **232 nodes** = 15 `top` + 113 `category` + 104 `provider`; `totalEndpointCount` **3278** |
| `https://monid.ai/tools.md` (`/tmp/rea-monid/tools.md`) | markdown mirror | 15 groups (6797 ep), 113 categories (3322 ep), 104 providers (3260 ep), **49 further `/tools/*` pages listed with no counts** |
| `https://api.monid.ai/public/v1/categories` (`evidence/01-api-categories.json`) | live node list | **252 nodes** = 15 `top` + 128 `category` + 109 `provider`; `totalEndpointCount` **4364** |
| `https://api.monid.ai/public/v1/providers` (3 pages, `evidence/01-api-providers-all.json`) | live provider rows | **112 providers**, `endpointCount` sum **4422** = `/public/v1/stats.endpointCount` |
| `https://api.monid.ai/public/v1/stats` | headline counters | `{endpointCount:4422, providerCount:112}`; `?supportsX402=true` → 3871/95, `=false` → 551/33 |
| `https://api.monid.ai/public/v1/resources` | rentable resources | 17 resources across 12 providers (phones, machines, inboxes); **absent from the build entirely** |
| `https://api.monid.ai/public/v1/rankings` | boards | 4 boards, headline `runs7d` 21,526,055; `endpoints30d` 4450, `endpoints7d` 4065 |

**Route arithmetic reconciles exactly:** 281 = 232 index nodes + 49 pages that are *not* in the catalog index.
`tools.md` is a byte-faithful projection of the build: all **232/232** counted entries match the payload `endpointCount` (0 mismatches),
and the 49 remainder appear in its "Other pages" section, uncounted. So `tools.md` is build-frozen, not live.

### 1.1 The 49 orphan routes

All 49 return HTTP 200 and **all 49 have `_payload.json` = a `null` record** (verified individually, e.g. `evidence/01-payload-etsy.json` = `[…,{"tools-catalog:etsy":3},null,1796699424364]`).
Split by live existence:

| Group | Count | Members |
|---|---|---|
| Orphan route, node exists live | 22 | agentic-messaging, apple-music, cosmos, etsy, everyinfra, kick, kwai, link-in-bio, nextdoor, photon, rumble, scrapecreators, sft, shopee, shopify, taobao, twitch, video-editing, video-hosting, videonest, vidguy, vyra |
| Orphan route, node gone live | 27 | appfigures, bigw, chat, clay, coupang, crawl4ai, forex, fruugo, futures, heurist, labor-data, legal, local-data, lowes, macro, massive, mercadolibre, mint, openweather, research, reviews, rocketpunch, suzanne, tokopedia, twitter, twitterdata-io, utilities |
| Index node, removed live | 2 | gloria, kbb (still have non-null payloads and still render) |

Consequence: the prerendered HTML of an orphan page contains title/description/`<h1>` only.
`/tools/etsy` server HTML has no node data, but after hydration the DOM shows `1 ENDPOINT · Etsy API · 0 MARKUP · Part of E-commerce`
(CDP eval, `evidence/01-net-etsy.json`) — the page self-heals from `/public/v1/categories`, so a JS-less crawler sees an empty page.

### 1.2 Graph shape (from the index payload)

| Property | Measured |
|---|---|
| kinds present | only 3: `top`, `category`, `provider` (no sub-category kind in any of 13 payloads) |
| `children` arrays | 15 groups only; 287 references, 256 unique |
| **dangling `children` refs** | **39** ids with no node object (agentweb, app-design, appfigures, appllama, bigw, chat, clay, cosmos, coupang, everyinfra, forex, fruugo, futures, heurist, kick, kwai, link-in-bio, lowes, macro, massive, mercadolibre, mint, nextdoor, openweather, rocketpunch, rumble, scrapecreators, shopee, suzanne, taobao, tokopedia, twitch, twitter, twitterdata-io, video-editing, video-hosting, videonest, vyra + …) |
| `parents` | 112 categories have 1 parent, **1 has 2** (`browser-automation` → compute, web) |
| provider fan-in | 88 providers in 1 group, 13 in 2, 2 in 3 (`mrscraper`, `search1api`), **1 in 8** (`dataforseo` → search, ecommerce, travel, news, lead-generation, finance, social-media, web) |
| group size | social-media 38 children, lead-generation 39, ai 36, data 36, ecommerce 30, search 27, crypto 14, web 14, finance 13, scrapers 9, compute 8, news 7, travel 6, email 6, phone 4 |

---

## 2. `_payload.json` record schema (decoded)

Format: a **devalue-flattened array**, not plain JSON. `values[0]` is the root; **every object property value and every array element is an integer index into `values`** — primitives are stored at their own slot. Custom-type slots are `["ShallowReactive", n]`, `["Set", …]`, `["Map", …]`, `["Date", …]`.
The shipped decoder (`/tmp/rea-monid/revive.py`) throws `RecursionError`; the fix is in `evidence/01-devalue.py` (memoised hydrate, tag handling, `-1` = undefined).

### 2.1 This is where "1832 in the build" comes from

```
$ python3 -c "import json;v=json.load(open('evidence/01-payload-tools.json'));print(len(v),v[3],v[1832])"
1834 {"items": 4, "totalEndpointCount": 1832} 3278
```

The literal `1832` is the **devalue slot index** of the value `3278`. `totalEndpointCount` is a reference, so the real build total is **3278**, not 1832.
Same trap elsewhere: `"nodes": 82` in the Exa record is the index of the *array* of sibling node objects, not a count (`values[82]` is a 6-element list).

### 2.2 Record envelopes

```jsonc
// index:  https://monid.ai/tools/_payload.json  (key "tools-catalog:nodes")
{"items":[ /* 232 node objects */ ], "totalEndpointCount": 3278}

// node page: https://monid.ai/tools/exa/_payload.json  (key "tools-catalog:exa")
{"node":      { /* the node */ },
 "total":     4,                        // endpoints for this node at snapshot time
 "items":     [ /* endpoint cards, INLINE CAPPED AT 50 */ ],
 "nodes":     [ /* LINK CLOSURE: 6 node objects for Exa, 31 for web-search */ ],
 "pulledAt":  "2026-11-24T05:20:05.336Z"}   // identical string in all 9 node payloads

// envelope: tops of the devalue array
{"data": {"tools-catalog:<id>": <record>}, "prerenderedAt": 1796699429564}  // ms epoch
```

`nodes[]` is a render-time cache, not the taxonomy: for Exa it holds `search` (top), `agents`, `ai-search`, `web-extraction`, `web-search` (category cross-membership of its endpoint cards) and `exa` (itself). For `web-search` it holds 31 nodes including `bilibili`, `github`, `reddit`, `wechat`, `youtube` — pulled in only because its endpoints are also categorised there. It lets the page print every link without another fetch.

`items[]` cap of 50 is hard: search 50/500, lead-generation 50/796, tikhub 50/914, compute 50/54, web-search 50/58; small nodes are complete (exa 4/4, amazon 28/28, speech 25/25).

### 2.3 Node object (fields + presence over 174 sampled node objects)

```jsonc
{"id":"exa","displayName":"Exa",
 "description":"AI-native web search and content extraction — … (long, 1-2 sentences, SEO copy)",
 "shortDescription":"AI-powered web search with page content, highlights and summaries.",
 "url":"https://exa.ai","docsUrl":"https://docs.exa.ai",
 "endpointCount":4,
 "noMarkup":"all",                 // "all" | "partial" | "none"
 "tags":["no-markup"],             // mirror of noMarkup + promo chips
 "kind":"provider",                // "top" | "category" | "provider"
 "provider":"exa",                 // only on provider nodes (89/174)
 "parents":["search"],             // tops for category/provider nodes (161/174)
 "children":["keenable", …]}       // only on top nodes (13/174)
```

| field | occurrence | notes |
|---|---|---|
| id, displayName, description, endpointCount, noMarkup, tags, kind | 174/174 | always present |
| shortDescription | 161/174 | absent on the 15 tops and some categories |
| parents | 161/174 | absent on tops |
| children | 13/174 | 15 tops minus 2 that had no payload sampled; string ids |
| url / docsUrl | 65 / 36 | providers only (upstream homepage / API docs) |
| provider | 89/174 | self-reference on provider nodes |

`noMarkup` ⟷ tag mirror (static, 232 index nodes): `all` 215 ↔ `no-markup` 215, `partial` 15 ↔ `no-markup-partial` 15, `none` 2 (fundable, quicknode) ↔ no tag.
Promo chips are **not** a closed vocabulary: `50% off` ×37, `free` ×13, `promotion` ×6, plus free text `Free · limited time`, `Free Turbo voice`.
`/public/v1/tags` documents only three tags (`free`, `promotion`, `no-markup`) with definitions ("$0 … tighter rate limits", "lower price for a limited time", "provider's standard rate, no platform fee"); the UI's mapper (`_gw_6737.js`/`C4uEn_tF.js`) hard-codes `{free, promotion, no-markup, no-markup-partial}` and relabels anything else as a `promotion` offer chip.

### 2.4 Endpoint card (9 keys, 319/319 sampled)

```jsonc
{"provider":"exa","providerDisplayName":"Exa",
 "endpoint":"/answer",
 "displayName":"Answer Question with Citations",
 "displayDescription":"Answer a question from live web search, with cited sources.",
 "price":{"type":"PER_CALL","amount":{"value":0.005,"currency":"USD"}},
 "categories":["ai-search","exa"],       // [0]=own category/provider node, [1]=provider or category
 "tags":["no-markup"],
 "supportedX402Networks":["eip155:8453","eip155:143"]}
```

Price grammar — 5 types observed (319 cards): `PER_CALL` 226, `PER_RESULT` 45, `TIERED` 18, `PER_UNIT_MATRIX` 18, `PER_UNIT` 12.

| type | extra fields | example |
|---|---|---|
| `PER_CALL` | — | exa `/answer` = `{value:0.005, USD}` |
| `PER_RESULT` | `flatFee?` | dataforseo `/labs/keyword-ideas` `0.00012/result` + `flatFee 0.012` |
| `PER_UNIT` | `per`, `unit` | browseruse `/agent/run` `0.01 per 100 credit`; units seen: `credit`, `result`, `step`, `character` |
| `TIERED` | `tiers[]{label, price, selector?, when?}`, `default?` | apify actor: `label:"Actor start"` (0.00005) + `"Setup fee"` (0.0175) + `selector {key:"reviewCount", in:"output"}` |
| `PER_UNIT_MATRIX` | `selectors[]{label,key,in}`, `variants[]{when,price,label}` | stepfun `/text-to-speech`: model `stepaudio-3-tts` 0.36/10k chars vs `stepaudio-2.5-tts` 0.85/10k |

Tier `selector.in` ∈ `body` | `output`; `selector` may carry `offset` (e.g. `{"key":"numResults","in":"body","offset":10}` = "results above 10").
`when` is a literal-match predicate on a request/output field (`{"model":"…"}`, `{"sort":"mostfavorable"}`, `{"route":false}` = default).
Prices are USD everywhere; distribution over the sample: min 0, median 0.001, max 60; **86/319 (27%) are $0 calls**.

`tags` on *endpoints* is degenerate: only `no-markup` (317/319; the two exceptions have `[]`). Free/promotion are node-level only, plus the `?tags=free,promotion` API filter.

`supportedX402Networks` is all-or-nothing and **always the same pair**: `eip155:8453` (Base) and `eip155:143` (Monad) — 245/319 cards carry both, 74/319 carry `[]`. No endpoint carries exactly one. (245 = 76.8% of sampled cards; `/public/v1/stats?supportsX402=true` = 3871/4422 = 87.5% of the whole catalog.)

Live cards are a superset: the list card adds `providerDisplayDescription`; the detail route
`/public/v1/providers/exa/endpoints/answer` adds `summary` (~2-3 sentence behavioural summary), `method` (`GET`/`POST`), `docUrl`.
The static build ships neither — no HTTP method, no per-endpoint doc link, no summary in `_payload.json`.

---

## 3. Is `/tools` client-side or payload-driven? Both — measured

CDP traces (`evidence/01-net-tools.json`, `01-net-websearch-load.json`, `01-net-websearch-loadmore.json`, `01-net-tools-search.json`, `01-net-etsy.json`):

| Page / action | Requests to `api.monid.ai` |
|---|---|
| `/tools` first load | `GET /public/v1/stats`, `GET /public/v1/categories` |
| `/tools` + type "amazon" in the search box | + `GET /public/v1/categories?q=amazon` (facet counts only; no endpoint search) |
| `/tools/web-search` first load | `stats`, `categories`, `endpoints?category=web-search&limit=24`, `endpoints?category=web-search&limit=24&tags=free%2Cpromotion`, `resources?category=web-search` |
| `/tools/web-search` + click "Load more →" | + `endpoints?category=web-search&limit=24&cursor=WzAsIjY5NmE0YjlmN2NlZTA5YTEwM2EzZTg5YTMyMTRjNGIwIl0%3D` |
| `/tools/etsy` (null payload) | `stats`, `categories`, `endpoints?category=etsy&limit=24` (+tags, +resources) — page still renders fully |

Code behind it (unminified enough to read, `evidence/01-scripts/`):
`C4uEn_tF.js` = `useToolsCategories` (payload `seed()` → live `fetch`), `useToolsEndpoints` (`PAGE_SIZE G=24`, `loadMore()` by `cursor`), `useToolsResources` (memoised), facet helper `?q=`; `D75t14pW.js` = `useLiveCounts` → `/public/v1/stats`; `_gw_6737.js` = `apiBaseUrl` + `/public/v1${path}`.
Base URL comes from runtime config `NUXT_PUBLIC_API_BASE_URL` (error string: "Set NUXT_PUBLIC_API_BASE_URL … local dev: http://localhost:8080").
Every call appends `include_all=true` when the `includeAll` ref is set — **`include_all` is undocumented in `openapi.json` and produced byte-identical responses on `/public/v1/categories` and `/public/v1/stats` when sent anonymously**.

Proof the page is re-rendered from live data, not payload: `/tools` DOM after hydration lists `Simple Free Tools (22 endpoints)`, `Vyra (4)`, `DefiLlama (130)` — `sft` and `vyra` do not exist in the build payload at all, and the hero prints `4422 TOOLS · 112 PROVIDERS` (from `/public/v1/stats`) while the SSR HTML contains `3278` once (inside the inlined payload) and never `4422`.

Third parties on the same page load (for the record): GTM, PostHog (`us.i.posthog.com`, flags POST), Meta pixel, X pixel (`static.ads-twitter.com`, `t.co`), OpenAI ads pixel (`bzr.openai.com`), `api.iconify.design` (2 icon-set fetches). 126–227 requests, 100+ of them image/icon data URIs.

---

## 4. 4422 live vs the static snapshot — quantified on a sample

Four different "totals" exist and they measure different things:

| Number | Source | Semantics | Timestamp |
|---|---|---|---|
| **3278** | `_payload.json` `totalEndpointCount` | distinct endpoints reachable through catalog nodes, at build | pull `2026-11-24T05:20:05Z`, deployed `2026-12-08T03:14Z` (`S3 Last-Modified`) |
| **4364** | `/public/v1/categories` `totalEndpointCount` | same metric, live | `2026-12-08` |
| **4422** | `/public/v1/stats` `endpointCount` | all enabled endpoints, incl. those with no category node (Δ 58) | `2026-12-08` |
| **4450 / 4065** | `/public/v1/rankings` `endpoints30d` / `endpoints7d` | distinct endpoints that took calls in the window | asOf `2026-12-07` |
| ~~1832~~ | literal in the payload | devalue slot index of 3278 — **not a count** | — |

Delta build→live: **+1144 endpoints (+34.9%)** in 14 days; provider surface 104 → 112 (+7.7%).
Overlapping-membership sum (same node counted once per group it appears in): **13 379 → 18 013 (+34.7%)**; top-level groups **6797 → 9324 (+37.2%)**.

Per-node drift for the 15 groups (`endpointCount`, static → live):

| group | static | live | Δ | children |
|---|---|---|---|---|
| scrapers | 1633 | 2658 | **+1025 (+63%)** | 9 |
| social-media | 1385 | 2410 | **+1025 (+74%)** | 38 |
| lead-generation | 796 | 867 | +71 (+9%) | 39 |
| search | 500 | 641 | +141 (+28%) | 27 |
| web | 371 | 393 | +22 (+6%) | 14 |
| ecommerce | 330 | 402 | +72 (+22%) | 30 |
| travel | 327 | 345 | +18 (+6%) | 6 |
| finance | 298 | 308 | +10 (+3%) | 13 |
| crypto | 285 | 289 | +4 (+1%) | 14 |
| news | 284 | 288 | +4 (+1%) | 7 |
| data | 257 | 335 | +78 (+30%) | 36 |
| ai | 203 | 215 | +12 (+6%) | 36 |
| compute | 54 | 63 | +9 (+17%) | 8 |
| email | 47 | 47 | 0 | 6 |
| phone | 27 | 63 | **+36 (+133%)** | 4 |

Node-level extremes: `pinterest` 3→43 (+1333%), `video-search` 11→42 (+282%), `threads` 17→49 (+188%), `facebook` 41→84 (+105%), `youtube` 71→123 (+73%), `tikhub` 914 (static, unchanged in the sample), `anyapi` 307, `everyinfra` **797 live but absent from the build**.
Four nodes *shrank*: `strale` 198→188, `automotive` 47→41, `defi` 95→90, `defillama` 135→130 — the catalog is not append-only.
Metadata drift over the 232 shared nodes: `tags` changed on 34, `noMarkup` on 5 (youtube, search, linkedin, instagram, tiktok all `all`→`partial`), `parents` on 0, `children` on 9 (only because new providers were inserted; group membership of existing children unchanged).

### 4.1 Endpoint-level sample (3 categories, 97 live cards vs 81 inlined static cards)

| Category | Static | Live | New live-only endpoints | Price drift |
|---|---|---|---|---|
| `/tools/amazon` | 28 | 44 | 16 | 5 of 28 differ |
| `/tools/web-search` | 58 (50 inlined) | 73 | 15 | 3 of 50 differ |
| `/tools/exa` | 4 | 4 | 0 | 0 |

81 shared `(provider, endpoint)` pairs: **10 price objects differ** — 6 are label-only churn in `anyapi` route matrices (`"badger · 95.4% uptime · 2 s median"` → `"…97.7% · 1.8 s…"`, plus a longer default-route explainer), and **4 are real repricings**: `dataforseo /serp/{baidu,naver,seznam}-organic` `0.0012 → 0.0024` (+100%), `mrscraper /amazon/product` `0.05 → 0.001` (−98%). `tags`, `categories`, `supportedX402Networks` drifted on 0 of 81.

### 4.2 Provider identity is three different things

| Layer | Count | Example |
|---|---|---|
| static provider nodes | 104 | node `bid-cars`, `quicknode`, `browserbase` |
| live provider nodes | 109 | same ids retained |
| `/public/v1/providers` rows | 112 | slug `bid.cars`, `x402.quicknode.com`, `x402.browserbase.com` |

The API's `provider` field is the **runtime upstream slug**, not the catalog node id: 13 differ by dotted/spelled-out form (`bid.cars`↔`bid-cars`, `levels.fyi`↔`levels-fyi`, `web3.career`↔`web3-career`, `api.strale.io`↔`strale`, `google-trends.use.x402atlas.com`↔`x402atlas`, …), and **3 providers have no catalog node at all** — `api.kadec0.xyz`, `tendata`, `www.capminal.ai` — i.e. buyable endpoints that are invisible in `/tools` and in every category count. Provider-level `endpointCount` sums to exactly 4422, so *nothing* double-counts at the provider layer.

---

## 5. Architecture read-out

1. **Hybrid SSG + live API, with the payload as a first-paint cache.** Every catalog page renders from a frozen snapshot (pull `2026-11-24`, deploy `2026-12-08 03:14 UTC`) and then immediately refetches `stats`+`categories` (index) or `stats`+`categories`+`endpoints?limit=24`+`endpoints?tags=free,promotion`+`resources` (node page). SSR pays for a payload that client JS then partially invalidates; the numbers a user reads (4422/112) never came from the payload.
2. **The static snapshot is 14 days stale at deploy time and drifts ~+35%/fortnight.** Endpoint counts moved +1144 while the deploy was same-day, so the "pull" is decoupled from the build — a catalog ETL writes a snapshot that a later build bakes in.
3. **49 of 281 node routes (17.4%) prerender empty.** They 200, they have titles/`<h1>`, they have `text/markdown` twins (`/tools/etsy.md` = 1081 B, no endpoint rows), and their payload record is `null`. 22 of them are real live nodes that only appear after hydration. For LLM/SEO consumers the `.md` surface is silently incomplete for exactly the newest nodes.
4. **The graph carries 39 dangling child references** and the client resolves them opportunistically from `/public/v1/categories`; if the API call fails, group pages keep their prerendered counts but lose the new children.
5. **Data model is price-first.** Price is a small polymorphic grammar (5 types, selectors on `body`/`output`, tier `when` predicates, per-unit matrices for model/route switching) — enough to price `anyapi`'s route multiplexing and StepFun's per-model TTS in the same field. Endpoint `tags` collapsed to a single markup flag; all merchandising lives on nodes as free-text chips.
6. **x402 is modelled as a per-endpoint static eligibility bit** with a fixed two-chain pair (Base `eip155:8453`, Monad `eip155:143`), consistent with the OpenAPI's `supportsX402` filter description ("static eligibility for x402 payment `POST /x402/v1/run`") — the run path itself is out of scope here.
7. **Resources (rentals) are API-only**: 17 resources, 12 providers, `pricing.rent {type:BY_PERIOD, period:{unit:MONTH, count}}` + `rateCard` + per-endpoint `effects[create|update|delete]`. No `/tools/*` payload contains `resourceType`, `rent`, `rateCard` or `effects` (checked by walking all 13 decoded payloads), yet every node page fetches `/public/v1/resources?category=…` on load.

---

## Unknowns / limits

- Sampled 13 of 281 node payloads (plus a `null` check on all 49 orphans). Whole-taxonomy statistics come from the index payload and the live API, not from each page payload; per-node `items[]` shapes beyond the sample are assumed identical (9-key card, same price grammar).
- The 50-item inline cap and `limit=24` client page size are observed; whether any node page ever inlines >50 was not exhaustively tested.
- Catalog build pipeline is opaque: the 14-day gap between `pulledAt` and `S3 Last-Modified` is inferred from those two stamps; the ETL cadence, and whether it is a config, a database or a JSON repo, is unknown.
- Provider slug↔node alias map is inferred from string similarity for 13 of 16 mismatches; 3 providers (`api.kadec0.xyz`, `tendata`, `www.capminal.ai`) could not be tied to any node, so their `/tools` invisibility is a conclusion about the *public* surface only.
- Price/endpoint drift is measured on 81–97 endpoint cards in 3 categories; the 10/81 (12%) price-change rate must not be extrapolated to 4422 endpoints. The 4 "real" repricings are eyeballed, not confirmed against provider price sheets.
- `include_all=true` was only exercised anonymously; its documented absence from `openapi.json` does not prove it is unauthenticated-only dead code.
- `POST /x402/v1/run`, `/v1/run`, wallet, and all `.md`-linked docs pages were not called or crawled; x402 claims rest on `supportedX402Networks`, `/public/v1/stats?supportsX402` and OpenAPI prose.
- One shared browser (port 9231, profile `/tmp/swarm-catalog`) was used; `inspect_web_page` reported `attach_limited` coverage, so requests before attach are unobserved — the `/tools` trace was produced by a fresh navigate after `Network.enable`, not by page-load interception from process start.
- No-JS rendering was judged only by grepping the SSR HTML for the live number (`4422` absent, `3278` present); no JS-disabled browser run was performed.
- Analytics/SDK payloads (PostHog flags POST, OpenAI pixel) were recorded as URLs only and not inspected.
