# 06 — Constellation 3D: the planisphere

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

**Lens.** 4,456 endpoints, 117 providers, 67 categories. Raw WebGL2, no Three.js.

## Thesis
Category is angle, provider is radius, log price is altitude: a planisphere of 4,456 stars that you tilt,
focus and query, never fly. Click a wedge, then a ring or the cell where they cross, to compile a
`category × provider` query and shows concentration and price shape before a search — on the current
snapshot, what `data`'s 30 providers and `scrapers`' 1,023 endpoints (378 from one provider) make visible,
and what 149 pages of ruled rows cannot.

## References
- **GitHub Skyline** (skyline.github.com) — a year of contributions as a 3D city with a fixed axonometric
  camera and no free flight. Steal: one deterministic geometry, bounded camera, artifact-like clarity;
  reject: read-only spectacle with no labels or search.
- **vasturiano/3d-force-graph** — hover dims non-neighbours, click flies to a node, labels cull with
  distance. Steal: focus+context and click-to-focus; reject: a live force layout, because positions must be
  identical on every visit or spatial memory never forms.
- **Cosmograph / cosmos.gl** — GPU point graphs at million-node scale using semantic zoom and hard label
  budgets. Steal: draw everything, label almost nothing (budget 24), reveal detail only past a zoom
  threshold; reject its free-flight default.
- **Every Noise at Once** — 2D genre map with names printed in the map, a global text search that
  highlights in place, and a plain list as escape hatch. Steal: labels at rest and search-in-place; the map
  is an index, not a toy.
- **Google Earth Web** — no roll, clamped tilt, one continuous "fly to", and a 2D fallback at world zoom.
  Steal: camera grammar and a single flight motion; reject photoreal detail that costs GPU without adding
  information.

## Primary screen — 1440 × 900
First real tool: **top edge y=208**, name baseline y=228. The sky is 1,092px wide and never owns the left rail.
Routes `/e/:id`, `/p/:id`, `/c/:id`, `/mcp`, `/runs`, `/dashboard`, `/docs` survive; `/` and `/c/:id`
render the sky, `/e/:id` remains the run page.

```
y=0    ┌──────────────────────────────────────────────────────────────────────────────────────────────┐
       │ ◉ OPENOID  PLANISPHERE   Marketplace Runs MCP Docs Dashboard   demo $4.13  [ list view ]     │
y=52   ├───────────────────────────┬──────────────────────────────────────────────────────────────────┤
       │ SEARCH THE SKY        /   │ θ category    r provider    z log price        16 labels at rest  │
y=72   │ ┌───────────────────────┐ │                                                                  │
       │ │ invoice               │ │                 ✦        Scrapers 27.8°                          │
y=120  │ └───────────────────────┘ │          ✦    ✦✦✦           ✦    ✦                               │
y=132  │ [Category: all      ▾]    │       ✦   ✦✦✦   ✦✦      Data 14.4°    ✦    ✦                      │
y=160  │ [Provider: all      ▾]    │     ✦   ✦✦    ✦   ✦✦✦      ✦   Finance 8.2°                       │
y=188  │ 1–12 of 4,456    p.1/372  │   ✦  ✦✦   ✦✦✦  ✦    ✦✦      ✦      ✦        ✦                     │
y=208  │ ▸ Webgraph / page_meta    │          ═════ orbit 34 · tikhub ═══════════════════              │
       │   ScrapingBee · $0.0010   │                                                                  │
y=258  │ ▸ …                       │    price  z  $0 ─ $0.001 ─ $0.01 ─ $0.10 ─ $1+                   │
       │                           │                                                                  │
       │   12 rows, no scroll      │       ✦        ✦✦✦      ✦    ✦       ✦        ✦                  │
       │   server-paged            │                                                                  │
y=820  │ [← prev]  1/372  [next →] │    mapped 1,240 / 4,456      ⌖ overview      [ map all ]         │
y=900  └───────────────────────────┴──────────────────────────────────────────────────────────────────┘
```

- **Rail:** 12 real rows at 50px, server `limit/offset`, never a fallback. Search, category and provider
  are the only server filters the API has. Selection opens a 360px right inspector (name, provider,
  category, price type, **Open →** `/e/:id`); the sky never hosts a schema or run form.
- **Sectors:** angle ∝ √count with a 2.2° floor (top sector ~28°, long tail floored at 2.2°).
  **Orbits:** radius area-weighted by provider count, so `tikhub`'s 911 endpoints get circumference to
  breathe; a 1-endpoint provider still gets a full ring.
- **Stars:** filled = fixed, open = free, vertical tick = metered, hollow+dot = starting_at/quote;
  brightness = log price inside its band. No bloom, no glow, no neon: matte graphite, white points,
  hairline rings, one amber accent. It should read as an instrument, not dark-SaaS wallpaper.

## Interaction
**Pointer.** Drag tilts yaw ±35° and pitch 18–58° with 120ms inertia; wheel dollies 0.6–3× with stops at
overview, sector, star; no roll, no pan, no first-person. Click a sector to filter category and fly in.
At sector zoom, click a ring to filter provider or a cell to compose both; at overview rings are visual
only (117 rings would sit ~4px apart and be unpickable). Hovering a cell issues one debounced
`?category=&provider=&limit=1` and shows the exact cell total (all prices). Star picking starts only at
sector zoom; click selects, double-click/Open goes to `/e/:id`; empty click clears; Esc retreats one
station. URL is `/c/:id?provider=…`; back restores.

**Keyboard.** `/` search; ↑↓ rail; Enter open; `[` `]` next/previous sector; `,` `.` next/previous provider
orbit; `0/1/2` stations; `p` pins the focused sector; Esc clear. Every facet change updates URL and the
server-paged rail. Tab reaches a "sky map" proxy: arrow keys walk to the nearest star within 45° of
travel, announced through `aria-live`
("star 14 of 213: Webgraph page_meta, $0.0010, ScrapingBee"); Enter selects. That is a `role=application`
commitment and browse mode must press Enter once; the rail remains the complete path.

