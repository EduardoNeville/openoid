# 11 — Baseline: what motion our own home page actually has

> **Historical research snapshot (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev). The `public-v3/` prototype and `tools/dev-field.mjs` dev server measured here were removed after the cutover.

Read-only audit of the live tree (`public/index.html`, `public/style.css`, `public/app.js`,
`src/server.mjs`) + `public-v3/`, run against a real local server (`PORT=8799`) serving 4,501
endpoints / 152 providers, Chrome 159 headless at 1440×900, measured over CDP.

## Personality verdict

Openoid's home page is a **printed exchange ledger that is completely still**. Two `@keyframes`
exist, one of them dead; three transitions, all 150 ms, on `background`/`transform`, hover-only;
zero `:active` rules; zero scroll-driven anything; zero JS animation; the only thing that moves on
its own is a 6 px dot in the masthead blinking at 2.4 s to say "the API is up". That is not an
accident of budget — it is the only motion the design language allows, because parchment, hairline
rules and tabular figures read as *printed*, and print does not animate. The strength is that the
page ships 25 KB gzip of CSS+JS and paints content at 752 ms; the weakness is that between first paint
and the first card (1,942 ms on Fast 3G) nothing in the interface tells you it is working, and every
interaction after that snaps in one frame with no trace of cause and effect. Tier-one liveliness here
has to come from *sequencing and continuity*, not from more stylesheets — we are 59.4 KB gzip into a
60 KB budget with data included.

## Structure above the fold — measured y at 1440×900

Rendered order from `main#app`, `getBoundingClientRect().top + scrollY`, after `render()`:

| # | element | class / id | y | h | content |
|---|---|---|---|---|---|
| — | `header.top` sticky | `header.top` | 0 | **57** | brand · nav · `#status` pulse · Night · GitHub |
| 1 | `section.landing` | `.landing` | 57 | 507 | hero block |
| 1a | `p.eyebrow` | `.eyebrow` | **111** | 15 | "Open source · hosted for you · MIT licensed" |
| 1b | `h1#landing-title` | — | **141** | 140 | "The open-source marketplace for *MCP servers.*" (2 lines, 78 px) |
| 1c | `p.landing-statement` | — | **300** | 79 | 3 lines, 56 ch measure |
| 1d | `div.landing-cta` | `.landing-btn.primary` / `.landing-btn` | **403** | 44 | "Browse the catalog" (`#catalog`) · "Publish your server" (`/publish`) |
| 1e | `div.desk` → `form#search` | `.desk`/`.search-field` | **471** | 93 | first *interaction*: 50 px input + Search button |
| 2 | `section.results#catalog` | `#catalog` | **590** | 4,131 | `h2.sr-only` + `.results-head` ("1–30 of **4,501** · page 1 / 151") |
| 2a | `div.grid` → `article.card` 001 | `.card` | **620** | 136.7 | first catalog row (connector, AgentLine GET /calls/{id}) |
| 3 | `nav.pager.bottom` | `.pager` | 4,746 | 56 | prev · page · next · jump |

- First row starts **y = 620**, ends 756 → inside the 700 px rule with row 002 (756–893) also
  visible; 3 cards touch the fold. Fold split: **copy 402 px · evidence 280 px · chrome 218 px**
  (evidence 31 %, copy 45 %).
- Document 4,949 px; 30 cards; 686 DOM nodes; 1 stylesheet.
- The SSR shell (crawler + the 752 ms first paint) differs: `.panel#faq` at y≈471 where the app puts
  `.desk` + results. The swap at `app.innerHTML = html` (app.js:987) replaces everything below
  y=403 → **CLS 0.0001** measured, because replaced nodes do not count as shifts.

## Tokens — `:root`, quoted

