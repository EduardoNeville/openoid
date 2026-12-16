# 01 — The Atlas: the catalog as a zoomable place

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

**Thesis.** Openoid becomes a map, not a list: 4,456 tools sit in 67 districts on one
continuous canvas where district area equals catalog share, adjacency equals lexical
similarity, and zoom swaps representation — dot → card → dossier — instead of replacing
the page. The register cannot do the one thing this can: let you *remember where a tool
lives*, and see the shape of the market (scrapers are a continent, crypto an island)
before you type anything; the 2nd visit resumes at your last camera, not page 1.

**References — mechanic, not mood**
- **Google Maps** — LOD ladder plus a hard label budget: at each zoom only the top-ranked
  N labels survive collision rejection, and everything else is geometry. Steal the
  *budget*, not the map tiles.
- **Figma** — render thresholds and zoom-to-selection: content is a cheap proxy above
  ~100%, real DOM below; `Shift+1` fit; the minimap is a control, not decoration.
  Steal screen-constant cards anchored to world coordinates.
- **Kumu** — focus+context: the selected neighbourhood stays lit while the rest recedes;
  no node is removed, it is dimmed. Steal dimming-as-filtering so the shape survives.
- **Obsidian graph / Canvas** — local graph depth-1 expansion and a camera that persists
  per tab; notes open beside the graph. Steal depth-limited expansion and dossier-as-sheet.
- **Apple Freeform** — physical pan/zoom with momentum, board outline, no modal chrome.
  Steal the rule that selecting something never reflows the board.

