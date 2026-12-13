# 07 — Stripe + Anthropic: the restraint benchmark

Fetched 2026-12-13. `stripe.com/en-us` (201,672 B HTML), `www.anthropic.com` (27,911 B HTML). 5 Stripe CSS + 73 JS chunks; 14 Anthropic CSS + 37 JS chunks + `/fx/podcast/engine.js` (24,278 B) + `sky.webp`. Every value below is quoted from those files; nothing is inferred from a screenshot.

---

## Personality verdict

Stripe says *we are the instrument the money moves through*: a single 3D ribbon of ~450 hairlines, coloured by a 480×480 palette image and rendered at a deliberately throttled 30 fps, sits **behind** a duplicated `<h1>` so the headline is permanently underwater in its own gradient; the rest of the page is 300-weight type, 4 px radii and 6 %-alpha blue shadows, and the home page's 598 KB of CSS carries 17 `animation:` declarations in total — motion is a budgeted commodity, never a garnish. Anthropic says *we are a research institute that can afford patience*: a warm 21-step ivory ramp (#faf9f5 → #141413, no neutral grey anywhere), a custom serif at 400, one interactive canvas that draws a perspective tunnel **20 times a second and then stops requesting frames**, and hover feedback that only changes colour. Both are expensive because they are *slow and quiet*; neither has a single scrolling marquee of features, a cursor follower, or a parallax section above the fold.

---

## The restraint grammar — 6 rules

| # | Rule | Evidence (verbatim) | Why it reads expensive |
|---|---|---|---|
| 1 | **Motion is opt-in, not opted-out** | Stripe: 74 `@media (prefers-reduced-motion:no-preference)` wrappers vs 17 `:reduce`. The static state is the *default* CSS; motion is added inside a media query. Anthropic gates even harder: `@media (prefers-reduced-motion:no-preference) and (scripting:enabled)` | Every animation is a gift that can be withdrawn without leaving an empty box. No "we animate then undo it" hacks |
| 2 | **One moving thing per screen** | Stripe hero: one canvas, one ticker, one marquee. Whole site: 21 `@keyframes`, 17 `animation:` | Scarcity is the signal. Two things moving = decoration; one thing moving = a system |
| 3 | **Weight comes from ink, not bold** | Stripe `--hds-font-weight-normal:300; --hds-font-weight-bold:400`. Anthropic display at 600 max, body at 400 | Thick type is cheap volume; thin type at scale is expensive restraint |
| 4 | **Easing is a house dialect** | Stripe `cubic-bezier(.25,1,.5,1)` ×44 (of 91 bezier uses). Anthropic `transition:color .2s ease-out` ×24 | One curve everywhere reads as a material, not a collection of effects |
| 5 | **Durations are short and identical** | Stripe `.3s` on bg/colour/outline/arrow; 325 ms digit rolls. Anthropic `.15s`–`.3s` for UI, `1.1s` only for theme crossfade | Nothing takes 800 ms to say 200 ms of information |
| 6 | **Every motion has a still** | Stripe `wave-fallback-desktop-1x.webp` (33,544 B) preloaded `fetchpriority=high`, cross-faded out `.25s linear` after first draw; Anthropic `--grow:1` under `:reduce` | The still is designed, not a degraded state. That is the whole trick |

---

## Structure above the fold (1440×900)

