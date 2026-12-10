# 08 — Harvest of the monid ODP catalog

Slice owner: harvest. Delivered files: `tools/harvest-odp.mjs`, `data/catalog.json`, `data/harvest/` (checkpoint), this report.
Mode: read-only GETs against `api.monid.ai`, no auth, ≤6 concurrent, 3 retries with exponential backoff, 20 s timeout, resumable.

## 1. Headline

| metric | harvested | live source of truth | coverage |
|---|---|---|---|
| endpoints | 3,530 | 4,422 | 79.8% |
| providers | 112 | 112 | 100.0% |
| categories | 63 | — (252 collection ids incl. provider slugs) | — |

- `complete`: **false** — `data/catalog.json` is a partial snapshot taken 2026-12-08T21:27:55.765Z.
- Source of truth: `https://api.monid.ai/public/v1/stats` → `{"endpointCount":4422,"providerCount":112}`.
- Detail records fetched: 3,530 lines in `data/harvest/details.jsonl`, 1 unrecovered after retries.
- Ids enumerated: 3,531 (79.9% of the catalog).

## 2. Enumeration is the bottleneck, not fetching

The obvious approach — page `/odp/offerings` on the returned `next` cursor — **cannot reach the whole catalog**. The server stops returning a `next` cursor after 200–300 documents:

| walk | documents seen | pages | notes |
|---|---|---|---|
| `/odp/offerings?limit=50` (no filter) | 299 | 6 | cursor disappears mid-collection |
| `/odp/offerings?limit=100` | 197 | 4 | same budget, different page shape |
| `/public/v1/endpoints?limit=100` | 309 | 14 | same collection, same cursor namespace (identical first cursor) |
| `/public/v1/endpoints?provider=serpapi` | 108 | 4 | provider count is 124 → filter is indexed, budget still applies |
| `/public/v1/endpoints?provider=tikhub` | 68 | 2 | provider count is 930 → budget truncates hard |
| `/odp/offerings?q=tikhub` | 400 | 20 | text filter pages deeper, still not exhaustive |

Leapfrogging (restart a chain from the deepest cursor seen) yields no new documents: the cap is on scan depth, not on the cursor chain.
`?ids=`, `?id=&id=`, `?expand=`, `?collection=`, `?categories=`, `?offset=`, `?page=`, `?skip=` are all ignored (identical first item, no filter effect).

**What works**: `?provider=` on `/public/v1/endpoints` and `?q=` on `/odp/offerings` are both indexed and each walk gets its own budget. `tools/harvest-odp.mjs` therefore unions four enumerators:

1. unfiltered `/odp/offerings` walk;
2. unfiltered `/public/v1/endpoints` walk, ids derived as `${provider}--${endpoint with / → ~}`;
3. one `/public/v1/endpoints?provider=<id>` walk per provider (112 providers);
4. one `/odp/offerings?q=<displayName>` walk per provider.

That produced **3,531 unique ids**. Derived ids are verified by the detail fetch (the authority); a bad derivation costs a 404, never a wrong record.

## 3. Top 20 providers by endpoint count

| # | provider | id | endpoints (harvested) |
|---|---|---|---|
| 1 | EveryInfra | `everyinfra` | 639 |
| 2 | AnyAPI | `anyapi` | 334 |
| 3 | TikHub | `tikhub` | 310 |
| 4 | DataForSEO | `dataforseo` | 216 |
| 5 | Litescrape | `litescrape` | 176 |
| 6 | ScrapeCreators | `scrapecreators` | 133 |
| 7 | DefiLlama | `defillama` | 130 |
| 8 | Strale | `api.strale.io` | 128 |
| 9 | SerpApi | `serpapi` | 124 |
| 10 | Surf | `surf` | 105 |
| 11 | Apify | `apify` | 61 |
| 12 | api.kadec0.xyz | `api.kadec0.xyz` | 57 |
| 13 | MrScraper | `mrscraper` | 50 |
| 14 | Jinko | `jinko` | 38 |
| 15 | Meshy | `meshy` | 38 |
| 16 | Ahrefs | `ahrefs` | 36 |
| 17 | BlockRun | `blockrun.ai` | 36 |
| 18 | Photon | `photon` | 36 |
| 19 | AgentMail | `agentmail` | 35 |
| 20 | akta | `akta` | 27 |

## 4. Categories

63 categories are populated in the snapshot. A category is the first entry of `collection_ids` that is a real category in `/public/v1/categories`; provider slugs are collections too and are excluded, otherwise `dataforseo--~labs~keyword-ideas` would be categorised as the provider `dataforseo` rather than `seo`.

| category | id | endpoints |
|---|---|---|
| Scrapers | `scrapers` | 648 |
| Crypto & DeFi | `crypto` | 278 |
| E-commerce | `ecommerce` | 261 |
| Data | `data` | 253 |
| Company Search & Enrichment | `company-enrichment` | 248 |
| Lead Gen | `lead-generation` | 209 |
| Gen AI | `ai` | 155 |
| Instagram | `instagram` | 155 |
| Douyin | `douyin` | 150 |
| Search & SEO | `search` | 75 |
| Facebook | `facebook` | 66 |
| Stocks & Funds | `equities` | 63 |
| uncategorized | `uncategorized` | 58 |
| 3D Generation | `3d-generation` | 57 |
| App Stores | `app-stores` | 55 |
| Hotels | `hotels` | 51 |
| Reddit | `reddit` | 49 |
| Maps & Places | `maps` | 48 |
| Amazon | `amazon` | 41 |
| Automotive | `automotive` | 41 |
| Pinterest | `pinterest` | 38 |
| Agentic Messaging | `agentic-messaging` | 36 |
| Browser Automation | `browser-automation` | 36 |
| Agentic Email | `agentic-email` | 35 |
| Company Reviews | `company-reviews` | 35 |

