# 11 — Live Signal: the bench, not the register

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

**Thesis.** The register is a list of claims; this is a bench with three instruments pointed at the same 4,463 tools — one intent line re-projects the catalog (price depth / categories / provider wiring), and every latency or success figure is either a run on *this* instance or is drawn as unknown, never zero. That makes one thing possible the register cannot: it says *205 of 4,463 tools will run on this machine right now*, lets you probe one for $0.0010, and remembers what happened.

## References

- **Bloomberg Terminal** — `AAPL <GO>` re-points whichever panel has focus; panels persist and never navigate; a workspace is a saved arrangement. Steal: the command line is the only navigation, panels never unmount. Not the color or the chord grammar.
- **Ableton Live mixer / any console** — a channel is armed, its meter has a fixed scale so two channels compare by eye, and an unlit meter means no signal. Steal: single explicit arm state; meters draw measurement, not animation.
- **Grafana standard options** — the `No value` option (default `-`) exists so a null field is not rendered as 0 (verified: grafana.com docs, "configure standard options"). Steal: unknown gets its own glyph everywhere; no interpolated lines, no flat-at-zero.
- **GitHub contribution graph** — 365 day cells, 5 discrete intensity buckets, one tooltip per cell, and an exact table behind it for assistive tech. Steal: one glyph per event, buckets not gradients, text fallback that is the same data.
- **Flightradar24** — one feed, three synchronized projections (map, list, airport board); selecting a target pins detail in place; an empty region is visibly empty. Steal: projections of one dataset and the discipline to draw absence.

## Primary screen — 1440×900

Material: anodised panel, not paper. Ground `#DCDDD8`, ink `#15181A`, 1px seams `#B9BCB4`, signal green `#1F8A4C` only for ok, fault `#B3261E`; 9px silkscreen labels, 15px names, tabular mono prices. No cards, radius, shadow or hero. Light only. Every count below is this instance on 2026-12-12: 4,463 endpoints, 118 providers, 205 runnable, 0 runs.

```

       x=0        232px                    864px                       344px
y=0    ┌──────────────┬──────────────────────────────────────────────────────┬─────────────────────┐
       │OPENOID ▏[                     ] ⌘K   ● 205 ready · 0 runs/24h  ⌄key                       │
       ├──────────────┼──────────────────────────────────────────────────────┼─────────────────────┤
       │◉PRICE ○CAT   │22 of 205 ready · 4,463 total                         │WEBGRAPH             │
       │○PROVIDER     │[ready 205] [keyed 3,097] [orphan 1,161]              │◕ 4/4 wired          │
y=86   ├──────────────┼──────────────────────────────────────────────────────┼─────────────────────┤
       │PRICE         │ST  NAME                    PROVIDER        PRICE     │Page metadata        │
y=108  │$60 ───▏      │●  UUID generator           compute          free     │$0.0010 fixed        │
y=138  │$10 ─────▏    │●  Build coverage           mobyrick         free     │ready · native       │
y=168  │$1 ───────▏   │●  Hash text                compute       $0.0001     │                     │
y=198  │10¢ ──────▏   │●  DNS records              netintel      $0.0005     │trace 24h            │
y=228  │1¢ ████▏      │●  Robots parser            sitedata      $0.0005     │n=0 · unprobed       │
y=258  │   ████▏      │●  Record changes           mobyrick      $0.0010     │                     │
y=288  │.1¢ ████▏     │●  Page metadata            webgraph      $0.0010     │input url *          │
y=318  │$0 ▓▓▓▓▏      │…                                                     │[Probe $0.0010]      │
       │40 log bins   │ ·  22 rows, 30px, one continuous strip               │[Run · $0.0010]      │
       │solid=ready   │    no page numbers · ○ = needs key                   │                     │
       │hatch=keyed   │                                                      │                     │
       │ghost=orphan  │                                                      │                     │
y=768  ├───────────────────────────────────────────────────────────────────────────────────────────┤
       │RUNS 24H 0   VOL $0.00   OBSERVED 0/4,463       [this instance | mine]                     │
       │───────────────────────────────────────────────────────────────────────────────────────────│
       │ no runs in 24h · [sweep 10 cheapest · $0.0061]  [probe this]                              │
y=872  ├───────────────────────────────────────────────────────────────────────────────────────────┤
       │ / search   j k move   ↵ arm   p probe   r run   g p/c/v project   ? keys                  │
       └───────────────────────────────────────────────────────────────────────────────────────────┘
```