| | Stripe | Anthropic |
|---|---|---|
| 1 | `header` nav, 76 px (`--navigation-height:76px`) | `header` nav 84 px (`--header-nav-height:84px`), `position:sticky` |
| 2 | Eyebrow ticker — `Global GDP running on Stripe:` + 8-decimal percentage, `aria-hidden="true"` | `<h1 class="LOCOdG_text">`, 48 px serif 400 / lh 125 % / ls −.01em, `max-width` unset, grid `1/-1` |
| 3 | `<h1>` ×2 (background + foreground blend copy) | `section` 2 — "Inside Anthropic" podcast **takeover**: canvas, `min-height:max(680px, min(90svh, 56.25cqi, …))` |
| 4 | CTA pair: `Start now` primary + `Sign up with Google` secondary | — (no CTA in the fold; first button is nav `Try Claude`) |
| 5 | Logo marquee starts y≈688 (`76 + min(68svh,826px)=612`) | Card art occupies y≈420→1207 (estimated from 84 px header, `--page-top-spacer`, and the card's `min-height` — not measured in a browser) |
| **First 40 words of hero** | "Financial infrastructure to grow your revenue. Accept payments, offer financial services and implement custom revenue models – from your first transaction to your billionth." (24 words, ends) | "AI research and products that put safety at the frontier. AI will have a vast impact on the world. Anthropic is a public benefit corporation dedicated to securing its benefits and mitigating its risks." (32 words, ends) |
| **First interaction** | `Start now` → `dashboard.stripe.com/register` | nav `Try Claude` (top right); in-page CTA is below the fold |
| **Product evidence vs copy** | 0 px of product UI. 100 % copy + abstract canvas + ~210 px of customer logos. Social proof, not product | 0 px of product UI, 0 px of catalogue. 100 % positioning + editorial art |

**Read for Openoid:** both put *zero product* above y=700 and spend 600–800 px on one sentence. We cannot copy that — our contract is first catalogue row above y=700. The translatable move is the *order*: mark → one sentence → **live instrument** (their ticker/their tunnel = our table), not mark → sentence → another sentence.

---

## Tokens

### Stripe

| Token | Value |
|---|---|
| Font | `--hds-font-family:"sohne-var","SF Pro Display",sans-serif`; code `"SourceCodePro"`. **2 woff2 total: 58,852 B + 11,880 B** |
| Weights | `normal:300`, `bold:400` (bold is 400 — there is no 500/600/700 on the homepage) |
| Type scale | `--hds-font-heading-xl-size:3rem` / `2.125rem` / `1.75rem`; `text-xs:.75rem`; hero is *viewport-height* driven: `--lang-font-flex:6lvh` inside `font-size:max(min(6lvh,48px),34px)` |
| Hero measure | `max-width:32ch` (title), `line-height:1.03` |
| Colour | brand `#635bff`; accent stops `#bdb4ff / #643afd / #533afd`; hero blend `rgba(0,14,255,.5)` + `#2d2564`; fallback tint `#ddd600` |
| Radii | `2 / 4 / 6 / 16 / 32 / 99999px` |
| Shadow | always blue-tinted, always low alpha: `0 20px 80px -16px rgba(0,55,112,.14)`, `0 2px 10px rgba(0,55,112,.06)` |
| Spacing | 8 / 16 / 32 / 36 / 64 / 72 / 88 px |
| Layout | `--hds-space-layout-content-maxWidth:1264px`; 12-col grid with content inset to columns 2..−2 |
| Ease | `cubic-bezier(.25,1,.5,1)` (UI, ×44), `cubic-bezier(.16,1,.3,1)` (cards/1 s), `cubic-bezier(.4,0,.2,1)` (menu/left), `cubic-bezier(.33,1,.68,1)` (digits) |

### Anthropic

| Token | Value |
|---|---|
| Font | `--anthropic-sans / --anthropic-serif / --anthropic-mono`, all custom, `font-feature-settings:"pnum" on,"lnum" on,"liga" on`. **6 preloaded woff2 = 727,128 B** |
| Palette | warm ramp only: `#faf9f5` `#f5f4ed` `#f0eee6` `#e8e6dc` `#dedcd1` `#d1cfc5` `#c2c0b6` `#b0aea5` `#87867f` `#5e5d59` `#3d3d3a` `#262624` `#1a1918` `#141413`; accents `#d97757` clay, `#e3dacc` oat, `#788c5d` olive |
| Type scale | `--display-2:64px` (desktop), `--display-1:72px`, `--headline-1:52px`, `--body-1:20px`, `--body-3:15px`, `--micro:10px`; 567 / 992 / 1024 px breakpoints |
| Heading | `.tOQyXa_display-2`: `font-size:clamp(40px,…,71px); line-height:1.12; font-weight:600` |
| H1 | 48 px serif 400, lead inside it sans 600, `letter-spacing:-.01em`, `text-wrap:pretty` |
| Radius | `8 / 12 / 16 / 24 / 1000` px; card rest radius = `--radius-xs` (8 px) growing to 0 |
| Shadow | 45 `box-shadow` uses site-wide, homepage cards use **none** — separation via `#dedcd1` hairlines |
| Spacing | `--sp-*` 2→200 px, `--section-spacer-lg:96px`, `--page-margins:64px`, `--container-max-width:1400px` |
| Ease | `--ease:cubic-bezier(.65,0,.35,1)`, `--ease-out-quart:cubic-bezier(.165,.84,.44,1)`, `--ease-in-rise:cubic-bezier(.16,1,.3,1)`, `--ease-in-out-expo:cubic-bezier(1,0,0,1)` |

**Ours for comparison:** parchment `#f3efe5` / ink `#161a21` / ultramarine `#223f8a`, mono tabular, 0 external fonts, 60 KB gzip CSS. Their warm ramp is the closest published cousin to our parchment — use it as the *authority* that one hue family plus a 20-step lightness ladder is enough.

---

## Motion inventory

### Stripe

| Element | Property | Duration | Easing | Trigger | Communicates | Quote |
|---|---|---|---|---|---|---|
| Hero ribbon | shader `u_time`; 400×400 plane, 128×256 segments (65,536 tris); line fields `u_lineAmount/u_lineThickness/u_lineDerivativePower` | continuous, clock ramps 0→1 over ~62 frames | `simplexNoise` + `rotationMatrix` twist, `u_speed:4e-5` | load + idle + `mousemove` | "money moving at scale"; depth without a scene | `{u_speed:{value:4e-5},u_displaceAmount:{value:6.051},u_twistFrequencyZ:{value:-.58},u_glowAmount:{value:1.98},u_lineAmount:{value:1}}` |
| Hero still | `opacity` | `.25s` | `linear` | first canvas draw | hand-off still→live | `.single-wave__static{transition:opacity .25s linear}` / `.single-wave--drawn .single-wave__static{opacity:0}` |
| GDP ticker digits | `transform:translateY(±100%)` | `325ms`, `delay:50ms × i` | `cubic-bezier(0.33,1,0.68,1)` | interval, direction = value up/down | a number that is *currently* true | `{duration:325,delay:50*a,easing:Z,fill:"both"}` |
| Ticker mask | `mask-image` | static | — | — | fades digits at the roll seam | `mask-image:linear-gradient(180deg,#000,#fff 20%,#fff 80%,#000)` |
| Logo marquee | `translateX` | continuous | linear, friction `k=0.9` per 16.67 ms | rAF + wheel + drag | a market, not a slideshow | `$.current-=e*c` with `let e=w?0:.03` (30 px/s) |
| Buttons / links | `background-color,color,outline-color,border` | `.3s` | `cubic-bezier(.25,1,.5,1)` | hover | surface availability | `transition:background-color .3s cubic-bezier(.25,1,.5,1),color .3s …` |
| Link arrow | `transform` on `.arrow-group`, `opacity` on `.shaft` | `.3s` | `cubic-bezier(.25,1,.5,1)` | hover/focus | direction of travel | `@keyframes nav-hover-arrow-in{0%{opacity:0;transform:translateX(-3px)}to{opacity:1;transform:translateX(0)}}` |
| Bento card | `translateY(8px→0)`, `clip-path`, gradient border `transform` | `1s` (border), `var(--card-duration)` | `cubic-bezier(.16,1,.3,1)` | hover/focus-visible, `pointer:fine` only | "this tile is a door" | `transform:translateY(8px);transition:transform var(--gradient-border-card-duration) var(--gradient-border-card-ease)` |
| Stats tabs | `left`, `background` | `.4s` | `cubic-bezier(.4,0,.2,1)` | click | selection | `transition:left .4s cubic-bezier(.4,0,.2,1),background .4s …` ⚠ layout prop |
| Nav popup | `clip-path,max-height,opacity,transform,height` | `.2s / .3s` | `var(--navigation-easing)` | hover intent + `.1s` delay | menu depth | `transition-duration:.2s,.2s,.3s,.3s,.3s,.3s` ⚠ `height`/`max-height` |
| Scroll detect | custom prop `--can-scroll` | continuous | linear | `animation-timeline:scroll(inline self)` | edge fade without JS | `@keyframes detect-scroll{0%,to{--can-scroll: }}` |

### Anthropic

| Element | Property | Duration | Ease | Trigger | Communicates | Quote |
|---|---|---|---|---|---|---|
| Takeover card | `clip-path:inset(...)` from `--scroll-grow` | scroll-mapped | Motion spring `{stiffness:120,damping:30,restDelta:.001}` | scroll, sentinel `topEnters` | a card that becomes the page | `clip-path:inset(0 calc(var(--grid-margin)*(1 - var(--grow))) calc(var(--rest-block)*(1 - var(--grow))) round calc(...))` |
| Takeover canvas | repaint at 20 drawings/s, each held | `RATE=20`, `MAX_STEP=1/30` | step-held (no interpolation), frame budget | visible + moving | hand-drawn animation, not video | `const RATE = 20;` `const hold = 1 / RATE;` |
| Canvas intro | grid ruled → tunnel falls → card slides/rises | `2.6s / 1.74s / 0.725s / 1.7s` | `smoothstep`, `glide(p=…)` | first in-view | construction as a narrative | `const RULED = 2.6; const FALL = 1.74; const SLIDE = 0.725; const RISE = 1.7;` |
| Sky photo | `opacity` | `1.4s` | `ease-in-out` | image loaded | swap placeholder→photo | `.xWQOXW_sky{opacity:0;transition:opacity 1.4s ease-in-out}` |
| Header | `transform:translateY(-100%)` | `var(--nav-chrome-duration)` | `ease` | scroll direction / focus | "the page, not the chrome" | `.UTJ3Tq_root[data-hidden=true]{transform:translateY(-100%)}` |
| Header theme | `background-color,color` | `1.1s` | `ease` | section theme change | section boundaries | `transition:transform var(--nav-chrome-duration) ease,background-color 1.1s ease,color 1.1s ease` |
| News card | `color` only | `.2s` | `ease-out` | hover of the sibling title | focus without movement | `article.nUeDbq_article :is(.nUeDbq_metaTitle,.nUeDbq_metaDescription){transition:color .2s ease-out}` |
| Dropdown/menus | `opacity,transform` | `.15s–.3s` | `ease-out` / `var(--ease)` | hover/focus | — | `transition:transform .15s ease-out` |

---

## Load + scroll choreography

**Stripe.** The still WebP is `preload fetchpriority=high` in three responsive variants, so the hero is *complete* at first paint. Hydration loads the WebGL class, builds geometry in a worker (`waveGeometry.worker…js`, fallback = synchronous 400×400/128×256 plane), uploads the palette + LUT + blue-noise textures, then:

1. first `render()` → `onFirstDraw()` → parent gets `.single-wave--drawn` → still fades out over `.25s linear`;
2. `introTimeRamp` starts at 0 and `+= .016` **per drawn frame** (cap 1) while shader time is multiplied by it — the whole simulation eases in from frozen over ≈62 frames ≈ 2.1 s @30 fps. "Alive" at ~2.1 s, but never blank before that.

**Anthropic.** h1 ships `style="visibility:hidden"` and is un-hidden by hydration (font-load flash guard). The takeover canvas has no film: `startGrid({intro:true})` rules the grid line-by-line (`ruledBy`: two pens alternate, `late = pen*0.097`, ends eased, `ends = 1.9`), then caves the tunnel (`TUNNEL {depth:22, ring:0.81}`), then slides + rises the card. After the intro, `render()` returns `moving:false` and the rAF chain **stops** — `if (moving && visible) request = requestAnimationFrame(tick); else last = null`. Alive by ≈5 s, then genuinely idle.

**Scroll.** Stripe: no pinned scenes above the fold; scroll is used only for the `squeezy` carousel canvas and the stats section. Anthropic: exactly one scroll scene — the takeover grows from a card (8 px radius, page margins, bottom rest-block) to full-bleed, driven by a spring-smoothed progress from `useScroll` offsets `{scroll:["end end","start 25%"]}` written to `--scroll-grow`, with the canvas timeline keyed to `settle 4–4.5, populate 4.4–8.8, zoom 5.5–8.8, subdivide 7.6–8.9, fill-hold 8.9–9.4, breathe-in 9.4–9.9, expand 9.9–11.6, title 10.7–11.5, final-hold 11.6–12.6`.

---

## Micro-interactions

- **Stripe ticker** is the best idea on either page: 15 `<span>`s per number, outgoing + incoming rows absolutely stacked (`--higher{top:100%}`, `--lower{bottom:100%}`), each digit animated with WAAPI `translateY(±100%)`, `delay:50ms × index`, so one digit change costs ≤1.03 s and reads as a mechanical counter. Direction flips with value (`e>W.current?-1:1`).
- **Stripe arrows**: one `<svg>` with a 13 px shaft rect that sits at `x="-10"`, enter/exit keyframes slide the whole `.arrow-group` 3 px and fade the shaft — the classic "chevron breathes" with no JS.
- **Stripe `:has()` mechanics**: `--hds-hover-active:1` is set by hover/focus and consumed by children, so one hover state drives logo fill, card lift and arrow at once.
- **Anthropic dim-the-siblings**: hovering a card title drops every other text node to `--theme-foreground-quaternary` (`.2s ease-out`) — zero movement, zero shadow. Same trick is used on the h1 itself (`:has([data-lead-control]:hover)`).
- **Anthropic pause control**: the takeover exposes a real button labelled `Pause clouds` toggling `data-state="playing"` — motion as a user-owned preference, not just an OS query.
- **Neither** site uses magnetic cursors, custom cursors, odometer libraries, cursor trails or copy-to-clipboard toasts on the homepage.

---

## Background liveliness

| | Stripe | Anthropic |
|---|---|---|
| Layer count above fold | 3: still/canvas (`z-index:1`) → background `<h1>` → foreground `<h1>` `mix-blend-mode:hard-light` (`z-index:2`) | 2: ivory page (`#faf9f5`) → canvas card (`#f0eee6` ground) |
| Medium | WebGL (three.js `Mesh`/`PlaneGeometry`), one `getContext("webgl")`, **0 canvas 2D for the hero** | Canvas **2D**, hand-written engine, 24,278 B, no library |
| Colour source | `palette-light.webp`, 480×480, **11,524 B** — sampling it gives `#f1f6ff #c5dcfb #fbb225 #fca243 #fc81bc #f64e82 #b89ef6`. Plus `u_lutTexture` + blue noise | `sky.webp`, **880,848 B**, tiled into a perspective grid |
| Grain | post-pass `u_grainAmount:{value:1}` + `u_blurAmount:{value:.02}`, 6 blur samples | none on the homepage (the film-grain `grain.png` 57,389 B + `@keyframes IbKXaW_rest-grain{.9s step-end}` belongs to the media-expanding component, class `IbKXaW` absent from home HTML) |
| Blend | `hero-section__title--foreground{mix-blend-mode:hard-light;color:rgba(0,14,255,.5)}`; eyebrow `mix-blend-mode:multiply`; hairlines `mix-blend-mode:multiply` | none |
| Reduced-motion path | loop paused → no first draw → still never hidden | `--grow:1` + `still.matches` skips intro, draws one final frame |

---

## Reduced motion + perf

**Stripe, verbatim (the pattern that governs the hero):**

```css
@media (prefers-reduced-motion:no-preference){.hds-button{transition:background-color .3s cubic-bezier(.25,1,.5,1),color .3s cubic-bezier(.25,1,.5,1),outline-color .3s cubic-bezier(.25,1,.5,1),border .3s cubic-bezier(.25,1,.5,1)}}
@media (prefers-reduced-motion:no-preference){.hds-icon-hover-arrow .shaft{transition:opacity .3s cubic-bezier(.25,1,.5,1)}.hds-icon-hover-arrow .arrow-group{transition:transform .3s cubic-bezier(.25,1,.5,1)}}
@media (prefers-reduced-motion:reduce){:root{--navigation-duration:0s;--navigation-duration-slow:0s;--navigation-hamburger-duration:0s}}
@media (prefers-reduced-motion:reduce){.stats-section{--stats-section-transition-duration:0s}}
@media (prefers-reduced-motion:reduce){.radar-bento-grid-path-lines{display:none}}
```

**Anthropic, verbatim:**

```css
@media (prefers-reduced-motion:reduce){.xWQOXW_card{--grow:1}}
.xWQOXW_card[data-reduced-motion]{--grow:1}
@media (prefers-reduced-motion:no-preference) and (scripting:enabled){.xWQOXW_sky{opacity:0;transition:opacity 1.4s ease-in-out}.xWQOXW_sky[data-loaded]{opacity:1}}
```

Not quoted in full: the remaining 86 Stripe blocks are all the same shape (`no-preference` wrapper around one transition, or a `reduce` override zeroing a duration/`display:none`-ing a decorative layer), and the remaining 85 Anthropic blocks likewise. Counts are exact: Stripe 74 `no-preference` / 17 `reduce`; Anthropic 86 / 36.

| Metric | Stripe | Anthropic |
|---|---|---|
| CSS | 598,022 B raw / **83,884 B gzip** (5 files) — already 1.4× our whole 60 KB budget | 1,306,240 B raw / **160,771 B gzip** (14 files) |
| JS | 5,498,856 B raw / **1,264,561 B gzip** (73 chunks) | 2,023,583 B raw / **675,726 B gzip** (37 chunks) |
| Fonts | 2 woff2, **70,732 B** | 6 woff2 preloaded, **727,128 B** |
| Images above fold | still WebP 1x **33,544 B**, 2x **93,584 B** (tablet/mobile not measured) + palette **11,524 B** | sky **880,848 B** |
| `@keyframes` | **21** | 28 |
| `animation:` declarations | **17** | 41 |
| `transition:` declarations | 136 | 346 |
| Compositor-only? | yes for hero/digits/marquee/arrow; **no** for `stats-section` (`left`) and nav menu (`height`,`max-height`) | yes for nav/header/hover; **no** for the takeover (`clip-path` — paint, not layout) |
| Frame policy | `dpr = Math.min(devicePixelRatio,2)`; `renderLoop.frameInterval = 2` (30 fps); adaptive: estimates refresh from 12 frames, every 24 frames drops the worst 2, and `if(n>.1*this._estimatedRefreshRate)` raises `_warningLevel` (max 3) → more skipped frames; suspended on `document.hidden`, offscreen, dialog/menu open, reduced motion | `dpr = Math.min(2, devicePixelRatio)`; 20 drawings/s; canvas pixel budget `Math.sqrt(32e5/(W*H))`; stops the rAF chain when nothing moves; `IntersectionObserver` cancels when offscreen |
| Layout thrash | none in the animated path (transform + `clip-path`) | none; `clip-path` on one element |
| Dead weight worth naming | 1.26 MB gzip JS for one blog-scale homepage | 727 KB fonts + 880 KB sky for one canvas |

---

## Steal these 7

1. **Type behind glass (adapted).** Stripe's two-`<h1>` + `mix-blend-mode:hard-light` sandwich, where a canvas between them tints the words. For us: our masthead wordmark stays `#161a21`, and a **second copy** of the masthead sits at `mix-blend-mode:multiply; color:#223f8a` over an ultramarine hairline hatch. Place: the `.bar` / wordmark row above `#q`. Cost: 0 KB, no canvas.
2. **20-drawings-a-second "stamp".** Anthropic's `RATE=20` + held frames + `moving:false → stop`. For us: our endpoint counter (`4,500`) and the "as of HH:MM" line repaint at 8 fps from a `setInterval` that clears itself once the number stops changing. Place: `#meta` (row/endpoint count, right of `#q`) and the footer line `.foot`.
3. **Mechanical digits with a 50 ms stagger.** Stripe's 325 ms / `cubic-bezier(.33,1,.68,1)` / `delay:50ms×i` roll, with the `mask-image` seam. For us: the endpoint total when it changes (after a filter or a live tick). Place: the count in `#meta`. Cost: ~25 lines of JS, no library.
4. **Grow-into-page clip-path.** Anthropic's `inset()` from page margins to full-bleed, radius 8→0, one custom property, `--grow` forced to 1 under reduced motion. For us: the **first catalogue row** on hover/expand opens into a full-bleed "specimen sheet" for that endpoint (its tool schema), starting at the row's exact rect. Place: the first `<tr data-endpoint>` in `#view`, which must stay above y=700 — the row is never moved, only expanded.
5. **Dim-the-siblings hover.** Anthropic's `.2s ease-out` colour-only focus. For us: hovered catalogue row keeps `#161a21`, every other row drops to `#7a7f8a`; the hairline rules stay put. Place: `#view tbody tr` hover/focus-within. Replaces any lift/shadow we were tempted by.
6. **Static-first with a `.25s linear` hand-off.** Stripe preloads a designed still at `fetchpriority=high` and cross-fades it out only after the live layer's first frame. For us: the catalogue ships as a server-rendered `<table>` (that *is* our still) and any live layer fades in over `.25s linear` — never a skeleton, never an empty shell.
7. **Rules that draw themselves.** Anthropic's `ruledBy()` two-pen line ruling (alternating strokes, eased first/last line, 2.6 s). For us: on load, the table's horizontal hairlines draw left-to-right in alternating order via staggered `stroke-dashoffset` on inline SVG, 1.8–3.6 px weights, ~900 ms total, `no-preference` only. Place: `#view thead` rule + first 12 `<tr>` rules.

---

## Do not copy 3

1. **Stripe's WebGL ribbon.** A 65,536-triangle mesh, three textures, a 6-sample blur and grain post-pass, and a self-tuning frame-skip governor — 1.26 MB gzip JS to decorate one headline. On our SwiftShader host it would either crawl or be skipped entirely, and we would have rebuilt the most imitated gradient of the last decade.
2. **Anthropic's font + photo payload.** 727 KB of woff2 and an 880 KB sky for one canvas. Their quietness is *purchased*; ours is required to be 60 KB of CSS with no external assets. Take the warm-ramp discipline, not the bytes.
3. **Stripe's layout-property transitions.** `transition:left .4s` on the stats indicator and `height/max-height .3s` on the nav popup are the two places their own rule breaks. At 30 fps on a low-end machine that is exactly the kind of jank our no-GPU budget cannot absorb; do it with `transform` + `clip-path`, or not at all.
