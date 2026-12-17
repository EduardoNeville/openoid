# 22 — Faceted filtering: eight live catalogs, then our spec

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

Fetched 2026-12-14 with headless Chromium (Chrome/131 UA) at 1440×900 and 390×844, DPR 1. Values are
DOM `getBoundingClientRect()`, visible `innerText`, `href`, `aria-*` attributes, or our live API at
`127.0.0.1:8890/public/v1/endpoints`. `—` = not present; `unmeasured` = not captured.

## 1. What the eight reference catalogs actually do

| Site | Where the filters live | Facets measured | Count per value | Applied state + clear | URL carries state | At 390px |
|---|---|---|---|---|---|---|
| **Hugging Face** `huggingface.co/models` | Left sidebar, x=88.5 y=103 w=399 h=826; tabs `Main Tasks Libraries Languages Licenses Other` | Tasks, Libraries, Languages, Licenses, Other; Parameters (`< 1B` … `> 500B`), Apps, Inference Providers, Hardware | No; only overflow `+ 44`, `+ 52`, `+ 11`, `+ 15`. Result total 3,329,272 → 454,059 | Active tab `Tasks 1`; button `Reset Tasks`; pagination links keep filter | `href="/models?pipeline_tag=text-generation"`; `?pipeline_tag=text-generation&p=1&sort=trending` | Sidebar hidden. `Add filters` / `Edit filters` button, `Active filters: text-generation`, `Clear all`; `Filter by name` input + `Base only`, `Inference Available` chips |
| **OpenRouter** `openrouter.ai/models` | Top bar: 19 disclosure groups (`aria-expanded`) from `Input modalities` to `Model authors`; horizontal modality tab row | Input modalities, Discounted, Context length, Prompt pricing (`FREE`, `$0.50`, `$10+`), Series, Categories, Supported parameters, Providers, Model authors…; tabs `All / Text 469 / Image 74 / Video 33 / Speech 51 / Decisions 42 / Embeddings 48 / Rerank 14 / More` | Tabs yes (`Text 469`, `Image 74`); group options no counts | Active tab has 2px underline; no chip; clear by reselecting `All` | `https://openrouter.ai/models?output_modalities=image` | Tab row + `More`; body text order `Sign Up / Filter / Models`; floating `Filter` button 81.64×32 at x=269.36 y=748 |
| **Vercel Templates** `vercel.com/templates` | `Filters` button 99.75×36 at x=1316.25 y=136 opens right drawer `role=dialog` x=1044 y=12 w=384 h=876 | `Use Case` (25: AI…Web3), `Framework`, `CSS`, `Database`, `CMS`, `Authentication`; checkboxes `aria-label="Toggle AI filter"` | No | Selected label active; `Clear filters` (`aria-label="Clear filters"`), `Close filters` | `https://vercel.com/templates?type=ai`; drawer stays open on change | `Filters` button present (aria-expanded=false); drawer geometry unmeasured |
| **GitHub Search** `github.com/search?type=repositories` | Left sidebar `data-testid="facets-pane"` x=0 y=116 w=296 h=1123 `Filter by` | Result types (`Code`, `Repositories`, `Issues`, `Pull requests`, `AI resources`, `Discussions`, `More`); `Languages` (JavaScript…Rust); Advanced (Owner, Size, stars, forks, dates, Topic, License, Archived, Public/Private) | Types yes: `Repositories 751k (751k) results`; languages no | Query tokens in the search field; `aria-label="json language:JavaScript, type / to search"`; count 751k → 153k; Issues 13.4M → 1.7M | `https://github.com/search?q=json+language%3AJavaScript&type=repositories&l=JavaScript` | Top bar `Filter: Repositories 751k` (`aria-label="Filter by type"`) + `Filter` button; sidebar hidden |
| **Steam Search** `store.steampowered.com/search` | Left sidebar `Narrow by` | Price, Discounts & Events, Hide free to play, tag list (`Singleplayer 11,125`, `Racing 10,158`, `Indie 10,043`…), number of players, feature, controller, accessibility, VR, OS, languages | Yes on tags; result count `20,059 results match your search` | Selected row `class="tab_filter_control_row checked"`; query line `"racing" Singleplayer`; no visible clear button | `?term=racing&hwtype=0&tags=4182&supportedlang=english&ndl=1`; result `11,125 results`; counts update (`Indie 6,101`, `Racing 5,501`) | Sidebar renders inline above results (`Narrow by Price`, `Narrow by tag`, `Singleplayer 11,125`); no drawer or filter button found (0); `View desktop website` link |
| **Amazon Search** `amazon.com/s?k=usb+cable` | Left sidebar `#s-refinements` x=20.02 y=163 w=274.39 h=4063.13 | `Popular Shopping Ideas`, `Length`, `Brands`, `Connector Gender`, `Customer Review`, `Color`, `Condition`, `Deals & Discounts`, `Maximum Voltage`, `Material`, `Shape`, `Seller`, `Connector Type`, `Sustainability Features`, `Premium Brands`, `Number of Pins`… | No; `See more` per group; result `1-16 of over 100,000 results` | Selected link `aria-current="true"` + `aria-label="Remove Anker filter to expand results"`, checkbox checked; `Clear` links | `https://www.amazon.com/s?k=usb+cable&rh=p_123%3A3271`; remove link drops `rh` | `#s-refinements` still inline 241px wide at x=6 (height 3,986); results column clipped beside it; `button[aria-label=Filters]` is a nav-assist skip link (`tabindex="-1"`, off-screen at x=-9968 on desktop) |
| **Airbnb** `airbnb.com/s/London/homes` | Top search bar: `Filters` button + horizontal quick-chip row (34px high at y=90): `Allows pets`, `Washer`, `Wifi`, `Kitchen`, `Instant Book`, `Free parking`, `Self check-in`, `Heating`, `TV`, `Dryer`; modal has `Type of place`, `Price range` (histogram slider), `Rooms and beds`, `Amenities`, `Booking options`, `Standout stays`, `Property type`, `Accessibility features` | Modal sections + quick chips | No per value; result `804 homes in London`; after `Wifi` → `Over 1,000 homes in London` (bound, not exact) | `Filters` badge `1`; `Clear all` in modal; no filter chip in top row | `?…&amenities%5B%5D=4&selected_filter_order%5B%5D=amenities%3A4%3Abar&search_type=filter_change` (plus place params) | Quick chips overflow (Instant Book x=332.59 w=95.38 → right 427.97 > 390). `Show filters` 40×40 at x=311 y=21; dialog 375×832 at y=12; sticky footer `Clear all` + `Show 1,000+ places` |
| **Chrome Web Store** `chromewebstore.google.com/search/tab` | Left sidebar `Filter by` x=33 y=296 w=208 h=120 | Checkboxes `Featured extensions`, `Established publishers`; `Ratings` three `& up`; top tabs `Extensions` / `Themes` | No | Checkbox checked; URL; `Clear all` (`aria-label="Clear all filters button."`); no result total shown | `https://chromewebstore.google.com/search/tab?filterBy=establishedPublisher` | Sidebar gone; horizontal pill row `Extensions`, `Themes`, `Featured exte…` with chevron; `All ratings` button `aria-label="Rating: All ratings"` |