```css
--paper:#f3efe5  --paper-2:#e9e3d6  --panel:#f9f6ee  --ink:#161a21  --ink-2:#242a33
--muted:#5d646e  --faint:#666d77   --line:#d1cbbf   --line-strong:#b6b0a3
--accent:#223f8a --accent-ink:#1a3270 --good:#1f6b4a --warn:#8a5a00 --bad:#a12a22
--code-bg:#11161e --code-ink:#f3efe5 --code-muted:#b8b2a6
--grain:rgba(22,26,33,.05)  --wash:rgba(34,63,138,.06)
--serif:"EB Garamond","Iowan Old Style","Palatino Linotype",Palatino,Georgia,"Times New Roman",serif
--sans:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,"Helvetica Neue",Arial,sans-serif
--mono:"SFMono-Regular","Liberation Mono","DejaVu Sans Mono",Menlo,Consolas,monospace
```

`[data-theme="night"]` redefines all 17 colour slots (`--paper:#0f1620`, `--accent:#9db6e8`,
`--grain:rgba(236,231,220,.035)`) — **22 custom properties, 246 `var()` uses, 238 rules (307 `{`)**.

| axis | value |
|---|---|
| h1 | `clamp(46px,6.2vw,78px)`, `line-height:.9`, `letter-spacing:-.035em`, weight 500, serif |
| h1.page-title | `clamp(38px,4.8vw,58px)` / `.98` |
| h2 | 30 px / 1.1 / -.02em / 500 serif · `h2.panel-title` 9.5 px mono `.14em` uppercase |
| card h3 | 23 px / 1.12 / -.015em serif 500 |
| body | `15px/1.55` sans; `.lede` 17 px 58 ch; `.landing-statement` 17 px 56 ch; `.small` 13 px |
| mono sizes | 8.5 (`.tag`, `.stat .l`) · 9 (nav, `.theme-toggle`) · 9.5 (`.eyebrow`, `.results-head`) · 10 (buttons) · 13 (`.price`) |
| spacing rhythm | **no scale** — literal px 44/24/20/26/18/19/16/10/8/6/2; only `padding:19px 2px 20px` and `gap:6px 24px` repeat |
| radii / shadows | `border-radius:0` ×15; only curves are `50%` on `.mark::after` and `.pulse`. **No shadow or glow at all** — the file's single `box-shadow` is `box-shadow:none` (line 406) |
| max width | `max-width:1240px`, `padding:0 32px 96px` on `main`; header inner 1240/`13px 32px 11px` |
| tabular figures | `.stat .n`, `.card-no` (`font-variant-numeric:lining-nums tabular-nums`, `font-feature-settings:"lnum" 1,"tnum" 1`) and `.price` (`tabular-nums`) — 3 declarations |

## Motion inventory — the complete list

| # | element | property | duration | easing (exact) | trigger | communicates | source line |
|---|---|---|---|---|---|---|---|
| 1 | `#status .pulse` | `opacity` | `2.4s` infinite | default `linear` | load → forever | API liveness | `.pulse{...animation:pulse 2.4s infinite}` + `@keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}` |
| 2 | `.loading::after` | `transform:scaleX(.25→1)`, `opacity:.45→1` | `1.2s` infinite | `ease-in-out` | **never fires** | — | `.loading::after{...animation:load 1.2s ease-in-out infinite}` |
| 3 | `.card` | `background` | `.15s` | default `ease` | hover | row under the cursor | `.card{...transition:background .15s}` |
| 4 | `.card::before` (2 px rule) | `background` | `.15s` | default `ease` | hover | "this row is current" | `.card::before{...transition:background .15s}` → `.card:hover::before{background:var(--accent)}` |
| 5 | `.card:hover .open span` (`→`) | `transform:translateX(3px)` | `.15s` | default `ease` | hover on card | "opens" | `.open span{transition:transform .15s}` |
| 6 | 22 `:hover` rules | `color`,`border-color`,`background`,`text-decoration` | `0s` | — | hover | state, instantly | e.g. `.chip:hover{color:var(--ink);border-bottom-color:var(--ink)}` |