**2nd visit.** Restore last sector, filters and camera; "continue in Scrapers" chip; one-time 12px hint,
"click a ring to filter by provider". **10th.** Pinned sectors and provider orbits sit above the search;
most sessions are search-first and the sky is orientation, not navigation. **100th.** The honest answer:
most users will have chosen list view, where the sky is a 72px plan strip above the list; pinned sectors
stay in the strip, and the choice is remembered. A local stats snapshot may add "+N endpoints since your
last visit" — real data, no urgency.

## Scale — 4,456 endpoints
- **First paint:** `/stats`, `/categories`, `/providers` (cached 120s) plus 12 rows. No mass fetch. Sectors
  and rings draw from counts; stars appear as rows are mapped. The rail must render even if the sky fetch dies.
- **Search:** server `q=`, debounced 250ms; results live in the rail. The sky dims to mapped matches and
  says "mapped 200 of N" rather than implying absence. No client-side full-catalog filtering.
- **Projection:** `θ = sectorStart + FNV1a(id)/2³² × sectorWidth`; `r = √(R₀² + (R₁²−R₀²)·cumulative
  provider share)`; `z` = six log-price bands; ±0.4%R hash jitter. No force simulation, no worker: 4,456
  positions in <5ms, stable across reloads. Catalog changes remap once, announced.
- **Clustering:** semantic only — sector × ring × price band; no k-means. A 378-star cell
  (`scrapers × tikhub`) is a deterministic spiral inside the cell, every star still addressable at focus.
  At overview, sectors aggregate and points are 1.5px; no picking.
- **Rendering:** one `gl.POINTS` draw call, ~53KB positions + 18KB colours, normal alpha, no
  postprocessing. Picking is screen-space nearest within 10px, O(4,456) per pointer settle. Max 24 HTML
  labels; they update only when the camera settles. Render on demand: 0 draw calls when idle, pause on
  `document.hidden`, DPR cap 2.
- **Mapping:** focus fetches the category in 200-row pages (scrapers = 6 requests, ~540KB raw / ~110KB
  gzip). "Map all" = 23 pages, ~2.3MB raw / ~400KB gzip, 3 concurrent, cancellable, progress in the
  footer. Never auto-map on mobile, metered or Save-Data.
- **Virtualization:** 12 rail rows, 24 labels, one buffer. Server-side paging, no infinite scroll. Price
  is visual only: `/public/v1/endpoints` has no price range and we will not fake a filter or silently
  filter the page.
- **Library:** raw WebGL2 in `public/sky.js` (~450 lines), no build, zero deps. Three.js r160 is ~650KB
  min / ~170KB gz and buys nothing for one points draw call; revisit only if meshes or postprocessing appear.

## Motion
`tilt` 1:1 with 120ms inertia · `fly-sector` 460–620ms, cubic-bezier(.2,.8,.2,1), camera arcs, FOV fixed
at 42°, cancellable · `cell-lock` 160ms dim to 0.18 · `ring-trace` 300ms · `star-lock` 120ms, 2px ring
+ leader · `beacon` one 600ms 1.6× pulse, never loops · `label-in` 80ms, max 8 stagger. No idle drift by
default (optional 1.5°/s, off). Reduced motion: all flights become 0ms cuts, no inertia, no pulse, labels
instant, drift unavailable; direct 1:1 drag survives. Honour `prefers-reduced-motion` and a visible toggle.

## Failure modes
- **Gimmick at star scale.** Once you know the endpoint, 3D is slower than the list. The sky never hosts
  schema or run; if sky interactions stay under 10% of sessions after two weeks and time-to-open does not
  improve, demote it to `/map` and keep `/` list-first.
- **Overplotting.** 378 stars in one cell; no star picking at overview, cell hover gives the count, focus
  spirals the cell, additive blending is banned so overlaps never fake brightness.
- **Price lie.** Log height compresses $0.0002–$0.001 and `metered`/`starting_at`/`quote` are not per-call
  prices. Shape carries price type, labels say "per unit" or "from", and there is no "cheap" colour.
- **Accessibility.** Canvas is `aria-hidden`; the rail is complete; after a full category load, a text
  summary ("Scrapers: 1,023 endpoints, 9 providers, 378 from tikhub") carries the insight. Spatial
  relations are not conveyed to screen readers — state it, do not paper over it. Directional walk is an
  enhancement with the `role=application` caveat.
- **GPU.** Context lost → rebuild once → Canvas2D top-down plan with the same grammar; URL and selection
  survive; never a blank page.
- **390px.** 3D is not shipped. A 148px Canvas2D plan strip sits under the header, fixed top-down; tapping
  opens a full-screen 2D plan with pinch zoom. Full-width list starts at y=136, no orbit gestures,
  inspector becomes `/e/:id`. No per-endpoint sky fetch.
- **Load.** 2.3MB full map; aggregates first and the rail independent. Slow `/providers` (153KB) delays
  rings, not sectors.

## Verdict
**Yes, about 6 seconds:** search is at y=88 and 12 real endpoints begin at y=208, so a stranger can ignore
the sky and still succeed; a second-session user can click Scrapers, then the tikhub ring, and get 378
tools in two clicks. If the sky were the only door, the answer would be no. The strongest argument against
this direction: a 2D planisphere with the same polar grammar delivers the facet query and market shape with no
GPU, no occlusion and no WebGL failure mode; 3D buys the vertical price separation and a memorable object,
not new data. If the price axis cannot justify itself, ship the 2D version.