Counterexample: `crates.io/search?q=json` has **zero facet controls** — only `q` + `Sort by Relevance`,
`Displaying 1-10 of 62,630 total results`. `linear.app` issue/roadmap filters are behind the app/login
(`unmeasured`). 5 of 8 references show **no count per facet value**; the three that do (OpenRouter tabs,
GitHub types, Steam tags) count only a subset, and HF shows only overflow (`+ 44`) plus the total.

## 2. Our 4,501 rows: measured narrowing and the control each facet deserves

API totals via `GET /public/v1/endpoints`: `total=4501` baseline; `category=scrapers` 1,023;
`provider=tikhub` 911; `tag=social-media` 2,386; `tag=defi` 91; `q=phone` 234;
`category=crypto&tag=defi` 91; `category=ai&provider=topaz` 23. Per-request latency measured
0.074–0.192 s at `limit=30`. Current server ignores unknown params: `run=configured`, `kind=native`,
`max_price=0`, `price=free` each returned `total=4501`, so the new filters do not exist yet.

Ranked by rows left when one typical value is chosen (median value across that facet):

| Rank | Facet | Values / distribution | Narrowing measured | Control | Why |
|---:|---|---|---|---|---|
| 1 | **provider** | 152 values; median 6, p25 2, p75 13; 132/152 ≤30, 35 singletons; top `tikhub` 911 (20.2%), top 5 54.3%, top 20 79.9% | median 6 rows (0.13%); top 911 (20.2%) | **Dropdown** (typeahead combobox) | Strongest typical cut, but 152 values cannot be a sidebar list; show top 10 + search all |
| 2 | **tag** | 165 distinct; 4,367 tagged / 134 untagged; max 11 tags/row; median 7, p25 2, p75 30; 42 ≥30, 76 ≤5, 39 singletons; top `social-media` 2,386 (53.0%), `scrapers` 1,657, `lead-generation` 654, `search` 578 | median 7 (0.16%); top 2,386 (53.0%, weak) | **Dropdown** (typeahead combobox) | Free-text, multi-valued, long tail; checkbox list of 165 is unusable; top 12 suggestions + search |
| 3 | **category** | 74 values; median 17, p25 4, p75 50; 45 ≤30, 65 <100; top `scrapers` 1,023 (22.7%), top 5 50.3%, top 10 70.1%, top 20 83.8% | median 17 (0.38%); top 1,023 (22.7%) | **Sidebar facet** | 74 fits the existing 10-group rail; grouped index is already shipped (`/c/:id`), add counts |
| 4 | **runnability** | 3 states; providers map 1:1 to rows: `configured` 194 (3 providers: defillama 130, api.kadec0.xyz 57, mobyrick 7), `key` 3,097 (10 providers), `no-connector` 1,210 (139 providers; contains all 49 native) | configured leaves 194 (4.3%); no-connector 1,210 (26.9%); key 3,097 (68.8%) | **Chip** (3 single-select chips) | Task-level question ("runs here now"), only 3 choices, worth permanent visibility; `configured` is the strongest useful slice after provider/tag |
| 5 | **price** | `price_micros=0` 305 (6.8%); positive 4,196: min 20, p25 1,000, median 1,389, p75 10,000, p90 32,400, max 60,000,000; `free:true` only 40 | $0 305 (6.8%); ≤$0.001 2,106 (46.8%); ≤$0.01 3,544 (78.7%); ≤$0.10 4,365 (96.98%); >$0.10 136 (3.0%) | **Dropdown** (single-select bands) | Cumulative bands map to max_price; 5 options; 0 is not "free" (see honesty note) |
| 6 | **kind** | `http` 4,452 (98.9%), `native` 49 (1.1%); all 49 native are `no-connector` | native 49 (1.1%); http 4,452 (98.9%) | **Nothing** | One value is a 49-row shortcut, the other removes 1.1% of rows; not an axis worth URL/API surface |

