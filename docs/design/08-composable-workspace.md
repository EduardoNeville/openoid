# 08 — The Bench: a composable workspace

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

**Thesis.** Openoid is a workbench, not a register: six instruments — catalog, filters, tool, runs, wallet, reference — live in one split tree, all bound to a single bench cursor, and the user arranges them by dragging a header or typing a one-line layout. It makes comparison possible: pin two tools side by side, diff their schemas and prices, run either, and keep the catalog and the receipt on screen — the register can only show one page at a time and throws the list away when you open a tool.

**References**

| Product | Mechanic worth stealing | What I reject |
|---|---|---|
| Grafana | A global time range that every panel silently re-queries; dashboard saved as JSON, not as pixels | The fixed 24-column grid: ratios are lost on resize and panels overlap. Split trees only. |
| Retool | The Inspector exposes the running app's state as data, and layout edits share one undo stack | Palette-then-canvas as the only way to add anything. Every add is also a command. |
| Obsidian | Named workspaces restore panes, active file and scroll; each pane keeps its own back/forward history | The blank pane on first run. A workspace with nothing in it is a chore, not a welcome. |
| Vim | `:split`, `Ctrl-w` motions, `Ctrl-w =`, `:mksession` — the layout is a text file and every gesture has a command | Modal keys in text fields. Pane commands use `Alt-`, never bare letters. |
| Notion | The block handle: drag to move/duplicate, `/` inserts at the caret, "turn into" preserves content | Free-form documents. Here a pane has exactly one instrument type; there is no prose canvas. |

**Primary screen — 1440×900 app viewport**

```
y=0    ┌──────────────────────────────────────────────────────────────────────────────────────┐
       │ ▣ Openoid   Bench: Reader ▾ · saved       ⌘K  jump / run       4,456 tools $4.82  ? │ 48
y=48   ├──────────────────────────────────────────────────────────────────────────────────────┤
       │ ● following  Page metadata · $0.0010 · native     [pin] [Run ⌘↵] [curl] [⋯]          │ 40
y=88   ├──────────────────────────────────────┬───────────────────────────────────────────────┤
       │ CATALOG                  follows   ⋯ │ TOOL            pinned · page_meta         ⋯ │ 36
y=124  │ ⌕ read a web page…     web ×  $ any +│ Page metadata                                 │ 64
y=188  │ 1,021 results · showing 1–10  order ▾ │ Webgraph / web · $0.0010 · native             │ 26
       │ tool                        provider $│ [Form] Schema  Code  Docs                     │ 32
y=214  │ ▸ Page metadata              Webgraph │ url  required  uri · string                   │ 60
       │ ▸ Readable text              Webgraph │ [https://example.com                        ] │
       │ ▸ Extract tables            ScraperAPI│ page_url  optional  uri                       │
       │ ▸ …                                   │ [                                            ] │
       │                                       │ … 19 more fields, pane scrolls                │
       │                                       │ ┌───────────────────────────────────────────┐ │
       │                                       │ │ Run · $0.0010           sample input      │ │ 56
y=844  ├───────────────────────────────────────┴───────────────────────────────────────────────┤
       │ SHELF ▸ no runs yet                    │ catalog(46)|tool(54) · saved 12:04            │ 32
y=876  └──────────────────────────────────────────────────────────────────────────────────────┘
        footer: Alt-? keys · only Run spends · failed runs refunded · 4,456 endpoints in catalog  24
```

First real endpoint row: **y=214** top, name baseline ≈236; 10 rows visible, 26 rows in the DOM. Offsets: rail 0–48, scope 48–88, pane header 88–124, search 124–168, count 168–192, column head 192–214, shelf 844–876, footer 876–900. No hero, no stat tape, no 67-chip subject wall above the list. Search is focused by `/`, not autofocused.

**Instruments** (one per pane, 1–8 panes, depth ≤3, min 280×220; below the min a split auto-collapses to tabs)

| id | Shows | Scope |
|---|---|---|
| `catalog` | Server-paged result list, 10 visible / 26 DOM rows; attrs `q, category, provider, sort` | Owns the cursor; may follow the bench cursor |
| `filters` | Facet controls bound to one catalog pane (`bind=a`), so two catalogs can search independently | Writes its catalog's query |
| `tool` | Name, provider, price type, tabs Form / Schema / Code / Docs, sticky Run bar | `follow` or `pin=<id>` |
| `runs` | Last 60 public or 25 account runs, filtered to the pinned endpoint when one is set | Reads cursor or pin |
| `wallet` | Balance, held, spend; demo key clearly labelled as demo | Requires a key |
| `ref` | `/mcp` directory, `/docs`, or one endpoint's long description | `mode=mcp|docs|endpoint` |

