# 00 — Synthesis: 13 directions, one decision

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

Thirteen lenses, each written against the real catalog (4,456 endpoints / 117 providers) and the
actual `public/*` code. Nine came from sub-agents; four (`04`, `07`, `12`, `13`) were written by the
parent after the sub-agent provider hit a monthly quota and the fallback local model was unreachable.

## The 13, scored

| # | direction | the bet | kills it | verdict |
|---|---|---|---|---|
| 01 | spatial canvas | spatial memory beats lists; 4,456 objects as a zoomable field | catalog text is templated exactly where its mass is (tikhub 911, everyinfra 797) → flattest map = biggest district; 390 px unusable | **finalist** |
| 02 | command-first | one line turns 4,456 tools into priced rows | converts discovery into a recall test; most rows are dead without a key | strongest interaction, not a whole UI |
| 03 | agent conversation | a counter with receipts, catalog as reserve | is a search box with receipts; loses serendipity and perceived breadth | reject as primary |
| 04 | terminal ledger | density + a fixed side pane makes comparison instant | blank command line is a vocabulary test; touch-hostile | **finalist** |
| 05 | atlas map | cadastral parcels, walkable routes between tools | a treemap in map clothing; map-learning tax; routes rest on inference | reject — 01 does this better |
| 06 | constellation 3D | planisphere of stars, never fly | no GPU on the host (SwiftShader); skies are unproven | reject — unmeasurable |
| 07 | mosaic bento | size encodes supply; 117 tiles, not 4,456 cards | size implies importance, but a 930-scraper provider is not 930× more useful | strong secondary band |
| 08 | composable workspace | a split-tree bench you arrange | a second product: persistence, undo, DSL, migrations | reject as v1 |
| 09 | generative adaptive | module shape derives from schema shape | adaptation must be predictable, and this makes every visit differ | keep one reusable idea |
| 10 | motion narrative | one card travels spine → open → pin → run | novelty fatigue; deep links fight it | keep the continuity only |
| 11 | live signal | the catalog as an instrument, unknowns drawn as unknown | empty until you have run history | keep the honesty rule |
| 12 | reference teardown | (research) six marketplaces measured | — | **evidence** |
| 13 | feasibility bench | (measurement) what the browser can actually do | — | **evidence** |

## Non-negotiables, from measurements not taste

1. **First real tool above ~700 px at 1440×900.** The register fixed this; anything new must keep it.
2. **Search is local and instant** — 2.8 ms over all 4,456 rows. No spinner, no round trip per key.
3. **Dense DOM is cheap** — 4,456 rows build in 26.5 ms; a 100-row page is under 1 ms. Canvas text is
   189 ms and is banned for rows.
4. **22 KB gzip today; 60 KB ceiling.** CSS `:has()`, container queries, `subgrid`, View Transitions,
   scroll-driven animation, `popover` and `<dialog>` are all available — they replace most JS.
5. **Runnability is a first-class column.** Only a fraction of the catalog runs here (13 connectors
   configured, 0 credentialed). Never render a tool as if it were merely a link.
6. **No GPU.** Any 2D-canvas or 3D idea ships a DOM fallback as the default.
7. **Comparison is the job.** Every teardown row failed at the same thing: letting you compare two
   tools without leaving the list.

## The decision

**Build "Field" — a zoomable atlas whose floor is a ledger.**

It takes 01's spatial premise, and answers that lens's own objection by making the *unit of space the
provider, not the endpoint* (117 objects, not 4,456 — so the map cannot flatten where the catalog is
most repetitive). It borrows 04's dense comparison columns for the zoomed-in state, 07's data-derived
tile size, and 10's single continuous transition (field → provider → tool → run), and drops the parts
each doc condemned in itself: no 3D, no drag-and-drop bench, no free-form canvas with an unknown
extent.

Three zoom levels, all DOM, all keyboard-reachable:

| level | what you see | first interactive thing at 1440×900 |
|---|---|---|
| **Field** | 117 provider tiles, area ∝ log(endpoints), runnability as a corner mark, price as a floor line | search at y≈96, first tile at y≈150 |
| **Ledger** | one provider: dense sortable rows (id · price · run), side pane with schema | first row at y≈210 |
| **Tool** | schema, price model, run form, run receipt, curl + MCP snippet | run button at y≈420 |

The transition between levels is one shared-element View Transition (220 ms); everything else is
instant. At 390 px the field becomes a single column of provider rows — the same component, reflowed.

Why not the other finalist (04 terminal ledger) as the whole product: it is the register with better
typography and a side pane. It fixes comparison but not the thing that made the register feel rigid —
every visit starts from the same undifferentiated list. Field makes the *shape of supply* the first
thing you see, which no other marketplace in the teardown does.
