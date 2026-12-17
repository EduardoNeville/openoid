# 05 — Atlas: a cadastral map of the tool market

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

**Thesis.** Openoid is drawn as a survey, not a catalog: 4,463 equal-area parcels, grouped into 67 district landmasses and 118 provider cities, with area = endpoint count, ink = runnable on this instance, and price as contour lines — zoom from world to a single street address.
The register can list a tool; the atlas can show, in one glance, that the tool you already run and the tool you need share a credential, a district, and a price band — and draw that as a line you can walk.

The map refuses fake geography: no north, no distances, no invented terrain. Position is either a count (area), a fact (provider/category), or a measured value (price, required fields). Every label answers "why here?" with the record that put it there.

## References

- **Map of GitHub (anvaka, 690k repos)** — Jaccard similarity over co-stargazers → Leiden clusters → offline force layout → pre-tiled MapLibre; the search box is a plain name index. Steal: layout computed once, versioned, and shipped as data; level-of-detail does the scaling. Reject its WebGL requirement (headless Chrome answered "WebGL is not enabled") — this map is Canvas 2D.
- **Every Noise at Once** — ~6k genres in one 2-D scatter where every label is itself a door, not a dot; the page admits the positions are an approximation. Steal: labels are the hit targets and the method is stated. Anti-lesson: its canvas is far wider than a screen and turns into label soup — hard-cap labels and declutter by rank.
- **Mapbox Studio** — one dataset, many style layers; data-driven expressions (`match`, `interpolate`, zoom filters) decide what a mark looks like at each zoom; "inspect" reveals the feature's JSON. Steal: lenses are style expressions over the same parcels, and every visual is traceable to a database row.
- **Beck's London Underground map** — topology over geography: 45°/90°, equal station spacing, interchange rings, distance deliberately falsified for legibility. Steal for Lines: a route is schematic, equally spaced, with the provider/credential shown as the interchange — and the map says it is a diagram.
- **Strava Global Heatmap** — aggregate at low zoom, individual segments at high zoom, segments below a minimum activity count simply not drawn. Steal: aggressive zoom-dependent aggregation, and a privacy rule — Openoid traces are yours alone, never pooled.

## Primary screen — 1440×900, z0 "The Survey"

Map 1064×756 (0–1064 × 92–848); field notes 376 wide (1064–1440); status bar y=848–900.

```
y=0    ┌────────────────────────────────────────────────────────────────────────────────────────┐
       │ ◎ OPENOID ATLAS     ⌘K  find a tool, a place, or a price…      Lens ▾   Lines   ?      │
y=56   ├────────────────────────────────────────────────────────────────────────────────────────┤
       │ WALKABLE 205    FREE 267    ALL 4,463       ▓▓░░░░░░░░░░  4.6% of parcels run here     │
y=92   ├───────────────────────────────────────────────────────┬────────────────────────────────┤
       │                                                       │ FIELD NOTES                  × │
       │                 T H E   S U R V E Y                   │ Runnable today     205 / 4,463 │
       │                                                       │ 3 of 118 providers keyed       │
       │      ┌────────────────────┐        ┌───────────┐      │ ▓▓░░░░░░░░░░░░░░░░  4.6%       │
       │      │      SCRAPERS      │        │  DOUYIN   │      │                                │
       │      │       1,023        │        │    364    │      │ STREETS         5 of 205       │
       │      │  TikHub 911        │        │           │      │ Page metadata    $0.0010  ●    │  216 ← first real tool
       │      └────────────────────┘        └───────────┘      │ Readable page    $0.0020  ●    │
       │                                                       │ Tech fingerprint $0.0050  ●    │
       │   ┌──────────────────────┐      ┌──────────────┐      │ DNS records      $0.0005  ●    │
       │   │ COMPANY ENRICHMENT   │      │ CRYPTO & DEFI│      │ SEC owner search $0.0010  ●    │
       │   │        312           │      │     280      │      │                                │
       │   └──────────────────────┘      └──────────────┘      │ [ open the survey → ]          │
       │                                                       │                                │
       │   ▪ 205 inked parcels = runnable now                  │ WHY THIS LIST                  │
       │   ░ 4,258 ghost parcels = no connector                │ provider.configured = true     │
       │   ─ $0.001 contour, fixed prices only                 │ or kind = native               │
       │   ● 3 keyed providers + 11 native                     │ counted live, not typed        │
y=848  ├───────────────────────────────────────────────────────┴────────────────────────────────┤
       │ 1 cell = 1 endpoint · ~13 px here · atlas v2026-12-12 · 67 districts                   │
       │ 4,463 parcels · projection: category → provider → stored price                         │
       │ no north, no distance — area and adjacency are the only geography                      │
y=900  └────────────────────────────────────────────────────────────────────────────────────────┘
```

**First real tool: y=216** (Page metadata, $0.0010). The current register's first priced row is below the fold; here five real names, real prices and runnable dots sit above it, next to the 1064px map. The first clickable district is Scrapers (1,023 parcels, 23% of the catalogue), the large shape left of centre.