Absent everywhere: `will-change`, `animation-timeline`/`scroll-timeline`/`view-timeline`, `@supports`,
`clip-path`, `mask-image`, `mix-blend-mode`, `:active`, `steps()`, `cubic-bezier()`, `linear()`, scroll
listener, `requestAnimationFrame`, JS `animate()` (all 0). `@keyframes` = **2** (`pulse`, `load`), of
which **1 is dead** (`.loading` is emitted by neither `app.js` nor `index.html`). Load-bearing: `pulse`
(the only autonomous signal). Decorative but useful: 3–5. Instant paint swaps: 6. Two layout facts
that *act* like motion: `header.top{position:sticky;top:0;z-index:30; backdrop-filter:blur(10px)
saturate(.9)}` over `color-mix(in srgb,var(--paper) 94%,transparent)` — content blurs under the
masthead while scrolling — and `.results{scroll-margin-top:100px}` (120 px under 760 px).

## Load + scroll choreography

Fast 3G (150 ms RTT, 1.6 Mbps), cold cache, measured start → end ms:

| resource | start | end | transfer | note |
|---|---|---|---|---|
| `/` (SSR shell) | 0 | 198 | 8,802 B | contains the landing *and* the FAQ panel |
| `/style.css` | 182 | 627 | 31,728 B | blocking, 1 stylesheet |
| `/app.js` | 198 | 797 | 63,258 B | `type="module"`, deferred |
| `/v1/me` | 809 | 970 | 395 B | header account state |
| `/public/v1/endpoints?limit=30` | 813 | 1,156 | 24,709 B | the 30 rows |
| `/public/v1/providers` | 814 | **1,942** | **134,231 B** | **the longest pole — 61 % of page bytes** |
| first paint / FCP | — | **752** | — | SSR landing; LCP = `h1`, 134,680 px² |
| first `.card` | — | **≈1,942** | — | `Promise.all` in `viewBrowse` gates on providers |

Order after first paint: nothing. `app.innerHTML = html` (app.js:987) writes the whole view in one
frame — hero, `results-head` and all 30 cards together, then `window.scrollTo(0,0)`. **Stagger: 0 ms.
Total until "alive": 1,942 ms, of which 1,128 ms is one JSON body.** The origin sends no
`content-encoding` (server.mjs:609) and `cache-control:no-cache`; the Cloudflare edge gzips.

Scroll: no reveals, no parallax, no pinned scene, no counters, no marquee, no progress, no scrubbed
video, `scroll-behavior` unset. A page is 30 rows (4,100 px) of identical-weight text, then the pager.
Header stickiness is the entire scroll choreography.

## Micro-interactions

| interaction | what happens | gap |
|---|---|---|
| row hover | wash `rgba(34,63,138,.06)` + 2 px accent bar fade + `→` slides 3 px | paint-only; no press state |
| search | `.search button:hover` flips to `--ink`; **typing does nothing** — submit only, full `navigate()` | the bench proved local filter = 2.8 ms and it is unused |
| route change | full `innerHTML` swap, instant scroll reset, no transition | no continuity between card and endpoint |
| theme toggle | `documentElement.dataset.theme` flips, `meta[theme-color]` rewritten | fully instant — a jarring flash on the biggest colour change in the product |
| run a tool | button `disabled`, text → `running…`, `aria-live` output | text swap only, no progress |
| copy key (`data-action="copy"`) | `btn.textContent='Copied'` | **never resets** — one-way label |
| focus | `:focus-visible{outline:2px solid var(--accent);outline-offset:2px}` (1 rule) | fine |
| `:active` | none | no pressed feedback anywhere |

## Background liveliness

Layer count: **one**, and it is static: `background-image: radial-gradient(var(--grain) .55px,
transparent .55px); background-size: 6px 6px` — a 6 px dot screen of ink at 5 % alpha (night:
`rgba(236,231,220,.035)`). Plus the sticky header's `backdrop-filter: blur(10px) saturate(.9)`. No
canvas, no WebGL, no video, no SVG noise, no images (`og.png` is the only asset in `public/` and the
page never links it). Nothing animates in the background, so reduced motion has nothing to suppress.

## Reduced motion + perf