First real tool, its row and name, sits at **y=108**. 22 rows × 30px = 660px; 52+34+22+660+104+28 = 900 exactly.

- **Left rail** is the instrument, not a menu: a 40-bin log price histogram (bottom $0 → top $60; 2,526 tools, 57%, live in the 100–999 µ$ band, so linear would be one bar). Bar length = count; solid = can run now, hatch = needs key, ghost = no connector. Click a bin to filter; shift-drag for a range. The PROVIDER projection stays a readiness wall until the instance has ≥100 runs, then each bar splits into observed p50 latency quartiles labelled `n=`; heat from fewer than 10 runs is never drawn.
- **Strip** is 22 rows, one line each, no cards. Readiness glyph `●` ready / `○` needs key / `·` no connector; a 28×6px latency bar appears only when n≥3 runs exist, otherwise the word `unprobed` at focus. Price is always right-aligned mono.
- **Scope** answers one tool: provider readiness ring (wired endpoints / total), price *and* `price_type` (metered says "billed once at the floor"), exact blocked reason, schema, trace of that endpoint's runs, probe and run.
- **Tape** is the whole run feed on a shared 24h axis, 5px ticks, height = log elapsed, colour = ok/error/refunded. No "hot right now" leaderboard: `/public/v1/runs` is anonymous and capped at 100, so a top-10 would be noise dressed as a market. The feed *is* the market surface; sort the strip by `ran:7d` if you want what is being bought.

## Interaction

- **Pointer**: type in the intent line (tokens `ready`, `keyed`, `orphan`, `cat:`, `by:`, `tag:`, `under:0.01`, `ran:7d` become chips); click a rail bin or category/provider bar to filter; click a row to arm it in the scope — never a page change; click a tape tick to arm the endpoint that produced it. Hover reveals nothing that focus does not.
- **The honest dead end**: searching a term only keyed providers sell ("instagram followers" → 288, 0 runnable) keeps all 288 rows visible, each marked `○`, with one line above the strip: `0 of 288 can run here · 3,097 tools need a provider key`. No fake "buy" button; the ready subset is one chip away.
- **Keyboard**: `/` or `⌘K` intent, `↑↓`/`jk` rows, `↵` arm, `p` probe, `r` run form, `g p|c|v` projection, `[ ]` tape scope, `1–8` pins, `?` keys. Rail uses roving tabindex plus type-ahead. Selected tool id, filters, projection and tape scope live in the URL, so back/forward and sharing work.
- **Run** is a two-key commit: the button reads `Run · $0.0010`, that is the charge, and the result replaces the scope in place while a tick lands on the tape. Gateway errors (`provider_not_configured`, refunds, 402) are stated in the scope, not in a toast that disappears.
- **No dark patterns**: no struck-through prices, countdowns, "only N left" or pre-ticked paid actions. Readiness is a fact about this machine, not urgency.
- **Screen reader**: strip is a table with `aria-rowcount` = the query total (205 by default) and `aria-rowindex` per row ("row 3 of 205"); intent has a live region announcing "205 ready, 22 shown" after debounce; the rail canvas carries a summary `aria-label` and mirrors a visually hidden bin table; the tape exposes its last 20 runs as a list.
- **2nd visit**: intent, projection and armed tool restored; your last 2 runs are at the top of the strip under a labelled "your last channel" group; the tape has ticks and the scope shows a real p50.
- **10th**: 20–80 runs, so latency bars and `ran:7d` are meaningful; 3–8 pins sit under the intent line and are reachable by number key; the ready count is a remembered constant, so a change is visible ("205 → 207").
- **100th**: the tape defaults to 7d; the statusline diffs what changed since your last visit — providers newly wired, endpoints added to the catalog, tools you probed that now fail. Read from `configured` and `stats`; no badges, no streaks, no urgency.

## Scale