Honesty note on price: `price_micros=0` (305) = 213 `price_type=free` + 52 `quote` + 40 fixed zero; only 40
have `free:true`. Label the zero band `$0 listed` (305), never "free"; the 52 quote rows are unpriced.

## 3. Server contract: what the API must return for counts to be honest

New query params on `GET /public/v1/endpoints` (and same args into `core.discover()` so
`POST /v1/discover` and MCP stay in sync):

| Param | Values | Predicate | Counts measured |
|---|---|---|---:|
| `run` | `configured`, `key`, `no-connector` | provider map: `configured` = `provider.configured`; `key` = `credential_required && !configured`; `no-connector` = `!connector` | 194 / 3,097 / 1,210 |
| `max_price` | integer micros, 0…60,000,000 | `price_micros <= max_price`; UI writes `0`, `1000`, `10000`, `100000` | 305 / 2,106 / 3,544 / 4,365 |
| `facets` | `1` | adds the `facets` block below; absent/0 omits it | 400 values, 5,726 B raw |

`kind` is **not** added: the UI ships no kind control and the data gives it 1.1% / 98.9%. Invalid `run`
or non-integer/negative `max_price` must return `400 bad_filter` rather than today's silent ignore.

Response addition (real values for `category=scrapers&facets=1`):

```json
{
  "query": "", "total": 1023, "count": 30, "offset": 0, "limit": 30,
  "items": [ ... 30 rows ... ],
  "facets": {
    "values": {
      "category": [{"value":"scrapers","count":1023},{"value":"douyin","count":364},{"value":"company-enrichment","count":313}],
      "provider": [{"value":"tikhub","count":378},{"value":"everyinfra","count":349},{"value":"anyapi","count":99}],
      "tag":      [{"value":"social-media","count":903},{"value":"tiktok","count":256},{"value":"youtube","count":117}],
      "run":      [{"value":"key","count":997},{"value":"no-connector","count":26},{"value":"configured","count":0}],
      "price":    [{"value":"0","count":4},{"value":"1000","count":615},{"value":"10000","count":952},{"value":"100000","count":1022}]
    }
  }
}
```