The whole block, verbatim (`style.css:616`):

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
  }
}
```

Correct and blunt: it kills the pulse too (the liveness signal vanishes instead of going static), and
it will **not** cover future scroll-driven work — `animation-timeline` ignores `animation-duration`,
so that needs its own `animation: none`.

| measure | value |
|---|---|
| `style.css` | 31,428 B raw / **6,888 B gzip** · 238 rules · 22 custom props · 246 `var()` |
| `app.js` | 62,958 B raw / **18,064 B gzip** (the "60 KB app.js" in the brief is the raw figure) |
| `index.html` shell | 8,802 B raw / 2,774 B gzip served (template is 8,228 B on disk) |
| home page total, real | 263 KB raw / **≈59.4 KB gzip** incl. 24.4 KB + 134 KB JSON → at the ceiling already |
| layout-prop animations | none — the two live ones are `opacity` and `transform:scaleX` |
| paint-only animations | `background` ×2 (hover wash, accent bar) — cheap, but not compositor |
| fonts | 0 webfont requests. Resolved on this host (CDP `CSS.getPlatformFontsForNode`): **"EB Garamond 08"** (h1, isCustomFont:false), **Inter** (body), **Liberation Mono** (mono). On a host without Garamond/Iowan the h1 falls to Georgia → **Times**: the ledger voice is font-dependent and machine-dependent |
| breakpoints | 1180 / 980 / 960 / 760 / 560 / 460 + print |

### What `test/` asserts about the home page

Home-page coverage is three lines in `test/boot.test.mjs` (the rest is core/DB):

```js
assert.equal(home.status, 200, 'GET / is 200');
assert.match(home.headers.get('content-type') || '', /text\/html/, 'GET / is HTML');
assert.ok(homeBody.includes('Openoid'), 'GET / contains Openoid');
```

plus `test/auth.test.mjs:206` `assert.equal(pricing.headers.get('location'), '/', '/pricing points at
the landing page')`. `test/smoke.mjs` asserts **nothing** about the home — it is core-only
(`assert.equal(core.discover(db,{limit:1}).total, seeded.endpoints, ...)`). **Nothing guards the 700 px
rule, the hero copy, the palette or the gzip budget**: conventions, not tests.

### The six constraining measurements (`13-feasibility-bench.md`)

| # | measurement | constraint it imposes |
|---|---|---|
| 1 | 4,456 rows plain DOM = **26.5 ms** build, scroll p50 0.00 / p95 0.10 ms | dense DOM is free; a 100-row page ≈0.6 ms — no windowing needed |
| 2 | windowed 40 rows = 1.5 ms; one `<canvas>` text grid = **188.9 ms** | canvas is **banned for text**; 17× slower |
| 3 | local filter of 4,456 rows = **2.80 ms** (891 hits for "insta") | search must be local+instant: no debounce, no spinner, no round trip |
| 4 | today's bytes = **22,356 B gzip** total, ceiling **60 KB gzip / 120 KB raw**, no framework | ~2.7× headroom at the time; measured home is now 59.4 KB with data (see above) |
| 5 | `webgl2` OK but renderer = `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))` | **no GPU**: any 3D ships a 2D default; frame cost unmeasurable here |
| 6 | supported: `:has()`, container queries, `subgrid`, **View Transitions**, **scroll-driven animation**, `popover`, `<dialog>`; `color-mix()` reported ⚠️ | the richness we want is available in CSS with no JS; anchor positioning needs a fallback |

## public-v3/ — what it proved, what it disproved, what is reusable

`public-v3/` is a dark "Field" prototype (15,463 B gzip: `field.css` 3,082 + `home.css` 2,335 +
`field.js` 5,659 + `home.js` 3,693 + `index.html` 694), served only by `tools/dev-field.mjs` — **no
route in `src/server.mjs`, no test, never shipped**.

- **Proved.** Live stats from one `/public/v1/stats` call render as five tiles — `.stats-strip {
  display:grid; grid-template-columns:repeat(5,1fr); gap:1px; background:var(--rule) }` with
  `.stat-card .value { font-family:var(--mono); font-size:36px; letter-spacing:-.02em }`: the
  hairline-gap grid is the cheapest way to make numbers look instrumented. `popover` works
  (`if (!palette.matches(':popover-open')) palette.showPopover()`, field.js:263; `.palette::backdrop{
  background:rgba(0,0,0,.45)}`), and `field.css:42` proves the bench's ⚠️ `color-mix()` renders.
- **Disproved.** That a redesign buys liveliness: **zero `@keyframes` in both stylesheets**, three
  transitions all `120ms ease`. Also that a prototype is progress: no server wiring, no test, no doc.
- **Reusable, quoted.** The accordion chevron — `summary::after{content:'+'; transition:transform
  120ms ease}` + `.faq details[open] summary::after{transform:rotate(45deg)}`: a full open/closed
  affordance in two rules and no JS (our `.desc-more`/`.subjects-fold` `<details>` have none). Plus
  `.stat-card .value` (numbers as the largest thing), `.palette` + `:popover-open` (command palette
  without a library), and the `.k-run/.k-key/.k-off` legend chips as a state vocabulary.

## Steal these 8 — named effect, and the exact hook already in our home DOM

| # | effect | hook that exists today | cost |
|---|---|---|---|
| 1 | **First-page cascade** — rows rise 6 px and fade, 12 ms apart, capped at 180 ms | `#catalog .grid > article.card`, emitted by `card(e, provMap, i)` (app.js:185); needs one `style="--i:${i}"` | ~120 B CSS + 1 token |
| 2 | **Route continuity** — card becomes endpoint page in place | `app.innerHTML = html` (app.js:987) wrapped in `document.startViewTransition(...)`; bench-verified | 1 line JS, 0 B CSS |
| 3 | **Rule that answers scrolling** — masthead hairline thickens/closes once you pass the hero | `header.top::after{...bottom:-4px;height:1px;background:var(--line-strong)}` (style.css:101) + `animation-timeline:scroll()` | ~80 B, no JS |
| 4 | **Living counter** — `1–30 of 4,501` ticks to the new total on navigation | `.results-head .mono strong` (inside `#catalog`) | ~10 lines JS |
| 5 | **Answering status dot** — pulse rate reacts to the request, steady when idle | `#status .pulse` + `setStatus(text,state)` (app.js:13, called at 501/535) | 0 B CSS, 2 lines |
| 6 | **Growing accent rule** — 2 px bar wipes down from the top of the hovered row | `.card::before` (style.css:311) — swap the `background` fade for `transform:scaleY()` | ~40 B, compositor |
| 7 | **Search that answers** — rows filter as you type (2.8 ms measured) | `form#search` / `.search-field` (style.css:250); today only `submit` is bound (app.js:1055) | ~30 lines JS, 0 B CSS |
| 8 | **Number instrument** — tabular digits roll when a price or stat changes | `.stat .n`, `.price` already carry `font-variant-numeric` | ~15 lines JS |

## Do not copy 3

1. **More hover tropes.** The two tier-one staples (background wash, arrow nudge) are already here at
   150 ms. Lift/shadow/scale on 30 ledger rows buys paint work and still reads static — the row is
   136 px of text, not a 6-tile card grid. One new signal per row, not three.
2. **Scroll-scrubbed video, WebGL hero, particle field.** SwiftShader (bench #5) makes frame cost
   unmeasurable here, we are 0.6 KB from the ceiling, and it breaks the no-external-assets rule that
   keeps the program at 25 KB gzip.
3. **In-view reveal on every scroll.** With 4,501 rows paged 30 at a time, re-animating rows fights
   the one job the list has — comparison — and pushes the first row's *content* past the 700 px rule
   the register fixed. Animate arrival, never re-entry.

## Missing for a premium feel, ranked by visual impact per byte

1. View Transitions on every route swap (~0 B, 1 line) — the single biggest perceived-quality jump.
2. Staggered first-page cascade (~120 B) — turns a 1.9 s wait into an arrival.
3. Scroll-driven masthead condensation (~80 B, no JS) — makes the page feel aware.
4. Local instant search (~0 B CSS, 30 lines) — the only motion that is *information*, not decoration.
5. Count-up on `results-head` (~10 lines) — proves the number is live, not printed.
6. Digit-roll on `.stat .n` / `.price` (~15 lines) — tabular figures are already paid for.
7. A real skeleton replacing the dead `.loading`/`@keyframes load` (~60 B): the 1.1 s providers wait is a blank gap.
8. Cursor/magnetic detail — last: highest bytes per unit of meaning on a text ledger.