_Rest of the 63 categories are in `data/catalog.json`._

### 4.1 Cross-check against what the site itself renders

Headless Chrome on `https://monid.ai/tools`, then the category page for each slug, reading the `N ENDPOINTS` headline from the rendered DOM (REA `inspect_web_page`, evidence `ev_38905e595caba7b40ed092ef2e8b357c1e2a0c9cb11732a64cea9df06ea76352`, plus CDP `Runtime.evaluate` for the per-page text). The landing page renders **"4422 TOOLS · 112 PROVIDERS"**, identical to `/public/v1/stats`.

| site page | rendered | /public/v1/categories | verdict |
|---|---|---|---|
| `/tools/social-media` | 2,410 | 2,410 | agree |
| `/tools/scrapers` | 2,658 | 2,658 | agree |
| `/tools/tiktok` | 262 | 262 | agree |
| `/tools/crypto` | 289 | 289 | agree |
| `/tools/dataforseo` | 216 | 216 | agree |
| `/tools/lead-generation` | 796 | 867 | DISAGREE (API +71) |

Consequence: `social-media`, `scrapers`, `tiktok`, `crypto` and `dataforseo` agree exactly between the rendered site and the API, but `lead-generation` does not (`/tools/lead-generation` renders **796**, `/public/v1/categories` reports **867** for the same id). `/tools/search` rendered no `N ENDPOINTS` headline at all. Categories also overlap (one offering belongs to many collections), so no single category total is a completeness oracle — only the global 4,422 is.

## 5. Price distribution

| metric | value |
|---|---|
| min | $0.0000 (0 micros) |
| median | $0.0014 (1,389 micros) |
| max | $60.0000 (60,000,000 micros) |
| p10 / p90 | $0.0002 / $0.0400 |
| free (price 0 or absent) | 265 (7.5%) |
| one call of every endpoint | $159.64 (159,636,428 micros) |
| distinct prices | 274 |

Price types seen in the raw records: `fixed` 2,246, `metered` 567, `starting_at` 452, `free` 213, `quote` 52.
`price_micros` = `round(parseFloat(price.amount) * 1e6)`. For `type:"metered"` records `amount` is **per unit** (e.g. DataForSEO `0.00012` = 120 micros **per result**), so a metered endpoint's cost per call is not the stored number — it is a floor. The single-call total above therefore mixes per-call and per-unit prices and is an upper-bound-shaped estimate, not a bill.

## 6. Record completeness

| field | missing | share |
|---|---|---|
| path | 0 | 0.0% |
| input | 0 | 0.0% |
| price | 265 | 7.5% |
| description | 0 | 0.0% |

- `price_micros = 0` conflates "free" with "no price field"; the raw `price.type` in `data/harvest/details.jsonl` is the way to tell them apart.
- `input` is stored **verbatim** from `attributes.input`; no normalisation happens in this slice.
- 58 records have an empty `collection_ids` (short-tail providers such as `api.kadec0.xyz--~v1~congress-trades`), so they land in `category: "uncategorized"` with no tags.

## 7. Dedupe findings

- `upstream_id` is unique: details are keyed by it (`state.completed`), last-write-wins on replay.
- `(provider_id, path)` duplicates: **0** — no two harvested records describe the same provider path, so there is nothing to collapse.
- Id derivation: `/calls/{id}` is encoded upstream as `agentline--~calls~_id_` (placeholders become `_id_`). 126 of the 127 first-pass fetch failures were exactly this; fixing the rule recovered 285 endpoints on re-enumeration. The one remaining failure is a transient 503, not a bad id.
- `collection_ids` almost always carries the provider slug as a member; that is why `tags` excludes `provider_id`.

## 8. Reproduce

```bash
cd /home/eduardoneville/projects/openoid
node tools/harvest-odp.mjs --enumerate     # 226 list walks -> data/harvest/state.json (ids)
node tools/harvest-odp.mjs                 # fetch details (resumes) -> data/catalog.json
node tools/harvest-odp.mjs --emit          # rebuild data/catalog.json only
node data/harvest/make-report.mjs          # regenerate this report
```

Progress goes to stderr every 200 details; `data/harvest/state.json` holds `ids`, `completed`, `detail_failures` and the per-source enumeration report, so a killed run restarts where it stopped. `HARVEST_MAX=50` caps a smoke run, `HARVEST_CONCURRENCY` overrides 6.

## 9. Unknowns / limits

- **892 endpoints (20.2%) were not reached.** The scan budget on every list endpoint is the hard limit; the union of four indexed enumerators is the best lever found inside the time box, not a proof of coverage.
- Category counts on the site disagree with `/public/v1/categories` for at least `lead-generation` (796 vs 867); which one is right is unresolved.
- Whether the un-fetched endpoints exist in the ODP collection at all, or are counted by `/public/v1/stats` but withheld from listings, was not established.
- `/public/v1/endpoints` and `/odp/offerings` share a cursor namespace but the cursor's payload (`[0,"<32 hex>"]`) was not decoded; if the hex is a document key, cursors might be forgeable to bypass the scan budget.
- Metered prices are per-unit, so `price_micros` is not a per-call cost; no field in the record states an expected unit count.
- No POST was sent to `/v1/*` and no auth was used, so runtime behaviour, real billing and rate-limit headers beyond 429 are unverified.