Rules that make those numbers honest:

1. **One snapshot, one response.** `facets` is computed in the same `discover()` pass as `total` and
   `items`; no second HTTP call from the client, no mixing with global cached counts. If cached
   server-side, key on the full filter tuple (`q, category, provider, tag, run, max_price, kind`) and
   bust on catalog change.
2. **Disjunctive counts.** For facet F, `count(v)` = rows matching `q` + every active filter **except
   F's own**, plus `F=v`. On `category=scrapers`, other facets are counted inside scrapers (numbers
   above), while the category list keeps baseline counts (`scrapers 1023`, `douyin 364`) so switching is
   possible. `total` is always all filters applied.
3. **Explicit zeros and no guessing.** Return every value with `count: 0` when true (e.g. `configured`
   under scrapers); the UI may disable it, not hide it. Never derive a count from the 30 visible rows or
   from the unfiltered 4,501 total.
4. **Cost is a non-issue at this size.** A full 6-facet pass over 4,501 rows measured 5.48 ms in Node;
   6 disjunctive passes (27,006 row-tests) measured 3.95 ms; the whole 400-value facets object is
   5,726 B (~1.4 KB gzip). Current request latency is 0.074–0.192 s, so counts are cheap compared with
   the existing scan + serialization.
5. **Honest fallback if a count becomes expensive** (tag moved to SQL, catalog growth): return `null`
   for that facet's counts (or omit the key) and render **values without numbers** — 5 of 8 references do
   exactly that. A bound is acceptable only if the server says so (`Over 1,000 homes`, `Show 1,000+
   places` on Airbnb); an exact-looking number computed from a partial scan is not. `total` must still
   be exact or a labelled bound.

## 4. URL contract

Canonical app state: category is a path; every other facet is a query param. This keeps the existing
`/c/:id` and `/p/:id` destinations (doc 17) and avoids two URLs for one state.

