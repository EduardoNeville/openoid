# 10 — Riffle: one deck, folded in place

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

**Thesis.** The catalog is one deck of tool spines, not a set of pages: search projects 4,456 endpoints into a
30-card window, and the chosen card unfolds in place while the rest is pushed, not replaced. One card travels
spine → open → pin → `/e/:id`, so the result set, the tool and the run are never separate screens.

**What the register cannot do.** Keep the comparison set alive while you inspect and run one member. The register
reprints the page per tool; Riffle folds one card and leaves the other 29 put, so "which is cheapest / configured /
three-input" survives opening one. All routes (`/mcp`, `/runs`, `/dashboard`, `/docs`) use the same deck.

## References

1. **Apple — AirPods Pro 3** (Chrome 159: 28,502 px, 12 sticky elements, 16 videos, no motion library). A
   full-viewport sticky stage holds one object while copy and chapters swap. Steal the pinned object + chapter
   swap — one object, four chapters — not the 28k scroll or autoplay video.
2. **Arc — Little Arc / Peek** (mechanic, not measured here). A link opens as a small page over the current Space,
   which stays visible, and promotes to a tab. Steal: inspect and run *over* the deck; `/e/:id` is the promotion.
3. **Josh Comeau — search modal** (measured: `view-transition-name: search-modal`, `--springy-spring-easing`,
   `@supports not` crossfade, reduced motion → 0.5 s fade). The search field is the shared element that becomes
   results. Steal the fallback ladder — VT → transition → fade — and "less movement, not no feedback."
4. **Chrome View Transitions — "cards" demo** (measured: `view-transition-class: card`,
   `::view-transition-group(*.card)`, 0.5 s bounce). One class animates a whole set, so a reorder reads as one
   system. Use it for route morphs and pin flights, never every fold.
5. **Linear — changelog** (measured: 22,792 px, 9 sticky elements, `animation-timeline: scroll(root)`). A sticky
   date rail holds the chapter while entries scroll. Steal the chapter rail and a 2 px progress line; no per-row
   entry reveals.

## Primary screen — 1440 × 900

Margins 96. Content 1248 = ruler 20 + 16 + deck 872 + 24 + shelf 316.

```
y=0    ┌──────────────────────────────────────────────────────────────────────┐
       │ Openoid   Marketplace  MCP  Runs  Dashboard  Docs      $4.98  [demo] │ 56
y=56   ├──────────────────────────────────────────────────────────────────────┤
y=68   │ ┌ search 848×48  "scrape tiktok comments" ──────────────────┐ sort ▾ │
y=116  │ └────────────────────────────────────────────────────────────┘        │
y=124  │ 442 tools for "scrape tiktok comments" · all 4,456 · [Scrapers 1,023]│
y=140  ├──────────┬───────────────────────────────────────────┬─────────────────┤
y=168  │ RULER    │ TOOLS · 1–30 of 442                       │ SHELF           │
y=196  │  ▍       │ ┌ 01 TikTok Comment Scraper ─────────────┐│ Pinned (0)      │
       │  ▍       │ │ apify · $0.0040/call · 3 inputs        ││  P to pin       │
y=260  │  ▍       │ ├ 02 Instagram Comment Scraper ─────────┤│ Recent (5)      │
       │  ▍       │ │ apify · $0.0040/call · 2 inputs        ││  …              │
y=324  │  ▍       │ ├ 03 …                                  ││ Narrow · 67     │
       │  …       │ │                                         ││  Scrapers 1,023 │
y=772  │  ▍       │ ├ 10 …                                  ││  Douyin 364     │
y=836  │          │ └ 11 …   (30 spines in DOM; 11 visible) ││  …              │
y=900  └──────────┴─────────────────────────────────────────┴─────────────────┘
        20 px: 30-tick log-price minimap + scroll window  316 px: pins, recent, facets
```

**First real tool: y=196.** No hero, no stats tape; the first paint is already a result set. The shelf's "Narrow" is
the only taxonomy surface: 67 categories live there, never in the main column.

```
open pose — the card's top edge never moves
y=196  ┌ 01 TikTok Comment Scraper ───────────────────────────────────────────┐
       │ apify · scrapers · $0.0040/call · configured          pin · copy     │
y=250  │ OVERVIEW   INPUTS   RUN   OUTPUT      ← sticks to y=56 when scrolling│
y=282  │ Two-line description …                                                │
y=330  │ url [https://…]   count [100]   cursor [ ]      3 inputs, 0 optional  │
y=430  │ [ Run · $0.0040 ]  demo key              last run 2h ago · ok         │
y=500  └───────────────────────────────────────────────────────────────────────┘
y=500  ├ 02 …
```