**Interaction.** Click selects. Double-click pins into the focused Tool pane (splitting one in if none); `Shift`-click always pins into a new Tool pane, so comparison is one gesture. Drag a result row onto another pane's header to pin there, onto its edge to split and pin. Drag a pane header to an edge to move, to a center to swap; drag a gutter to resize 1:1; double-click a gutter to equalize. Drag is never the only route.

Keyboard: `Alt-hjkl` pane focus, `Alt-\` / `Alt--` split, `Alt-w` close, `Alt-m` move (arrows + Enter), `Alt-=` equalize, `:` opens the layout line, `/` search, `↑↓` move in the list, `Enter` pin, `Shift+Enter` pin into a new Tool pane, `⌘K` jump/palette, `?` the key map. A focused gutter is `role=separator` with arrow resize (2%, Shift 10%, Home/End limits). **Run is the only thing that spends money**; `⌘/Ctrl-↵` is its shortcut inside a valid Tool form. Every drag, split, pin and preview is free, and the Run button carries the list price and its price type verbatim (`fixed`, `free`, `metered`, `from`, `quote`) — never a computed total. No countdowns, scarcity badges, pre-checked top-ups or paid placement in catalog order; the sort control always says `server order` or `price (indexed)`.

Visits: **2nd** — same bench, same cursor, catalog scroll restored to the same row, shelf holding the last five runs; coach gone. **10th** — two or three named benches (Reader, Compare, a private one), recent benches in the bench menu, pins annotated with their factual last-run date, one-click reset to preset. **100th** — index warm from IndexedDB, starter cards long gone, unknown pane types from an older version render as a removable placeholder rather than disappearing.

**First run and personas.** An empty workspace is hostile, so there isn't one: on empty storage an inline bootstrap paints the Reader bench frame before the module loads, then fills it from the live query — 10 real rows, first endpoint pinned in the Tool pane, shelf says "no runs yet". One 14px coach line in the shelf strip ("no runs yet · drag a divider · `:` for layout · `?` for keys") disappears on first interaction and never returns, so it adds no height to the first screen. No modal, no tour, no persona quiz — a quiz before value is a toll booth. The bench menu offers five **presets**, each a live miniature (real DOM at 0.2 scale, `aria-hidden`) plus a text list for screen readers:

| Preset | Split | Scope | For |
|---|---|---|---|
| Reader (default) | `catalog*46 \| tool*54` | q="read a web page", follow | stranger, agent builder |
| Wire | `catalog*38 \| tool*62` | Tool tab=Code, endpoint pinned | builder pasting curl/MCP into a harness |
| Compare | `(catalog(q=scrapers)*32 \| catalog(q=serp)*30) \| tool*38` | two pins, one shared output shelf | sourcer choosing between providers |
| Ledger | `wallet*28 \| runs*44 \| catalog*28` | account key, provider filter | operator watching spend and failures |
| Atlas | `filters*22 \| catalog*54 \| tool*24` | Tool tab=Schema, indexed sort by price | catalog maintainer |

Recommendation is a preset, not an algorithm: no telemetry, no "AI layout". The only adaptive move is that after three runs in one category the matching preset is surfaced once in the bench menu; dismissing it is permanent.

**Layout persistence and sharing.** The layout is text, not geometry: `reader: catalog(q="read a web page")*46 | tool(pin=webgraph--page_meta,tab=form)*54`, nested groups allowed. Saved to `localStorage['openoid.bench.v2']` (benches, active name, scopes) with a 300ms debounce and a `lastGood` copy; 20-step in-memory undo; flush on `visibilitychange`. A share link is `/?b=<encoded layout>` (≤1,024 chars, allowlisted tokens, invalid input rejected wholesale with a toast and the last good bench). Shared links carry pane config and pinned ids only — never the API key, wallet, or run history. Cross-device sync does not exist without a layout API; export/import of the layout line is the bridge. Routes survive as bench states: `/` active bench; `/e/:id` Reader with Tool pinned; `/p/:id` and `/c/:id` catalog filtered; `/runs` Ledger; `/dashboard` Ledger + wallet/key panel; `/mcp` and `/docs` a single `ref` pane. The route wins for scope, `?b=` wins for arrangement.

**Scale — 4,456 endpoints.** The catalog is never loaded to browse. Each catalog pane requests 60 rows (`limit=60&offset=`), keeps three pages (180 rows) in memory, drops pages >600px outside the viewport, aborts the previous request on every keystroke (160ms debounce, ≥2 chars), and renders 26 rows into a 4,456 × 60px = 267,360px spacer. Virtualized rows carry `aria-setsize` equal to the current result total (4,456 unfiltered) and `aria-posinset` so a screen reader hears position, not the rendered count. Facets are 67 categories (0.7KB) and 117 providers (153KB) fetched once and cached 120s; both are searchable comboboxes.

Sorts and predicates the public API does not support — price, kind, free, provider-configured — are **indexed, never guessed**: "Index all 4,456" fetches 23 pages at the API max of 200 (≈2.4MB), reports `3/23` with cancel, and joins provider `configured` locally (a provider-level flag that report 11 D6 shows false for no-auth connectors — label the filter `credential listed` until that is fixed). The index sorts 4,456 objects in <10ms on the main thread, so no worker; it persists to IndexedDB keyed by `endpoint_count` plus sampled first/middle/last ids, with a 24h TTL, which makes repeat visits instant. Shortcut: the API has no catalog version, so a mid-catalog rename with the same ends and count can stay stale until the TTL; upgrade when `stats` exposes a revision. Without an index those controls are disabled with the reason shown — the UI never silently sorts only the loaded page. If `stats.endpoint_count` changes mid-session, list panes show "catalog changed — refresh" instead of serving a shifted offset. Only visible catalog panes fetch; tabbed or hidden ones suspend; active list requests are capped at 2.

**Motion.** `split-open` 160ms (new pane grows from the gutter, contents fade 80ms/40ms delay); `pane-move` 180ms FLIP; `swap` 140ms cross-fade; gutter resize 0ms (direct manipulation); `shelf-rise` 200ms; `pin-set` 120ms chip, then a 240ms one-shot outline on every following pane to explain what just changed. Easing `cubic-bezier(.2,.8,.2,1)`. Rows never animate on load, sort or search; no shimmer. Reduced motion: all durations go to 0.01ms and transforms are removed; the shelf appears instantly and a scope change is conveyed by a static 2px outline plus one polite live-region sentence. Focus is never moved by a refresh.

**Failure modes.** (1) Composition is a power feature; most people will use one preset forever and the split tree can read as "enterprise dashboard". The presets must carry the value, not the drag affordance. (2) Eight panes at 1440 leaves 180px each, below the 280px minimum; enforce the minimum and auto-tab rather than shipping unreadable syntax columns. (3) A curated first query can bury the specific tool someone came for; the count and search are always visible, and Reader shows total 4,456 on the first screen. (4) localStorage/IndexedDB blocked (private mode) → banner "layout won't persist", in-memory only. (5) A shared or saved pin to a retired endpoint → "retired" pane with last known name and a search link, never a blank or an auto-run. (6) Two following panes can feel like the schema moved on its own; every pane header says `follows` or `pin: X` in words, and changing the cursor flashes which panes will follow before applying. (7) Drag-and-drop has no native screen-reader support; the layout line and the `Alt-m` move commands are the accessible equivalent, and every drop target has a command — if that is too much, this direction fails SR users at composition, not at reading. (8) Wallet data is account-scoped; without a key it says "demo account" and never implies the balance is yours.

**390px.** The tree becomes a single-pane stack: 44px rail, a 44px pane switcher (segmented, horizontally scrollable), pane header, search, count — **first endpoint at y≈188**, rows 64px. Dragging, resizing and splitting are disabled; adding a pane appends to the stack and reordering happens in the bench menu. The shelf becomes a full-height sheet. Saved layouts and shared links still collapse to the stack in their saved order, but composing a layout on a phone is not offered, and the UI says so rather than faking a usable canvas.

**Verdict.** **Yes** for finding a tool in under 10 seconds: ten real rows and their prices are at y=214 with no scroll, `/` lands in search, `Enter` pins, and Run states the price and type before you commit — the current browse view puts its first endpoint at y=987 on the same viewport. **No** if finding means knowing which of 1,021 results is the right one; that is server-side search relevance and catalog prose, which no layout fixes. The honest risk is the other axis: a stranger will find *a* tool but may never discover composition, so the Compare preset has to do the arguing before the drag ever does.
