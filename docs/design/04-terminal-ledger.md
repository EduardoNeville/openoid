# 04 — Terminal ledger

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

## Thesis

Openoid becomes a data instrument: a persistent command line, a dense sortable ledger of every
endpoint, and a fixed side pane holding the selected record — no cards, no hero, no decoration. It
makes **comparison across thousands of rows** possible in one glance, which a ruled editorial page
structurally cannot do because each entry occupies a block.

## References

- **Bloomberg Terminal** — function-key navigation and a fixed "panel" that never moves while the
  left column changes; the screen is a workspace, not a page.
- **k9s** — command mode with a breadcrumb, and a live filter that narrows rows as you type without
  a submit step.
- **lazygit** — numbered side panels with one-key focus switching; the number is the navigation.
- **TradingView** — sortable numeric columns with a stable header, and the selected row's detail is
  always visible beside the list rather than replacing it.
- **htop** — density as respect: more rows per screen than any card grid, with colour used only for
  state (running, failed, idle).

## Primary screen (1440×900)

```
┌ Openoid ─────────────────────────────────────────────────────────────── 4,456 ─ 13 connectors ┐
│ ▸ /  instagram comments                                          [n=  44  sort: price ↑]        │
├──────────────────────────────────────────────────────────────┬─────────────────────────────────┤
│ ID                              PROVIDER      PRICE   RUN   │  tikhub--api_v1_instagram_v1_…  │
│ tikhub--instagram_v1_fetch…     tikhub       $0.0010  key   │  GET /api/v1/instagram/v1/…     │
│ tikhub--instagram_v2_fetch…     tikhub       $0.0010  key   │  ─────────────────────────────  │
│ apify--instagram_scraper        apify        $0.0008  key   │  price   $0.0010  fixed         │
│ sft--free_instagram_profile     sft          free     yes   │  runs    3   last 12m ago       │
│ serpapi--instagram_profile      serpapi      $0.0150  key   │  category   instagram           │
│ …                                   (y=214: first real row) │  ─────────────────────────────  │
│                                                              │  INPUT                          │
│                                                              │  username  string  required     │
│                                                              │  ─────────────────────────────  │
│                                                              │  ▸ run  ▸ copy curl  ▸ docs     │
├──────────────────────────────────────────────────────────────┴─────────────────────────────────┤
│ > fetch_instagram_comments_▏            ⏎ run  ⇥ next field  / filter  ? help   ● 13/117 keyed │
└────────────────────────────────────────────────────────────────────────────────────────────────┘
```

First real row at **y≈214**; the header, the count and the sort state occupy the first 130 px.

## Interaction

- **Pointer**: click a row to load the side pane; double-click to focus the command line with that
  row's id inserted; drag a column header to reorder.
- **Keyboard**: `↑ ↓` move the selection (side pane follows instantly), `/` filters, `⏎` runs the
  selected endpoint with the current input, `Tab` cycles fields in the input block, `1–4` focus
  panes, `Esc` returns focus to the command line, `?` opens the key map.
- **2nd visit**: the ledger reopens with your last filter, sort and selection — the instrument
  remembers its state, like a terminal session.
- **10th visit**: your most-run endpoints are pinned to the top of the list as a "hot" band above
  the sort; the rest sort normally.
- **100th visit**: the ledger is effectively your own tool bench; the command line autocompletes
  from your history before it autocompletes from the catalog.

## Scale

4,456 rows are addressed exactly as a database would: the server pages (`limit`/`offset`), the client
holds one page of 100 rows (measured: 26 ms for 4,456 → under 1 ms for 100), and filtering is local
at **2.8 ms** over the full catalog fetched once. Sorting is done server-side for cross-page
correctness and client-side within the page. No virtualisation needed at 100 rows; if the list grows
to a full 4,456-row scroll, windowed rendering costs 1.5 ms to build (measured in `13-feasibility-bench`).

## Motion

Two transitions only, both under 180 ms: **row focus** (background wash, 120 ms `ease-out`) and
**side-pane swap** (`startViewTransition`, 160 ms cross-fade with no movement). No spring, no bounce.
Under `prefers-reduced-motion: reduce`, both become instant swaps and the selection indicator becomes
a static left rule instead of a wash.

## Failure modes

- It embarrasses itself when a first-time visitor does not know a verb to type: the blank command
  line is a vocabulary test. Mitigation: the list is never empty on load (it shows 100 real rows
  sorted by price), and the line carries a rotating hint drawn from categories.
- Density punishes touch: at 390 px a 5-column ledger is unreadable, so the mobile layout becomes a
  single-column list of `id · price · run` with the side pane as a `popover` sheet.
- Colour-only state fails colour-blind users; every state also carries a word (`key`, `run`, `off`).

## Verdict

**Yes.** The search line is focused on load, the first rows are real and priced at y≈214, and a
stranger who knows one word finds a runnable tool in under ten seconds. The cost is that it looks
like a tool for professionals — which is what a metered gateway is.