Open height 304 px for this schema, capped at 440; long schemas fold optional fields. The card *is* the detail page:
`/e/:id` renders this same pose with the deck seeded by the provider (`?provider=`).

## Interaction

**Pointer.** The whole spine is the button; name, provider, price and input count are always on it, never hover-only.
Hover lifts 2 px and draws a 1 px accent edge (120 ms). Click folds; the title is a real link and ⌘/ctrl-click opens
`/e/:id`. Clicking outside does nothing — no accidental dismissal. `P` pins; a clone flies to the shelf, leaving a
1 px ghost slot.

**Keyboard.** `⌘K` or `/` focuses search; `↑↓` / `j k` lift the next spine (no auto-expand — 30 reflows while
riffling is a strobe); `Enter` folds; `Esc` folds and returns focus; `Tab` goes search → facets → focused spine →
open card → shelf; `P` pin, `R` run when valid, `[` `]` page, `?` key map. Targets ≥44 px, 2 px focus ring, no traps.
The spine is a disclosure (`aria-expanded`/`aria-controls`); the open card takes heading focus, collapse returns it.
The deck is a list with `aria-posinset`/`aria-setsize`; the ruler is `aria-hidden`, its equivalent is the text "result
1 of 30." The live region announces the projection once per commit, debounced.

**2nd visit.** Restore the last projection and open card from `sessionStorage`; no entrance animation, same scroll
offset, search focused, a 1 px "resumed" line under the projection. The deck opens already folded where you left it.

**10th visit.** Up to five pins sit at the top of the shelf; the empty-query deck shows pins and the last five opened
tools; `P` and `R` are muscle memory; the ruler's price window is persisted. All explicit state, not inferred taste.

**100th visit.** Locally saved projections ("views") appear in `⌘K`: `view: cheap scrapers`, `run last`, `go to
/runs`. The open card's OUTPUT tab holds the last run for that tool (local, with a `/runs` link); the card is also a
receipt. No streaks, notifications or "trending."

## Scale — exactly how 4,456 are addressed

- **Search.** Server-side `q` (the existing ranked search), 120 ms debounce, `AbortController`, a sequence guard for
  stale responses. The old projection stays visible, dimmed 40 %, with a 2 px indeterminate line under the search;
  no skeleton cards, so nothing shifts when results land.
- **Projection.** `route + q + category + provider + page` names a projection. The bar always says `1–30 of 442`,
  and 442 is text, never a DOM node. The deck is a window, never the corpus.
- **Clustering.** Above 300 results, three category chips are matched from the 67 category names (fetched once) and
  shown with **catalog-wide** counts, labeled "in catalog"; choosing one adds a facet and re-projects. Per-result
  facet counts need a `facets=` parameter the frozen API lacks — until it exists, a global count is never labeled as
  a result count. Provider is a 117-option select. No popularity sort, no invented "related."
- **Virtualization.** 30 spines + at most one open card in the DOM; the deck is the virtual list, no library. If
  "load more" is added: `content-visibility: auto` + `contain-intrinsic-size: 56px`, capped at 90. Pages are 30,
  changed with `[`/`]`; a page change is a deliberate cut (scroll to top, 160 ms crossfade), the one broken
  continuity.
- **4,456.** Never rendered, counted up or clustered client-side. The number lives in one line; the address is
  `q`/facets/page. `/e/:id` costs one endpoint fetch plus eight provider siblings.

## Motion

| name | trigger | what moves | duration / easing | reduced motion |
|---|---|---|---|---|
| `lift` | hover / focus spine | translateY(−2px), edge | 120 ms ease-out | none |
| `fold` | Enter / click | card reveal + 29 spines FLIP | 380 open / 240 close, spring ζ0.85 | instant + 600 ms static outline |
| `riffle` | ↑ / ↓ | old fold + new fold, one reflow | 320 ms spring | instant |
| `reproject` | query / facet commit | retained FLIP; new 8 px + opacity | 220 ms + 8 ms stagger ×8 max | 120 ms fade |
| `pin` | P / drag | clone spine → shelf | 320 ms spring | item appears |
| `morph` | `/` → `/e/:id`, `/p/:id` | `::view-transition-group(tool-card)` | 420 ms; rest 200 ms crossfade | 120 ms fade |
| `chapter` | scroll open card | underline + 2 px progress | 90 ms | static |
| `cut` | `[` / `]` page | deck crossfade, scroll top | 160 ms | instant |