| Facet | App URL | API param | Canonical value |
|---|---|---|---|
| search | `q` | `q` | trimmed text; preserved on every facet change |
| category | path `/c/<category>` | `category` | 74 subject ids; `/?category=<id>` is accepted then `replaceState`d to `/c/<id>` |
| provider | path `/p/<provider>` when no category; `?provider=<id>` on `/c/<id>` | `provider` | 152 provider ids |
| tag | `?tag=<id>` | `tag` | one tag id, exact case as stored (165 values) |
| run | `?run=configured\|key\|no-connector` | `run` | 3-value enum |
| price | `?max_price=<int>` | `max_price` | `0`, `1000`, `10000`, `100000` (any non-negative int accepted) |
| kind | not emitted | not added | — |
| page | `?page=<n>` | `offset=(n-1)*30` | omitted when `page=1` |

- **Canonical order:** `?q=…&provider=…&tag=…&run=…&max_price=…&page=…`; `provider` appears in the query
  only on `/c/:id` (on `/` and `/p/:id` the path owns it), and `category` is always the path in app
  URLs. Empty/default params omitted; encoded with `URLSearchParams`; no trailing `&`.
- **Examples:** `/c/scrapers?run=key&tag=tiktok&max_price=1000`; `/p/defillama?run=configured`;
  `/?q=phone&run=no-connector&page=2`.
- **When a facet changes:** keep `q` and every other active facet; delete `page` (reset to 1);
  `pushState` so Back undoes one change (existing `popstate` re-renders). Selecting the already-active
  value clears that facet (radio toggle). `Clear all` drops all facets **and** `q` → `/`. Submitting
  search keeps facets and resets `page`.
- Unknown `tag`/`provider`/`category` stays in the URL and yields `total: 0` (server currently returns 0
  for an unmatched category); invalid `run`/`max_price` is dropped in the app with `replaceState` and
  returns `400 bad_filter` from the API.

## 5. The 390px form: one bottom sheet

**Pick: bottom sheet** (full-width, full-height minus 12px, sticky footer). Not inline chips, not a side drawer.

- Airbnb at 390 is the same object: `Show filters` 40×40 at (311,21) opens `role=dialog` at x=0 y=12
  w=375 h=832 with sticky `Clear all` + `Show 1,000+ places`; the inline chip row needs 428px and
  overflows the 390 viewport. OpenRouter anchors a `Filter` button at the bottom (81.64×32 at y=748);
  GitHub keeps a top `Filter` button; HF shows `Edit filters` + `Active filters: …` + `Clear all`.
- Inline chips were measured in CWS (horizontal pill row, 3 pills visible), Steam (long `Narrow by`
  block pushes results down) and Amazon (241px column beside clipped results) — they do not scale to
  74 + 152 + 165 values.
- Build: native `<dialog>`, `position: fixed; inset: auto 0 0 0; height: calc(100dvh - 12px)`; 1px
  `--line-strong` top border, 8px top radii only, no shadow; sticky header `Filters` + close (44px
  target); scroll body in ship order; footer `Clear all` (ghost) + primary `Show N endpoints` (last
  server total; disabled while loading, no draft state — filters apply on change as on desktop).
- Entry: a `Filters (n)` button in the results head (`n` = active facet count, mono), plus the applied
  chips row above results. The existing `.rail-chips` at <900px stays a category shortcut (doc 17), not
  the filter picker; there is no second drawer.

## 6. Empty results

| Reference | Empty copy measured | What stays on screen |
|---|---|---|
| HF (`?search=zzzznotarealmodel999`) | `Models 0`, `No results found. Try Full-text search instead.` | Sidebar/facets and sort stay |
| GitHub (`?q=zzzznotarepo999xyz`) | `0 results (47 ms)`, `Your search did not match any repositories`; tips `Search across an organization`, `Saved searches`, `You could try an advanced search.` | Sidebar stays with `0 (0) results` per type |
| Steam (`?term=zzzznotagame999xyz`) | `0 results match your search.` | `Narrow by` facets stay, tag counts omitted |
| crates.io (`?q=zzzznotacrate999xyz`) | `0 crates found. Get started and create your own.` | Search + sort stay |
| Our current `app.js` | `No entry` / `Nothing matches “q”.` / `Try a shorter query, or clear the filters and browse the full index.` / `Back to the full index` | Search; category rail |