**Primary screen — 1440×900, first visit** (`/`, camera z=0.42 on the market's centroid)
```
   y=0 ┌────────────────────────────────────────────────────────────────────────────────────────┐
       │ Openoid  Market MCP Runs Wallet Docs   [ 4,456 tools          / ]   ● 118 providers    │
       ├────────────────────────────────────────────────────────────────────────────────────────┤
  y=72 │ ┌ you are here ─────────────┐                                  ┌ 38 matches ─────────┐ │
       │ │ SCRAPERS · 1,023 tools    │                                  │ Instagram posts .002│ │
       │ │ ← back · ⌂ atlas          │                                  │ TikTok search  .001 │ │
       │ └───────────────────────────┘                                  │ +36 more            │ │
       │                                                                └─────────────────────┘ │
       │      ·   ·  ··    ·    ·       ·   ··    ·     ·        ·   ·                          │
 y=196 │   ·    ┌─ Page metadata ─────────┐  ·    ·   ·    ·    ·    ·                          │
       │  ·  ·  │ $0.0010 · web · native  │ ·   ·   ·   ·    ·                                  │
       │        └─────────────────────────┘                                                     │
       │   ·   ·    ·   ·  ·    ·     ·   ·    ·   ·   ·   ·    ·   ·                           │
       │  ·      ·  ┌─ Instagram user posts ┐ ·     ·    ·   ·    ·  ·                          │
       │            │ $0.0020 · instagram   │  ·    ·   ·                                       │
       │            └──────────────────────┘                                                    │
       │  ·    ·   ·    ·   ·   ·    ·    ·    ·   ·   ·    ·   ·   ·                           │
       │  ┌ SCRAPERS 1,023 ┐                                                   ┌ minimap 176² ┐ │
 y=652 │  │ ○ price band   │                                                  │  ▢ viewport   │ │
       │  └────────────────┘                                                  └───────────────┘ │
       │  ·   ·    ·   ·   ·    ·    ·   ·   ·    ·   ·    ·   ·                                │
 y=852 ├────────────────────────────────────────────────────────────────────────────────────────┤
       │ pinned ▸ Page metadata, SEC owners   [≤$0.001][≤$0.01][any]  [List view]               │
 y=900 └────────────────────────────────────────────────────────────────────────────────────────┘
```
- Canvas layer: 56 → 852. Right rail 344px (x=1072–1416), only after a query.
  Minimap (x=1244, y=652). HUD (24,72). Legend/price ramp (24,800).
- **First real tool: y=196** — a capital card, not a dot. Opening camera is clamped so
  the topmost capital's top edge lands at 196; no card may render above it.
- **Ink budget** is the whole composition: ≤12 district labels, ≤12 capital cards,
  ≤16 open cards, everything else a 1.8px dot. A single greedy collision pass allocates
  all three, priority = match > pinned > capital > proximity to pointer. The screen can
  never be a confetti blast because the ink is capped, not the data.
- Price is a ring, never position; a 2px baseline tick marks runnable-now, so the map
  cannot promise a run it cannot bill (only 13 of 117 providers have a connector).

**Interaction**
- Pointer: drag pan (momentum 0.92/frame, ≤240px), wheel/pinch zooms at the cursor
  (0.14×–3.2×), click dot = card in place, click card = dossier sheet (camera holds),
  click district label = fit district, drag minimap = pan. Hover = 90ms tooltip after
  120ms settle; hit-test is brute force over 4,463 points — measured 17µs, no index.
- The canvas is `aria-hidden`; every capital and open card is a real `<button>` in a DOM
  layer above it, and camera moves announce once through `aria-live="polite"`.
- Keyboard: `/` search, arrows pan 90px (`Shift` 400px), `+`/`-` zoom, `0` fit world,
  `1`–`9` fly to largest districts, `F` fit selection, `Enter` open dossier, `Esc`
  rewind one camera state (32-deep stack), `[`/`]` cycle matches, `M` minimap focus
  (arrows move viewport), `L` List mode. Tab hits real `<button>` cards in screen order;
  arrow keys then move spatially to the nearest object and announce it.
- Visits: **2nd** — camera restored exactly, no coachmark, a factual "+4 since 12 Dec"
  ring on affected districts, query in URL refocuses search. **10th** — the five districts
  you return to carry a 1px trail (8% ink); three named cameras in a "My stack" strip;
  pins (max 12) sit in the bottom shelf. **100th** — search is for new vocabulary only;
  home is a saved camera plus pins; retired pins render struck-through with a named
  nearest neighbour. No streaks, no "trending", no fake counts.

**Scale — exactly how 4,456 are addressed**
- One derived artifact, built offline by `tools/build-atlas.mjs` (~350 lines, Node
  built-ins only, no ML runtime, no library; a data step, not a UI build — the site stays
  static with zero dependencies): TF-IDF over name+tags+request path+first 160
  chars of description → 32-d random projection → forces (similarity springs for 67
  category seeds, repulsion, Lloyd relaxation) → multiplicatively weighted Voronoi
  (power diagram) clipped to a rounded 4096² world. District area = share of catalog;
  district neighbours = lexical neighbours. Then, inside each district, provider
  neighbourhoods sized by share, endpoints ordered by request-path token: a district
  reads as shelves, not noise.
- Artifact: `atlas.bin` 27KB (x:u16, y:u16, district:u8, priceBand:u8 × 4,463),
  `atlas.ids` ~160KB raw / ~60KB gzip, `atlas.svg` 14KB (67 paths + centroids),
  `atlas.caps` 4KB (3 rule-picked capitals per district: free → cheapest short-named
  fixed → most-tagged). ~85KB gzipped total (estimate), cached with `ETag = catalog_version`.
  The compact full list is ~2.3MB of JSON; the map never loads it.
- Rendering: all 4,463 dots live in one `Float32Array` and one batched path, drawn only
  inside the viewport, capped at 16 DOM cards. Measured on a real-catalog prototype
  (Chrome 159, 1440×757, DPR 1): 16.6ms average frame, 17.7ms p95 at z=0.17, 0.5, 1.1
  and 2.0 — 60fps with 4,463 points, 12 labels and 16 cards. No quadtree needed.
- Search: `POST /v1/discover` (or `?q=`) ranks server-side; the camera fits the top-20
  bounding box trimmed to the 5–95th percentile. If matches span >35% of the world it
  does not zoom out to dots — it flies to the densest match cluster at z=1.0 and the
  rail says "spread across 14 districts" with jump chips. List mode keeps the existing
  30-per-page server paging; the map is the only view that holds all 4,456.
- Routes: `/` and `/c/:id` (fly + lock district), `/p/:id` (highlight provider),
  `/e/:id` (dossier over the map) are the spatial routes; `/mcp`, `/runs`, `/dashboard`,
  `/docs` stay conventional pages. Map state in `?at=x,y,z&q=`; List mode at `?view=list`.

**Motion — named, timed, one fallback**
- `fly` 380ms short / 720ms long, cubic-bezier(.2,.7,.1,1), LOD crossfade at 50%.
- `settle` 160ms dot→card (dot fades to anchor, card rises 6px); reverse on zoom out.
- `district-bloom` 200ms tint/edge opacity crossing z=0.6. `match-ignite` 300ms halo,
  8ms stagger capped at 60 matches. `dossier-unfold` 200ms translateY(12px)+opacity,
  anchored to its card. `rewind` 260ms to the previous camera.
- `prefers-reduced-motion`: all camera moves become 0ms jump cuts, reveals are 100ms
  opacity only, stagger and halos removed, minimap static. Nothing loops, ever.

**Failure modes**
- **The hairball is where the catalog is.** 1,023 scrapers; tikhub (911) and everyinfra
  (797) write templated descriptions ("Get Instagram user posts"), so lexical geography
  is flattest exactly where mass is highest. Mitigation is structural, not cosmetic:
  provider shelves and request-path ordering keep those districts navigable; the honest
  limit is that the map stops telling you anything *within* tikhub that its provider
  page does not.
- **Getting lost** is the characteristic failure of canvases: camera history, the
  "you are here" chip and `0` are load-bearing, not nice-to-have.
- **Zoom is a skill gate**: a first-timer may never scroll. Capitals are cards at every
  zoom and the caption says "scroll to zoom" once; after that, silence.
- **Mispricing by encoding**: a ring can be misread as a rating or a deal. One blue ramp,
  8 steps, always-visible legend, no red/green, no "best value" copy, no urgency.
- **The map goes stale or moves under you.** Positions are versioned with the catalog;
  new ids are folded into their district without a global relayout; >8% change forces a
  redraw with a plain notice. Pins that lose their endpoint are marked retired.
- **It cannot be printed, and a canvas is invisible to a screen reader.** List mode is
  the accessible twin and prints; the map fails honestly as a spatial experience for AT
  users — adjacency and the price channel are not announced, only object-by-object reading.
- **390px**: the canvas is not the workspace. Map strip 46vh (390×388) with 3 capitals
  and a 44px compass, bottom sheet 54vh of 72px rows nearest-first, dossier as a
  full-height sheet, pinch zoom, sheet is swipeable and keyboard-reachable. Desktop-first
  direction; spatial memory does not transfer to the phone.

**Verdict.** Yes for a stranger with a task: the first real tool sits at y=196 without a
gesture, `/` to "instagram" flies the camera and the top match is readable inside 10s.
No for a stranger with no task — a map shows shape, not the metered-key pitch, so the
top bar must carry "one key, metered per call" or the beauty is inert.

*Skipped: real embeddings and a model runtime (offline TF-IDF layout only), social or
collaborative canvases, 3D/tilt. Risk: layout quality is the product, and it is the part
a static prototype cannot prove at full catalog scale.*