- Layout is committed once; only `transform`/`opacity` animate (the crease is a 1 px `scaleX`, never height). FLIP
  measures visible spines only; offscreen spines update without transition. `contain: layout paint` on the card;
  `will-change: transform` during a gesture, removed on `transitionend`.
- One spring token, precomputed once as `linear()` (m=1, k=170, c=26), no runtime spring library. Interruptible: a
  fold mid-flight reads its current transform and continues from there, never resets. No overshoot above 2 %, or the
  text jiggles.
- View Transitions only for route morphs and pin flights, never folds: a full-page snapshot with a focused input
  loses caret and selection. Skipped if reduced motion, no `startViewTransition`, or an open form has focus. The
  masthead carries `view-transition-name: masthead` so it persists rather than crossfades.
- Scroll-linked: chapter progress uses `animation-timeline: scroll(root)` with an IntersectionObserver fallback; no
  scroll listener writes layout. No parallax, entry reveals, count-ups, blur or skeleton shimmer.
- First paint, restored state and deep links are unanimated. Motion is only ever a response to a user act, and every
  duration is one token, not per-component taste.

## Failure modes

- **Comparison.** 11 spines at 64 px, not 30 rows; comparing eight prices is slower than a table. The out is the
  shelf: pin five and it becomes a five-row compare strip (name, price, inputs, configured) without leaving the
  deck. Beyond five, a `T` table pose renders the same projection densely; if that becomes the default, the
  direction has failed.
- **Long schemas.** 25 fields make a 3,000 px card. Required-first, "+12 optional" fold, sticky slug keeps Run
  reachable; at ≥1200 px the run form opens as a 560 px side sheet with the deck still visible; below that it is
  full-bleed. The card itself is capped at 440 px open.
- **Slow network.** Old projection dimmed, no skeletons, abort + sequence; over 800 ms, "still searching · cancel."
  A failed `q` keeps the old projection with a 1 px error edge and retry — never an empty page.
- **Motion sickness.** 29 spines displaced by up to 440 px is a lot; no scale, no blur, 8 ms stagger cap, and
  motion-off makes every move a cut. If the OS asks for reduced motion, View Transitions are never used. The model
  still reads without motion because state changes are also text changes ("442 tools", "opened", "pinned").
- **Screen reader.** The fold is a disclosure, not a route; focus moves to the card heading and back; the ruler's
  position is stated in text. It fails at conveying the *spatial* sense of a deck; that is decoration, and losing it
  loses nothing functional.
- **390 px.** Masthead 56, search 48 (no autofocus on touch — the keyboard would hide results), pins strip 44,
  projection 32, first spine at **y=180**. No ruler, no shelf; facets become a full-screen sheet. The open card is
  full-bleed with a sticky bottom bar (price + Run, 56 px) and horizontally scrolling chapter tabs; schema as
  `<dl>`, output scrolls at 240 px; 44 px targets; no horizontal gestures; no hover-only facts. Same fold, 300 ms.
- **Deep links / trust.** `/e/:id` must not depend on the list: render the card from the endpoint fetch, seed the
  deck from its provider; if that fails, the card renders alone with a back link. Descriptions go through
  `plainText`, never HTML. Prices on the spine say free / from / quote / unit so motion never implies a fixed
  charge. No fake viewers, runs or urgency anywhere.

## Verdict

**Yes with a task — about four seconds; no without one.** Load → the search is the first focusable control → type →
every spine already shows name, provider, price and input count → Enter unfolds a runnable form → Run is in the
sticky slug. No hover, no page change, no dead end. Without a task the first screen shows 11 priced tools at y=196
and a start strip of the 11 credential-free native endpoints; a vague need ("something for social") must go through
the 67-category shelf, which is the slow path.

The honest limit: if the user cannot name the thing, the register's flat index is still better. Riffle is a tool for
a named need, built to make that need fast.

**Strongest objection.** It trades survey density for choreography: 11 spines against the register's 30 rows, and
every fold moves the page under the cursor. For a catalog whose whole value is breadth, that is a real cost — the
answer is the shelf and the table pose, not a denial.