**Spec:** keep the results head at `0 results`, keep the applied chips and the facet rail/sheet visible
so any filter can be undone; show title `No endpoints match these filters.` (or `Nothing for “q”` when
only `q` is set), one line `Remove a filter, or clear all filters to see the 4,501 endpoints.`, and a
primary `Clear all filters` when a facet is active (keep `Back to the full index` for q-only). With
disjunctive counts the sidebar still shows where the rows are: `run=configured` + `category=scrapers`
is 0, and the category counts still read `crypto 130`, `uncategorized 57`, `finance 7`.

## RECOMMENDATION

Ship in this order (narrowing rank differs: provider narrows most per pick, category is already built):

1. **Category — sidebar facet.** Keep the 10-group `.rail` (74 subjects, counts already cached from
   `/public/v1/categories`); make each subject a single-select link to `/c/<id>`, active `.on`, one
   applied chip `category: scrapers ×`. Counts: `scrapers 1,023`, `douyin 364`, `company-enrichment 313`,
   `crypto 285`, `ecommerce 279` …; 65 subjects <100 rows. Do not add a separate category dropdown.
2. **Runnability — chip row, 3 single-select chips.** Place in the filter bar under search:
   `Configured here 194`, `Needs provider key 3,097`, `No connector 1,210`; clicking an active chip
   clears it. URL `run=configured|key|no-connector`; counts from the disjunctive `facets.run`.
3. **Provider — typeahead dropdown.** A `<details>`/combobox showing top 10 providers by count +
   input filtering all 152; label `Provider — Any`; row `TikHub 911`, `EveryInfra 797`, `AnyAPI 334`…
   URL `/p/<id>` on `/`, or `?provider=<id>` on `/c/<id>`. Counts are cross-filtered (in scrapers:
   `tikhub 378`, `everyinfra 349`, `anyapi 99`).
4. **Price — dropdown with 4 cumulative bands.** `Any / $0 listed 305 / ≤$0.001 2,106 / ≤$0.01 3,544 /
   ≤$0.10 4,365`; URL `max_price=0|1000|10000|100000`; single-select, clicking active clears. Never
   call the zero band "free" (305 = 213 free + 52 quote + 40 fixed zero; `free:true` is 40).
5. **Tag — typeahead dropdown.** Top 12 tags by count + input over all 165: `social-media 2,386`,
   `scrapers 1,657`, `lead-generation 654`, `search 578`, `web 435`, `travel 345`, `finance 292`,
   `tiktok 265`, `news 251`, `strale 188`, `seo 142`, `youtube 128`; URL `tag=<id>`; note 134 rows carry
   no tags. Do not render 165 checkboxes.
6. **Kind — nothing.** `http` 4,452 vs `native` 49 (all 49 are `no-connector`); no control, no URL
   param, no API param.

Applied state is one chip row above results, desktop and mobile: `scrapers × · configured × ·
≤$0.001 × · tag: tiktok × · provider: tikhub × · Clear all`, with the chip row scrollable at 390.
Desktop filter bar (under the search field): run chips + `Provider` + `Price` + `Tag` dropdowns, plus a
`Filters (n)` button that opens the same bottom sheet at <900px; any facet active switches the landing
hero to the compact catalog head (today only `q` does that).

**New server-side query parameters to add** (we currently support only `q, category, provider, tag,
limit, offset`): `run=configured|key|no-connector`; `max_price=<integer micros, 0=price_micros 0,
cumulative <=>`; `facets=1` (adds the disjunctive `facets.values` block shown in §3). Add the same three
to `core.discover()`/`POST /v1/discover`; validate enum/int with `400 bad_filter`; do **not** add
`kind`. Everything else (category, provider, tag, page→offset) maps onto existing parameters; the UI's
`/c/:id` and `/p/:id` paths feed `category=` and `provider=`.