Legend: **landmass = category, city = provider, street = a stored-price band, parcel = endpoint, ink = runnable here, ghost = no connector.** No metric of popularity is encoded anywhere.

Colour: sea #d6dde1, land #fbfaf6, ink #111417, parcel outline #c9ccce, runnable #00a36c, route vermilion #e04b2a, contour #111 at 18%. Labels 12px system sans; prices and ids in 11px mono; 1.5px coastlines where a category boundary changes; no shadows, no rounded cards.

## Interaction

**Pointer.** Drag pans; wheel zooms at the cursor; pinch on touch. Hover (120ms delay) shows a tooltip: name, price, provider, and the adjacency reason ("same provider as 911 others" / "2 shared tags"). Click a district → drill to its cities; click a city → its streets; click a parcel → `/e/:id` survey sheet (the existing route, now with "locate on atlas"). A 24px hit-slop keeps 13px parcels tappable; ambiguous taps open the three nearest streets in the pane, never a random one.

**Keyboard.** Tab order: skip → search → lens tabs → canvas → field notes → status. Canvas is focusable (`role="application"`, described instructions, `aria-live` announcements): arrows pan 1/8 viewport, `+`/`-` zoom, `0` world, `[`/`]` previous/next feature at the current level, `Enter` open, `L` start a line, `G` toggle grid mode, `/` search, `?` shortcuts, `Esc` deselect. Search is `⌘K`/`Ctrl-K`: server `/public/v1/endpoints?q=` (30 results, 66ms), arrows + Enter flies to the parcel. Grammar: `#scrapers`, `@tikhub`, `$<0.002`, `url`, or a raw phrase; it maps onto the existing API filters, never a second index.

**Visit 2.** Camera, lens and zoom restore from localStorage; the pane opens on your last three streets plus "continue the line you left at stop 2". No "new" badges, no counters that imply urgency.

**Visit 10.** Lines (saved itineraries) and a private trace of your `/v1/runs` are the front page; search remains global. Your 12 habitual streets are inked; the other 4,451 parcels are ghost, one zoom out.

**Visit 100.** The atlas is your district: "hide ghost holdings" persists, the map fits your working set, and the full survey is a deliberate zoom-out, not the default. Layout is append-only within a version, so returning eyes keep their landmarks.

**Lines — what a route is.** A line is an ordered list of stops, each stop one endpoint plus the input you gave it; a handoff names a field (`stop 0 output.url → stop 1 input.url`) and is *user-asserted*, because the catalogue has no output schemas. Edges suggested by data are reasons, not claims: "same provider" (one credential, one bill), "same required field" (`url` in both), "same price band". Drawing a line between two unrelated tools is allowed and labelled "no data relation — a saved sequence". Execution runs one stop at a time via `POST /v1/run`; each hop waits for a click, shows the charge, and never auto-bills. A line shares as `#line=` (stops and handoffs only — **inputs never enter the URL**, they can contain keys and PII); it lives in localStorage, with no account sync.

**Routes that survive.** `/` = world; `/c/:id` = fly to district; `/p/:id` = city (a provider spanning districts opens as an archipelago with its outposts counted); `/e/:id` = survey sheet; `/runs` = trace log + lines; `/mcp` = the docks (unchanged, 6 servers); `/dashboard`, `/docs` unchanged.

## Scale

- **Geometry is built offline.** `tools/build-atlas.mjs` (Node built-ins, no deps) reads the ingested catalogue and emits `public/atlas.v1.json`: 67 district polygons (~8 points each), ~300 ward polygons (category × provider), 4,463 parcel centroids as Int16 ward-local pairs, id→index, fixed price, required-field count, runnable bit. ~180KB raw, ~45KB gzip, cached immutably. Runtime never runs a force layout.
- **Area is exact.** One parcel = one endpoint = one equal-area cell; a district's area is its endpoint count, by construction. The scale bar is "1 cell = 1 endpoint"; at z0 one cell is ~13px, so the encoding is literally visible. The brief says 4,456; live `/stats` says 4,463/118/67 (12 Dec). Both are read at load, never typed into the layout.
- **Four levels.** z0: 67 district paths + 4,463 parcel marks (205 inked, 4,258 ghost); z1: ≤300 ward paths; z2: ≤400 parcel marks in viewport; z3: one sheet. The parcel field is one cached layer; on top of it no level draws more than 400 interactive marks or 60 labels.
- **Labels.** Only 33 districts have ≥25 endpoints; those get labels, the 34-district tail is named on hover and in the index. Greedy 96×64 occupancy grid, 12px minimum, rank by area then selection. Above 60 labels, the surplus is a count, not a smear.
- **Hit testing.** Ward bbox grid → candidate polygons; parcels by nearest centroid in a uniform grid. No per-mousemove point-in-polygon over 4,463 shapes.
- **Lists.** Field notes page 30 at a time from `/public/v1/endpoints?category=&provider=&limit=30&offset=`; next replaces the page, never appends, so the DOM holds ≤30 rows however large the district. Search is server-side.
- **Units.** 67+300 paths and 4,463 outlined cells per level; the base is cached to an OffscreenCanvas after each settle, so pan/zoom is one `drawImage` and a label pass — no React, no WebGL, no tile server, no force layout at runtime, no UMAP inventing distances. Total added JS target: ~900 lines / <40KB, replacing `public/app.js` (986 lines).
- **Price contours.** Isobaths at $0.0001 / $0.001 / $0.01 / $0.1, log-spaced, drawn only where `price_type` is `fixed` or `free`; ~1,070 metered/starting-at/quote parcels are excluded and the legend says so. A contour never implies a metered price is final.
- **Deep zoom on monopolies.** TikHub has 911 parcels in one ward; z2 splits it into price-band streets, shows 400, and "more streets" moves the camera to the next band instead of paginating invisible dots.

