# 05 — Palantir · institutional gravity without noise

Fetched 2026-12-13, `curl -sSL --compressed` with a desktop Chrome UA.
HTML is a **JS-only shell**: `__NEXT_DATA__` (477,596 B raw / 61,748 B gzip) contains the
entire Contentful page model, but `<body>` renders **1,490 B** of markup — a `.pageContainer`
holding an SVG logo with `aria-label="Loading"`. Every section below the fold is client-rendered.
So structure comes from `__NEXT_DATA__` + the component CSS, and motion from CSS/JS chunks
(numbers marked *est.* are CSS-derived, not screenshotted — no browser on this host).

Stack: Next.js pages-router (`__NEXT_DATA__`, `__N_SSG`), React 18.3.1, **GSAP 3.7.0 core bundled
inline** (`_app-97680220…js`, 88,840 B / 34,054 B gzip) + `react-infinite-scroll-component`.
No ScrollTrigger, no three/WebGL, no Lottie/Rive/`.glb`, no `mp4`/`webm`, no canvas, no
`scroll-timeline`, no `matchMedia`. CSS chunks: 3 in `<head>` + 2 lazy (see §Perf).

## Personality verdict

This is a **case file, not a brochure**. The personality is administered by a licensed
neo-grotesque ("Alliance No.1" text / "Alliance No.2" display, `ss04` stylistic set on the H1),
an ink that is almost black (#1e2124) on paper white (#fff), one muted sage accent (#2b5945)
instead of a brand colour, 1px rules, 10px uppercase tabular captions, and a single 140px
headline per viewport. Motion is rationed to the point of austerity: **5 keyframes in the whole
home chunk, 3 of them the same CRT-flicker motif**, one infinite animation (a 2px arrow nudge),
one route curtain, and *zero* scroll-driven effects. Where a tier-one site would parallax, Palantir
hard-cuts: a grey rotated sheet wipes the viewport over 0.3 s and the page under it is simply
already there. The seriousness is earned by *subtraction and scale* — one number-size jump
(34 → 72 → 100 → 140px), full-bleed product stills at 80vh, and no easing curves fancier than
`sine.out` / `easeIn` / one `cubic-bezier(.65,0,.35,1)`. Its one flourish is a deliberate glitch:
text that flickers like a terminal on power-up and headlines that invert through
`mix-blend-mode:difference` as they enter.

## Structure above the fold

| # | Band (data order in `page.fields.blocks`) | Copy | Media |
|---|---|---|---|
| 0 | sticky pill header (`headerBgWrapper`, `position:sticky;top:0;z-index:500`) over a 70px `backdrop-filter:blur(10px)` plate | nav only | — |
| 1 | `hero` block, H1 **"Get AI Into Operations"**, `heroGrid{padding-block:40px}`, `heroTitle` 140px | 7 words | — |
| 2 | CTA **"Explore AIP Now"** → `https://aip.palantir.com/` (`openInNewTab:false`) | 4 words | — |
| 3 | `heroMedia{height:80vh}` + `heroImage{height:100%;object-fit:cover}`, 5050×2884 plate | — | 1 PNG / 1.17 MB published |

Exact `<h1>`: `Get AI Into Operations`. Hero sub-copy: none — the hero block carries
`headingText` + `cta` only (`subheadingText` is absent from the CMS entry).
First interaction offered: the AIP Now CTA (no nav hover, no scroll cue, no autoplay video).
Fold budget *est.* at 1440×900: 86px header + ~280px H1 (140px × 2 lines) + 40px grid padding →
the 80vh image enters at y≈410 and the fold is **~54% product still, ~11 words of copy**.
Below-fold order: `Platforms` (4 `feature` rows, each `↳ AIP` / `↳  Foundry` / `↳ Gotham` /
`↳ Apollo`) → `Category-Defining Technology` (3 analyst quote paragraphs) → `AIP Bootcamps`
(video + CTA) → `What Makes Palantir Platforms Powerful` (4 `multiCard` cards, headings
`—— A` … `—— D`) → `Request a Demo` ("Now in over 50 sectors and industries worldwide.").
Sections 1, 4, 5 set `useNumbering:true` → numbered earmarks. Defect found in the CMS data:
the Apollo feature is authored with `semantics:"h1"`, so the document carries **two h1s**.

## Tokens

`:root` verbatim (trimmed to the load-bearing lines):

```
--body-color:#fff; --body-color-medium:#f3f3f3; --body-color-light:#f9f9f9;
--text-color:#1e2124; --text-color-medium:#636363; --text-color-light:#767676;
--accent-color:#2b5945; --accent10-color:rgba(43,89,69,.1); --accent05-opaque-color:#f4f7f6;
--border-color:currentColor; --hover-opacity:0.33; --error-color:#ff4136;
--max-width:80rem; --grid:repeat(12,minmax(10px,1fr)); --gutter:0.5555555556rem;
--section-v-spacing:3.3333333333rem; --h-contain:max(calc((100% - var(--max-width)) / 2),var(--h-spacing));
```

`html{font-size:1.125em}` → **root = 18px**, and every token is a multiple of 10px
(`0.5555555556rem = 10px`, `5.5555555556rem = 100px`). `--max-width:80rem = 1440px` exactly —
at a 1440 viewport the content is edge-to-edge minus `--h-spacing`. Dark theme flips the same
variables (`--body-color:#1e2124; --text-color:#fff; --accent-color:#4e8af7`); the home page
ships `backgroundColor:"light"`.

| Token | 0–560px | ≥560px | ≥960px | line / tracking |
|---|---|---|---|---|
| `--details-captions` | 10px | 10px | 10px | 1.6 / .05em, uppercase, `font-variant-numeric:slashed-zero` |
| `--body-100` | 16px | 16px | 16px | 1.4286 |
| `--body-200` | 18px | 18px | 18px | 1.3889 |
| `--body-300` | 18px | 20px | 20px | 1.3 |
| `--body-400` | 20px | 20px | **34px** | 1.1765 |
| `--headline-100` | 34px | 40px | **50px** | 1 / −.02em |
| `--headline-200` | 34px | 34px | **72px** | 1.1944 / −.02em |
| `--headline-300` | 34px | 50px | **100px** | 1.15 / −.02em |
| `.heroTitle` | 42px | 96px | **140px** | 1 / −.015em |
| `.heroBody` | 24px | 36px | 46px | 1.1, `max-width:650px` |

**No `clamp()` anywhere in 862,911 B of CSS (0 occurrences), no `vw` sizing on the home page.**
The scale is three hard steps at `35em` / `60em` (`47.5em` / `75em` for the hero), i.e. breakpoint
jumps, not fluid type. Only `font-size:min(180px,10.5vw)` exists, on the `/industry-dominance` page.

| Rhythm | Value |
|---|---|
| `--gutter` | 10px → 15px → 30px |
| `--h-spacing` | 20px → 30px |
| `--section-v-spacing` | 60px → 80px → **100px** |
| `--spacing-tiny/xs/s/m/l` | 3 / 10 / 20 / 2×gutter / 4×gutter |
| radii | 2px (tag), 8px (`videoMinimal`), 10px (header pill), .33em (code) |
| shadow | exactly one: `box-shadow:0 2px 10px rgba(0,0,0,.1)` on the header pill. No glow, no grain. |
| gradients | **0** in the home chunk; 28 in the 754 KB system bundle (`linear-gradient` masks on product-art stacks) |

## Motion inventory

5 `@keyframes` + 3 `animation:` declarations in the home CSS chunk (`c5b1283f…`, 42,440 B);
0 `animation-timeline`, 0 `scroll-timeline`, 0 `view-timeline`, 0 `will-change` in that chunk.

| Element | Property | Duration | Easing (exact) | Trigger | Communicates | Quote |
|---|---|---|---|---|---|---|
| Hero H1, per `<span class=word>` *(16vqtz9 variant)* | `clip-path` + `translateY` | .5s | `forwards`, default `ease` | load | headline rises out of a mask, word-grouped | `animation:popUp__16vqtz9 .5s forwards;clip-path:inset(0 0 100% 0);transform:translateY(100%)` → `@keyframes popUp{to{clip-path:inset(0);transform:translateY(0)}}` |
| words 1–3 / 4–7 | delay | .2s / .5s | — | load | two-beat stagger, no per-word cascade | `:nth-child(1..3){animation-delay:.2s}` … `:nth-child(4..7){animation-delay:.5s}` |
| Hero H1 words | `mix-blend-mode` | — | — | static | type inverts against the media beneath | `mix-blend-mode:difference;z-index:2` |
| Hero sub-line | `opacity` steps | 2s | linear (`forwards`) | load, delay 1s | CRT power-on | `animation:flicker-temp__16vqtz9 2s forwards;animation-delay:1s` |
| Scroll arrow | `opacity` steps + `translate3d` | 2s + 1s | linear | load + **infinite** | "this page continues" | `animation:flicker-temp 2s forwards,bounce 1s linear infinite;animation-delay:1s` |
| In-page nav item | `transform` | .2s | — | hover / `.isScrolling` | numbered rail collapses to a column | `transform:translate(calc(var(--item-index) * 3px),calc((var(--sections-length) - var(--item-index) - 1) * 100%));transition:transform .2s` → `:hover …{transform:translate(0)}` |
| In-page nav title | `opacity` steps | 2s / .3s | — | hover / scroll | flickering label, then steady | `animation-name:flicker-temp__10yze31` / `flicker-stay-on__10yze31` |
| Route curtain | `translate()` + `rotate()` via `--gray-wipe-x` / `--rotate` | .3s + .2s | `sineOut`, `easeIn` | navigation | sheet sweeps off the new page | `m.to(h,{"--gray-wipe-x":"-50%",ease:"sineOut",duration:.3})` / `m.to(h,{"--rotate":"0deg",ease:"easeIn",duration:.2},"-=0.2")` |
| Logo strobe | `opacity` | 0 / .1 / .1 / .1 / 0 s | `steps(1)` timeline | navigation | mechanical, non-organic load | `e0.to(opacity:0)` → `.8` → `.2` → `1` → `0` each `.1` |
| Section heading / feature row | `opacity` (default) | — | — | hydrate | hidden until JS runs | `[data-animation=header]{opacity:0}`, `feature [data-animation=feature]{opacity:0}` |
| Link / card hover | `opacity .25s ease-in-out`, `transform .25s ease-in-out`, `color .25s` | .25s | `ease-in-out` | hover | the only house transition | 142 `ease-in-out`, 68 `ease-out`, 41 `transition:all` across the two home chunks |
| Global | `prefers-reduced-motion` | .01ms | — | OS | one blunt kill-switch | see §Reduced motion |

Signature curves, all of them: `cubic-bezier(.65,0,.35,1)` (hero/feature reveals, 3×),
`cubic-bezier(.4,0,.2,1)` (arrow bounce), `cubic-bezier(.23,1,.32,1)` (5×, in the system bundle),
`cubic-bezier(.16,1,.3,1)` (one slide-in). 488 transition declarations: **113 `opacity`,
112 `transform`, 68 `color`, 41 `all`, 37 `background-color`, 32 `stroke-dashoffset`,
14 `clip-path`** — only 19 touch a layout property.

## Load + scroll choreography

Timeline from `_app` (GSAP 3.7.0, `r.ZP.timeline({paused:!0,autoRemoveChildren:!1})`):

| t (s) | Phase | Code |
|---|---|---|
| 0 | fixed `pageShapeGray` (200vw×200vh, #767676) parked at `translate(-110%) rotate(28deg)`, origin `50% -150%` | `--gray-wipe-x:-110%;--rotate:28deg` |
| 0 → .30 | sheet sweeps to −50% | `to(…{"--gray-wipe-x":"-50%",ease:"sineOut",duration:.3})` |
| .10 → .30 | sheet counter-rotates 28° → 0° | `to(…{"--rotate":"0deg",ease:"easeIn",duration:.2},"-=0.2")` |
| .10 → .40 | logo strobes (4 × .1s steps) | `m.call(o,[logo],"-=0.2")` |
| .40 → .65 | hold (nothing on screen changes) | `m.call(a,void 0,"+=0.25")` |
| .65 → 1.15 | exit wipe 5% → 60%, rotate 6° → 0° | `to({"--gray-wipe-x":"60%",…duration:.4})`, `to({"--rotate":"0deg",…duration:.3},"-=0.2")` |
| 1.45 | `window.scrollTo({top:0,left:0})` | `m.call(s,void 0,"+=0.30")` |
| reset | vars back to −110% / 28deg | `set(h,{"--gray-wipe-x":"-110%"}); set(h,{"--rotate":"28deg"})` |

**≈1.15 s of curtain, 1.45 s until scroll is restored.** Nothing on the page is staggered
against the curtain: block content hydrates while the sheet is still covering it, so what you
see at 1.5 s is already-final content plus the hero word pop (completes at 1.0 s).

Hero-variant caveat: the 42,440 B home chunk carries **two** hero layouts — `hero__14lk4zw`
(image: 140px title + 80vh media + `padding-block:40px`, **no entrance animation**) and
`hero__16vqtz9` (full-bleed video: 100vh, fixed media frame, word-split pop). The home hero's
CMS asset is a still PNG, so I attribute 14lk4zw to the fold and 16vqtz9 to the `fullBleedHero`
component used elsewhere; the word-split rows in §Motion belong to 16vqtz9 and are not confirmed
on `/` (selector attribution from CSS + CMS block types, not a rendered screenshot).

Scroll choreography — **none**. Measured, not assumed: `scroll-timeline` 0, `view-timeline` 0,
`animation-timeline` 0, `currentTime` assignments 0 (nothing scrubs video), `position:sticky`
only on the header wrapper and a search bar, and the single `addEventListener("scroll")` in the
whole bundle belongs to `react-infinite-scroll-component` on listing pages. The nearest thing to
scroll theatre is native: at `<47.5em` the multicard row becomes a full-bleed snap carousel with
no JS — `scroll-snap-type:x mandatory; transform:translateX(-50%); width:100vw`, cards
`flex:0 0 100%; scroll-snap-align:start`.

## Micro-interactions

| Interaction | Mechanic | Quote |
|---|---|---|
| Nav rail (numbered sections) | items fanned 3px apart, collapse on hover/scroll, numbers appear | `--item-index` offsets above; `.inPageNav{bottom:0;position:fixed;mix-blend-mode:difference}` |
| Header | frosted pill that floats over the hero and inverts over dark media | `backdrop-filter:blur(10px);background-color:hsla(0,0%,67%,.1);border-radius:10px;opacity:.9` |
| Link arrows | 3px diagonal nudge + colour lift on hover | `.resultTitleIcon{transition:transform .25s ease-in-out}` → `:hover{transform:translate(3px,-3px)}` |
| Video block | no inline playback: poster + `▶` label with a 68px rule, then a Vimeo iframe | `.play span:before{height:1px;width:3.7777777778rem}`; `:hover .play{opacity:.65}` |
| Images as buttons | 0.95 → 0.9 opacity press affordance | `.imageButton:hover .image{opacity:.9}` |
| Drawer / modal | slide from `right:-100%` / fade, .25s | `transition:right .25s ease-in-out`, `transition:opacity .25s ease-in-out` |
| List bullets | `↳` as generated content, not text | `ul>li:before{content:"↳";padding-right:.5em;position:absolute;right:100%}` |
| Copy / counters / odometers / tabs | **none on this page** — no clipboard, no numeric tween, no skeleton | — |

## Background liveliness

**Zero layers.** One flat `--body-color` fill, one optional 80vh image, one 10px-blur header
plate, and the `#767676` page-shape sheet that only exists during navigation. No canvas,
no WebGL (`getContext` 0 occurrences in 1,083,976 B of JS), no noise/grain texture, no
gradient mesh, no particle field, no video loop, no lit borders. `mix-blend-mode` is the entire
"lighting" budget: 2 uses in the home chunk (H1 words, fixed nav) + 1 in the system bundle.
Reduced-motion path exists but is one global rule (§below), and it does **not** reach GSAP.

## Reduced motion + perf

Verbatim, the only `prefers-reduced-motion` block in 862,911 B:

```css
@media (prefers-reduced-motion:reduce){*{animation-duration:.01ms!important;animation-iteration-count:1!important;scroll-behavior:auto!important;transition-duration:.01ms!important}}
```

Holes this leaves, measurable: it zeroes *durations* but not `animation-delay`, so the
`.word:nth-child(n){animation-delay:.2s}` / `{…:.5s}` rules still hold the hero words at a
`clip-path:inset(0 0 100% 0)` + `translateY(100%)` state for half a second; and it cannot touch
the GSAP timeline, which animates inline CSS custom properties (`matchMedia` and
`gsap.matchMedia` are absent from the bundle, 0 occurrences). A reduced-motion user still gets
the full 1.45 s curtain and strobe.

| Asset | Raw | Gzip |
|---|---|---|
| `1b0741666c6146fe.css` (design tokens, in `<head>`) | 38,294 | 5,267 |
| `3dae97d9d8c3b591.css` (app shell, in `<head>`) | 17,234 | 3,621 |
| `b844e28faff7b08e.css` (page shell, in `<head>`) | 10,931 | 1,885 |
| `c5b1283f51024de0.css` (home block CSS, lazy: chunk 2218) | 42,440 | 6,197 |
| `5d8c406c2b58524c.css` (**design system, lazy: chunk 2405**) | **754,012** | **105,652** |
| **CSS total shipped on `/`** | **862,911** | **122,622** |
| JS, 16 chunks (polyfills→page) | 1,083,976 | 315,740 |
| HTML | 477,596 | 61,748 |
| Fonts, 4 × woff2 (`AllianceNo1-Regular` 45,531 / `No1-Bold` 46,478 / `No2-Regular` 46,635 / `No2-Bold` 48,498) | ~187,142 | — |

Facts behind those numbers: 7,756 rules and **1,453 `@media` blocks** in one 754 KB chunk;
**no Brotli** (Accept-Encoding: br returns the uncompressed byte count); `Cache-Control:
max-age=3600` on the font files but not on CSS; 8 `@font-face` with `font-display:swap` and
**no `rel=preload` for any font** — the only preloads are the 3 CSS files. The same component
CSS is compiled into **7 separate page chunks** (`14lk4zw` hero rules appear in 7 files,
16–42 KB each), so each navigation re-downloads a near-copy of the hero/heading/feature styles
against a 1-hour cache. Animating layout: 19 of 488 transition declarations
(`padding-top`, `margin-right`, `height`, `max-height`), plus 41 `transition:all`.
The route curtain is `transform`-only in CSS terms, but GSAP rewrites a **custom property**
30–60×/s on a `200vw × 200vh` fixed element → style recalc + a very large repaint region,
not a compositor-only animation.

## Steal these 6

1. **`flicker-temp` power-on** — `@keyframes{0%{opacity:1}2%{opacity:1}3%{opacity:.1}5%{opacity:.1}
   6%{opacity:1}8%{opacity:1}9%{opacity:.1}11%{opacity:.1}12%{opacity:1}16%…
   to{opacity:1}}`, 2s, delay 1s. **Place:** the "152 providers · 4,500 endpoints" line under our
   hero H1, one run on load, delay 600ms — it reads as a terminal printing the count, costs ~10
   lines of CSS and 0 KB of JS.
2. **Masked word-lift** — `clip-path:inset(0 0 100% 0)` + `translateY(100%)` → `inset(0)` +
   `translateY(0)`, .5s, two delay groups (.2s / .5s). **Place:** the hero H1 "4,500 MCP
   endpoints" — split into ≤7 `<span>`s at build time in `app.js`; initial state must be
   *visible* and only clip when `body.js` is set, so no-JS still shows the headline.
3. **The 3px fan** — `transform:translate(calc(var(--item-index) * 3px),
   calc((var(--sections-length) - var(--item-index) - 1) * 100%))` collapsing to `translate(0)`
   on hover/scroll, `transition:transform .2s`. **Place:** a fixed bottom-left rail of our six
   home sections (Providers / Endpoints / Categories / Pricing / Docs / Key), each item one 32px
   row, `mix-blend-mode:difference` so it survives our parchment.
4. **Sheet-wipe route transition** — two CSS vars on one fixed div
   (`--wipe-x`, `--rotate`, 200vw×200vh, `transform:translate(var(--wipe-x)) rotate(var(--rotate))`),
   0.3 s `sineOut` out, 0.4 s in, 0.25 s hold. **Place:** navigating market → provider detail;
   tint it to parchment #f3efe5 so the wipe reads as a turning page, and keep total ≤700ms
   (Palantir's 1.45 s is too slow for a catalog).
5. **`mix-blend-mode:difference` type over media** — 1 line, no GPU cost on SwiftShader.
   **Place:** the catalog provider-name cell when a row is hovered and its logo/colour block sits
   behind the text; also on the sticky section rail (3).
6. **10px tabular caption chrome** — `font-size:.5556rem;letter-spacing:.05em;line-height:1.6;
   text-transform:uppercase;font-variant-numeric:slashed-zero` + `font-feature-settings:"tnum"
   on,"lnum" on,"liga" off,"zero"`. **Place:** the right-hand meta column of every catalog row
   ("VERIFIED 2026-12-13 · TOOL 41 · SSE") and the `↳` bullet for nested endpoint lists.

## Do not copy, 3

1. **The 754 KB design-system chunk and 7 near-duplicate per-page bundles.** 862,911 B of CSS
   (122.6 KB gzip, 1,453 media queries) to run 5 keyframes and 2 blend modes. Our whole CSS
   budget is 60 KB gzip; Palantir spends 2× that on one lazily-imported file, and re-ships a
   16–42 KB copy of the hero rules per route.
2. **`opacity:0` as the resting state of content** (`[data-animation=header]`,
   `[data-animation=feature]`) and a body that is *only* a loading logo until ~1.2 MB of JS
   executes. If their JS fails the page is a grey sheet — no text, no h1, no links. Our home page
   must render the catalog with `app.js` blocked; motion is an enhancement, never the gate.
3. **The 1.45 s curtain that owns the scroll position.** `window.scrollTo({top:0,left:0})` is
   called *inside* the timeline via `m.call(s,…)`, so any early scroll is discarded, and the
   reduced-motion query cannot cancel it. Keep a wipe if you like the idea — but cap it at
   ~400 ms, run it on `transform` with a plain CSS transition (no GSAP), skip it when
   `prefers-reduced-motion`, and never call `scrollTo` from it.

*Unmeasured:* the block-library JS chunk (both candidate hashes returned the SPA fallback), so the
exact GSAP tween for `[data-animation=feature]` reveals and the real width/`srcset` params
Contentful serves are unknown — media bytes are the published originals plus a measured
`?fm=webp&w=1440&q=75` transcode (1,165,455 → 19,382 B, my params, not theirs).