- 4,463 addressed by **server paging, not client lists**: `limit=22&offset=` per window, one prefetch window ahead, `AbortController` on each keystroke, ≤44 DOM rows transient. Measured 85 ms and ~12 KB per page on this host (23 pages = 1.96 s, 368 KB for the whole corpus).
- **Search** is server-side `q` (140 ms debounce); "instagram followers" → 288 results in one request. Relevance order is the server's `score`; the strip never re-sorts a page.
- **Readiness is not a server filter.** The 205 runnable tools are the 11 native ones plus the 194 endpoints of the 3 configured providers, so the ready set is fetched by provider (7 calls, 205 rows, cached) and windowed locally. Applying `ready` to a 22-row server page would lie about the total.
- **The price rail needs the corpus**: 23 × `limit=200` requests, measured 1.96 s / 368 KB, reduced to 4,463 packed `{price, ready, category}` triples (~27 KB) and cached 24 h keyed on the three catalog counts. The strip stays interactive during the build with a visible `8/23`. A 25-line `GET /public/v1/histogram` would delete this warm-up; until then it is the one real cost of the direction.
- **Live**: `/public/v1/runs?limit=100` and `/v1/runs?limit=100` every 15 s while visible, paused on `visibilitychange`, 60 s backoff on error. 0 runs costs 0 bytes of theatre.
- **Rendering**: two canvases (rail, tape) and 22 DOM rows. No framework, no virtualization library, no new dependencies; roughly 700 lines of ES module split into grammar, state, strip, rail, tape, scope.

## Motion

- `arm` 120 ms, scope content fades in place, no slide.
- `new-run` 200 ms, tick scales 0.6→1 and settles at the right edge; only for runs that arrive while the tab is visible.
- `probe` 900 ms indeterminate fill on the armed row's signal cell with a moving head; on return it snaps (120 ms) to the measured bar.
- `project-swap` 180 ms crossfade with a y-scale tween; `flash` 240 ms tint on numbers that changed.
- Reduced motion (`prefers-reduced-motion: reduce`): all four become instant swaps, the probe shows static "running…", the tape has no entrance, and the status dot never pulses. Nothing counts up on load, ever.

## Failure modes

- **An empty cockpit.** With 0 runs the tape is a baseline and the latency half is inert; if nobody probes, the instrument is a price browser with a quiet footer. Mitigated because capability and price readings are always populated and a probe is one key — but it is the honest weakness, not a solved problem.
- **"Live" is one person.** On a solo instance the tape is your own history. The scope toggle is labelled `this instance` / `mine`; calling it a market would be a lie.
- **Probing costs money upstream.** Full ready sweep = $2.2426; 10 cheapest = $0.0061; only 2 ready tools are free. Every sweep shows the exact sum and requires a confirm; nothing probes on load.
- **Stale readiness.** `configured` is env-derived and the providers payload is cached 120 s; native endpoints run while `configured=false` (QA D6), so readiness = `native || configured` and the ring header says "env, 2 min".
- **Anonymous runs.** Public runs omit accounts, but they do reveal which endpoints others call. On a shared instance the tape is a mild usage leak; default to `mine` when a key exists.
- **Sampled latency.** The runs API caps at 100, so heat is "last ≤100 runs", labelled with n; a busy instance will understate long-tail failures.
- **Canvas and zoom.** At 400% zoom the rail becomes hard to hit; it degrades to the hidden bin table (visible on focus) — usable, not pretty. The strip and scope are DOM and scale normally.
- **Catalog-only majority.** 1,161 endpoints have no connector and will never run here; they stay visible in ghost ink because hiding 26% of the catalog would misrepresent it, but they are excluded from every ready count.
- **390 px**: the strip is full-width 56 px rows (name, price, readiness; the latency bar is dropped), the rail collapses to a 56 px spectrum bar that opens a bottom sheet of bins, the scope becomes an 85vh sheet with swipe-down/Esc, the tape is 64 px and shows 2 ticks. First tool at y≈180. Price discovery costs one extra tap; heat is desktop-only. Keyboard-complete on mobile only with an external keyboard, though every control is reachable by Tab.

## Verdict

**Yes** — for finding a tool that works here. A stranger lands with the intent line focused, sees `205 ready · 0 runs/24h` and 22 priced rows starting at y=108; typing narrows 4,463 in ~85 ms, arming shows price, provider wiring and a probe button by second six. The register finds a tool too — but it cannot say whether that tool will run on this machine, and this screen says it before the click. The exception is a stranger whose intent only keyed providers serve: they find the tool, and learn in the same breath that it is not wired.