## Motion

`atlas.fly` 480ms `cubic-bezier(.22,1,.36,1)`, with a mid-zoom dip for district jumps over 2× (a map convention: you see where you came from). `atlas.step` 160ms ease-out for arrow-key pan. `parcel.ring` 900ms once on locate (search, "locate on atlas"), never loops. `label.settle` 140ms opacity + 3px rise, 12ms stagger, max 8 labels. `line.draw` 560ms stroke-dashoffset for a newly opened line, once. `sheet.rise` 220ms for `/e/:id`. Reduced motion (`prefers-reduced-motion`): all durations 0, no mid-zoom dip, no stagger, no ring — locate becomes a static 2px outline; the live region announces the new view so nothing is lost. Reduced transparency: solid status/lens bars, no backdrop blur.

## Failure modes

- **The projection can lie.** Shared tags and providers are weak similarity; "near" may mean nothing to the user. Mitigation: the status bar names the projection; hover states the actual shared fact; `G` swaps to an unpositioned grid grouped by category — the honest no-map fallback, one key away.
- **95% ghost.** Only 205 of 4,463 parcels are walkable on this instance; a truthful map is mostly grey and can read as "broken product". Mitigation: Walkable is the default lens, the count is explicit, each ghost says "no connector" or names the credential variable that would light it, and the ghost layer can be hidden but never silently deleted.
- **Label soup.** 4,463 names cannot all be drawn; Every Noise proves the failure. Cap 60, 12px floor, no rotation, and the pane carries the names that labels drop.
- **Cadastral switch at z2.** Parcels stop being equal-area cells and become measured positions (x = log stored price, y = required fields). Positions change meaning on zoom-in. Mitigation: hard cut, axes drawn 120ms before marks, caption "survey grid — x: stored price, y: required fields"; no fake morph between the two geometries.
- **Routes are not roads.** No output schema exists, so a handoff is a guess until the user runs it. Never auto-wire, never auto-bill, and label an unverified hop "unchecked". A line with a retired endpoint shows a broken stop, not a silent skip.
- **Density monopolies.** Scrapers is 23% of the map and TikHub is 20% of the catalogue; at z0 the largest district swallows the eye. Mitigation: equal-area cells show the disproportion truthfully, the walkable lens rebalances attention, and the district list in the index is the accessible escape.
- **Stale runnability.** `configured` is read from a 120s cache and depends on env vars; the map could tell a user a tool is dead when a key was just added. Mitigation: stamp "as of page load", re-fetch providers on window focus, and never cache the walkable bit in `atlas.json`.
- **390px.** The survey does not fit. At ≤560px: 56px bar + 390×164 mini-map fitted to the 205 walkable parcels + a draggable sheet with the same field notes at 44px rows; no pinch (zoom buttons only, so the page never traps scroll); first tool at y≈300; `/e/:id` is a full-height sheet. This is a viewport + index, not the map — say so in the help sheet.
- **Screen readers.** The canvas is not navigable; it stays focusable for keyboard pan/zoom with `aria-describedby` pointing to the text index, and a parallel `<nav>` lists 67 districts → 118 cities → paged streets. Every map target has a real URL. A screen-reader user reaches any endpoint in three links plus paging; they do not get the spatial "aha". Stated, not hidden.
- **Catalogue drift.** A re-harvest adds parcels; if positions reshuffled, returning users lose their map. Within a version, append at the street frontier, keep district packing order fixed, bump `atlas.vN`, and keep `id→index` fallback for retired ids.

## Verdict

**Yes — for a runnable tool, in under 10 seconds.** Cold load: 4,463 parcels, the Walkable lens, and five real names with prices at y=216; one click opens `/e/:id`, one press runs it. A stranger never sees a blank catalogue or a wall of 67 chips.

**No — for reading the map cold.** If the task is "find the right tool for a capability I can describe", the search field does the work and the map is orientation, not retrieval. The atlas wins the *second* tool: the one next door, on the same key, one street over — the thing a printed register structurally cannot show.

*Risk the owner must accept: the map is only as honest as the catalogue's metadata. With no output schemas, every handoff is an assertion, and ~1,070 metered/quote prices are stored as a single number; the UI says so on every hop, but a user who ignores the captions will believe a geography that is only a bookkeeping diagram.*
