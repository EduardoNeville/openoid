# 02 — MetaMask (metamask.io)

Fetched 2026-12-13: `curl -sSL --compressed -A 'Mozilla/5.0 … Chrome/131.0'`. Next.js 15 App Router, Contentful CMS, 21 CSS files, 27 JS chunks, zero video.

| Metric | Measured |
|---|---|
| HTML | 436,700 B raw / **69,765 B gzip** (1,388 open tags, 30 `<img>`, 85 inline `<svg>`, 21 `<h2>`) |
| CSS | 21 files, 437,424 B raw / **63,617 B gzip** |
| JS | 27 chunks, 2,083,266 B raw / **607,572 B gzip** (incl. `app/%5Blocale%5D/page-ac3dfb5230af9d2f.js`, 19,685 B) |
| Fonts | 18 `woff2`, 412,284 B total, **0** `<link rel=preload as=font>`, all `font-display:swap` |
| Hero LCP img | AVIF **29,265 B** (`hero-home.png?w=640&q=75&fm=avif` selected by `sizes="(min-width:1025px) 40vw"`) |
| Video | **none** (0 `<video>`, 0 `.mp4/.webm`; the only `webm` hits are `site.webmanifest`) |
| 3D | `/glb/instance-transformed.glb` **503,188 B** + `default.jpg` 123,638 B |
| 3rd party | GTM `GTM-M67JQ84`, Osano CMP, HubSpot forms, LinkedIn pixel |

---

## Personality verdict

MetaMask is a **consumer fintech brand playing at internet-culture warmth**, and every motion decision says "not a bank, not a protocol — a toy that happens to hold your money." The page is light (`#f5f5f5`) while every product screenshot inside it is a dark app UI, so the product reads like a lit object on a bright table. The motion vocabulary is a single overshooting spring (`cubic-bezier(.4,1.35,.5,.97)`, 28 uses) for anything you touch, and a slow expo ease (`cubic-bezier(.19,1,.22,1)`, 21 uses) for anything that arrives — plus a 3D fox that follows the mouse and never leaves. Nothing is scroll-pinned, nothing is scrubbed, no gradient drifts; the liveliness budget all went into one character and one 1.235 s page-load gesture. It is confidence expressed as *snap on contact, glide on arrival*.

---

## Structure above the fold

DOM order: `header` (98 px) → `section.updates-bar` (fixed bottom toast, z 190, desktop only) → `main` → `section.hero` → `section.text-image` → `section.trade-carousel` → `section.earn-cards` → `section.pro-mode` → `section.security-cards` → `section.banner` → `section.disclaimer` → `footer`.

1. `<h1 class="hero_title__B2yKX font-mm-poly-variable">Trade<br>smarter. <br>Earn more.</h1>`
2. Lead: "The self-custodial crypto app where your money is always working while you trade, send, and spend." (16 words)
3. CTA: one button, label `Get MetaMask` — SSR-rendered `disabled` + `button_skeleton__sXNIm`, i.e. it arrives as a **disabled skeleton** and activates on hydration.
4. `hero_visual` (`aria-hidden="true"`): inline SVG panel with `linearGradient` `#C66EF5 → #FA4B00`, masked by `screenshot-mask.svg` (324 B), containing the dark app screenshot at `top:6.354%;left:21.57%;width:68.094%;aspect-ratio:1154/1850`.

**Fold arithmetic at 1440×900** (`html{font-size:10px}`, `--header-desktop:9.8rem`):

| Element | Value |
|---|---|
| h1 | `font-size:18rem` (180 px) × `line-height:82%` × 3 lines = **442.8 px**; `width:55%` |
| Lead | `font-size:2.6rem`, `max-width:65.5rem`, `margin-top:3.9rem` → ~78 px |
| CTA | `height:6.4rem`, `font-size:2.4rem`, `padding-inline:3.4rem`, `margin-top:5rem` |
| Copy block | ≈ 674 px tall (75 % of fold height) but only **655 px wide** |
| Hero visual | `width:84.7rem` × `aspect-ratio:848/798` → 847×798 px, `right:1.2rem`, centred → **676,000 px² = 52 % of the 1440×900 fold** |
| Hero copy, total | **22 words** (3 h1 + 16 lead + 3 CTA). The hero does not contain 40 words. |
| Product evidence vs illustration | 52 % pixels illustration, 8 % copy glyph area. The first *catalog-like* content row (`trade-carousel`, 4 tinted cards) starts at ~y=1000 — below the fold by design. |

Dark-first imagery handling: page bg `#f5f5f5`; product surfaces are `#0a0a0a` screenshots dropped inside a saturated gradient panel, cropped by a CSS mask so the panel takes a bespoke notched shape instead of a rounded rectangle. In the trade carousel the dark UI is instead tinted by per-card inline vars: `--color-primary:#E3FF89;-card-index:0`, `#73A6FF/1`, `#FFC0A5/2`, `#ffffff/3`.

---

## Tokens

**`:root` (abridged, verbatim)** — the whole motion system is 6 declarations:

```css
:root{--motion:1;--motion-speed:0.55s;--motion-speed-slow:0.75s;
  --spring-ease:cubic-bezier(0.4,1.35,0.5,0.97);
  --spring-ease-duration:calc(var(--motion) * 0.5s);}
```

Palette (verbatim): `--general-white:#fff` · `--general-white-off:#f7f9fc` · `--general-gray-off:#f5f5f5` (page bg) · `--general-gray-light:#e9edf6` · `--general-gray:#c8ceda` · `--general-gray-mid:#a1a8b7` · `--general-gray-dark:#393d46` · `--general-black-light:#242628` · `--general-black-mid:#1b1b1b` · `--general-black:#0a0a0a` · `--general-black-pure:#000`
Brand/accents: `--consumer-green-acid:#b9f302` (primary CTA hover) · `--home-rebrand-orange:#fa4b00` · `--consumer-purple:#d075ff` · `--consumer-purple-dark:#3d065f` · `--consumer-blue:#89b0ff` · `--rebrand-light-orange:#ffc0a5` · `--home-rebrand-warm-neutral:#f0e7e4` · `--home-rebrand-blue-dark:#002139` · focus `#639af9`.

Type (rem = 10 px): display ramp `6.4/5.6/3.2/4/3.2/2.4rem` mobile → `16/12.8/10.6/8/6.4/5.6rem` desktop; heading ramp `6.4→13.2`, `4→7.2`, `3.2→4.2`, `2.2→3`, `1.8→2`; body `1.8→2rem`. Line-heights `100%/85%/90%/94%/130%`; h1 overrides to `18rem/82%/-.02em`. Families: `--font-mm-poly-variable: GrotzecCondensedLatin,Oswald` (variable 400–700 / Oswald 550 fallback), `--font-mm-euclid: Inter` (100–900), `--font-mm-sans-mono: JetBrains Mono` (100–800).

Layout: `--site-container-max-width:1440px`, `--page-padding-x:1.6rem`, `--columns-count:8`, gaps `.8rem` → `1.6rem`. Section spacing in vars: hero `3.2rem/10.8rem`, carousel `8rem/12rem`, security `8rem`. Radii: pills `10rem`, cards `1.5–1.6rem`, banner `1.3rem`, chips `.4rem`.
Shadows: 19 total, no glow — workhorse `box-shadow:0 2.4rem 3rem 0 rgba(0,0,0,.1)` (×6) and `inset 0 0 0 1px rgba(0,0,0,.15)` hairline rings.

---

## Motion inventory

Totals: **12 `@keyframes`**, **139 `transition:`**, **155** durations routed through `calc(var(--motion)…)`, **7** distinct `cubic-bezier()` (`.39,.575,.565,1` ×36 · `.4,1.35,.5,.97` ×28 · `.19,1,.22,1` ×21 · `.58,.02,.03,.98` ×9 · `.215,.61,.355,1` ×7 · `.58,.01,.03,.99` ×6), **0** `scroll-timeline`/`view-timeline`/`@starting-style`.

| Element | Property | Duration | Easing | Trigger | Communicates | Source line |
|---|---|---|---|---|---|---|
| Header bar | `transform: translate3d` | `calc(var(--motion)*1.235s)` delay `.634s` | `cubic-bezier(.58,.02,.03,.98)` | load | "site is assembling" | `animation:header_header-build-up-animation__yuxCT calc(var(--motion)*1.235s) cubic-bezier(.58,.02,.03,.98);…animation-delay:.634s` |
| Sprite/promo toast | `transform: translateY(calc(100%+2.4rem))` | 1.235 s delay .634 s | same | load | same gesture as header | `animation:updates-bar_header-build-up-animation__xlpY8 calc(var(--motion)*1.235s) cubic-bezier(.58,.02,.03,.98)` |
| Primary CTA label | main label `translateY(-210%)`, hover copy `100%→0` | `var(--spring-ease-duration)` = `.5 s` | `cubic-bezier(.4,1.35,.5,.97)` | hover/focus | slot-machine swap, "there is more under the label" | `.button_button-main__TuB1C{transform:translateY(-210%);transition:transform var(--spring-ease-duration) var(--spring-ease)}` |
| CTA surface | `:before` `scale(1.03)`, opacity 0→1 | `var(--bg-duration)` = `.55 s` / opacity `.275 s` | spring | hover | tactile bump | `transition:transform var(--bg-duration) cubic-bezier(.4,1.35,.5,.97),opacity calc(var(--bg-duration)*.5)` |
| CTA colour | `background-color` `#0a0a0a → #b9f302` | `.55 s` | `ease-out` | hover | "armed" | `--button-color-hover:var(--consumer-green-acid)` |
| Section reveals (4 sections) | `transform: translate3d(0,100%\|4rem\|6rem,0)` + `opacity` | transform 1.2 s, opacity .8 s | `.19,1,.22,1` / `.215,.61,.355,1` | in-view `[data-revealed]` | mask-rise: text grows out of its own baseline | `transition:opacity .8s cubic-bezier(.215,.61,.355,1) calc(.2s + var(--card-index,0)*.1s),transform 1.2s cubic-bezier(.19,1,.22,1) calc(.2s + var(--card-index,0)*.1s)` |
| Security card icon | `scale(.6) rotate(-12deg)` → none | 0.8 s, delay `.35s + idx*.1s` | `.19,1,.22,1` | in-view | icons "pop into place" | `.security-cards_icon__WkyWE{…transition:transform .8s cubic-bezier(.19,1,.22,1) calc(.35s + var(--card-index,0)*.1s)}` |
| Pro-mode stat rule | `scaleX(0) → 1`, origin left | **1.4 s** delay .4 s | `.19,1,.22,1` | in-view | ledger line drawn | `transition:transform 1.4s cubic-bezier(.19,1,.22,1) .4s` |
| Price ticker | `translate3d(-50%,0,0)` infinite | `var(--ticker-duration,60s)` | `linear` | always | live market | `animation:trade-carousel_ticker-scroll__VPDc2 var(--ticker-duration,60s) linear infinite` + `@keyframes …{0%{transform:translateZ(0)}to{transform:translate3d(-50%,0,0)}}` |
| Ticker container | `opacity` 0→1 | .6 s | `.215,.61,.355,1` | mount | fade-in before prices land | `animation:trade-carousel_ticker-fade-in__uLPnh .6s cubic-bezier(.215,.61,.355,1)` |
| Skeleton | `background-position -130rem → 130rem` | **3.1 s** infinite | `linear` | loading | "data is coming" | `animation:shimmering 3.1s linear infinite` |
| Toast expand | `height: 0 → 18.9rem` | `var(--expand-duration)`=.5 s | spring | click | disclosure | `transition:height var(--expand-duration) var(--expand-ease)` |
| Heading anchor | `opacity` 0→1 | .2 s | `ease` | h2 hover | discoverable permalink | `.heading_heading__zJ45d:hover .heading_anchor__1acN7{visibility:visible;opacity:1}` |
| Button/dropdown icon | `width 0 → 2rem` (layout!) | `var(--gentle-ease-duration)`=.367 s | spring | hover | arrow grows in | `transition:width var(--gentle-ease-duration) cubic-bezier(.4,1.35,.5,.97)` |
| Scroll progress dot | `width/height .8rem → 4rem` | `var(--spring-ease-duration)` | spring | scroll (active section) | you are here | `style:{[b]:t===p&&"4rem"}` |
| 3D fox entry | `position.y` `1.5×y → y`; then `ears_shake` | 1.2 s, anim at `">-0.9"` | `power2.out` (GSAP) | load | character wakes up | `fromTo(d.translate.current.position,{…e,y:1.5*e.y},{…e,duration:1.2},0)` |
| Fox idle | random of `blink,looking_around,solemn_nod_and_wink,wet_shake` | waits `3–8 s` | clip | idle | alive, not looped | `minWaitDuration=3,maxWaitDuration=8` |
| Fox follow | spring per axis | `{stiffness:200,damping:500,mass:3}` | spring | mousemove | "it sees you" | `(0,_.O)(200,500,3)` |
| Footer easter egg | `#main,footer y:0→-200` + body bg + ears_shake | 1 s out / .75 s back | `expo.out` | Lenis `deltaY<=-300` while footer in view | the fox reacts to a deliberate flick | `if(!l.current.isTriggered&&e.deltaY<=-300&&D())` … `{y:-200,duration:1,ease:"expo.out"}` |

No `animation` on layout properties except `transition:width`, `height` (7 of 139 transitions total, incl. the toast height and nav icon width).

---

## Load + scroll choreography

Timeline (measured constants only, JS hero tween is not statically resolvable — see "could not measure"):

| t | Event |
|---|---|
| 0 | SSR paints: hero title + visual are `visibility:hidden;opacity:0` (desktop, motion allowed). CTA is `disabled` + skeleton. |
| 0.634 s | Header and bottom toast begin a 1.235 s slide from off-screen, `cubic-bezier(.58,.02,.03,.98)`. |
| 1.869 s | Header settles. CTA loses skeleton on hydration. |
| ~2.1 s | Fox finishes its 1.2 s drop and starts `ears_shake` 0.9 s before the end of the timeline (`">-0.9"`). |
| first in-view | Section reveals: base delay `.2 s + index*.1 s`, transform 1.2 s, opacity .8 s. Each block fully landed by ~1.5 s after crossing `rootMargin:"100px"`, `threshold:[0,1]`. |
| +3–8 s | Fox begins random idle clips forever. |

Page is "alive" at **~2.1 s**; fully choreographed fold at **~2.2 s**.

Scroll: **no sticky, no pinning, no scrub, no parallax, no scroll-driven CSS**. `position:sticky` appears 3× site-wide (`table-of-contents`, `skewing-title` — not used on home). What exists:

- Lenis **1.3.30** smooth scroll (`respectReducedMotion:!0` default), driven by the GSAP ticker: `a.Ay.ticker.add(e)e=>{r.current?.lenis?.raf(1e3*e)}`. `scroll-snap-type:x mandatory` only inside the trade carousel.
- The fox maps scroll depth to 6 authored waypoints — `{top:0,scale:5.6,lockMouse:!0}`, `{top:"18vh"}`, `{top:"120vh"}`, `{top:"340vh"}`, `{top:"500vh"}`, `{top:"980vh",scale:.3,lockMouse:!0}` — springing position/scale between them, with mouse-follow strength switching between `0.1` (locked) and `0.5`. Its spring mass grows with scroll velocity: `mass = 3 + 0.5*speed`.
- Fixed scroll-progress rail (right centre, `top:50%`), one dot per module; dot width animates `.8rem → 4rem` and the inner bar `scaleY` tracks the GSAP timeline's `progress()` on `gsap.ticker` — no scroll listener.
- Reveals fire from `IntersectionObserver(…,{rootMargin:"100px",threshold:[0,1]})` which flips `data-revealed` on the section wrapper.

---

## Micro-interactions

| Interaction | Behaviour |
|---|---|
| Primary CTA hover | Label slides up out of an `overflow:hidden` 6.4 rem slot while an identical label rises from below (`translateY(-210%)` / `100%→0`); background overshoots to `scale(1.03)`; black → acid `#b9f302`. `.button_button-holder__kUpTr{overflow:hidden}` is the mechanism. |
| CTA press | `:active .button_label{color:var(--button-text-color)}` — label colour resets so the *lower* copy (now in view) is legible. |
| CTA pre-hydration | `disabled`, `opacity:.3`, `--button-text-color:transparent`, over a `shimmering 3.1s linear infinite` gradient. Honest "not ready yet" rather than a dead-looking button. |
| Heading permalink | Appears only on `h2:hover`, `opacity .2s ease`; `visibility:hidden` otherwise, so it never steals a tab stop's focus ring. |
| Nav button hover | Icon container `width:0 → 2rem` (a layout animation, the one indulgence), dropdown caret `margin-left:1rem;opacity:1` at `.1375 s`; button bg → `--rebrand-light-orange`. |
| Carousel | Scroll-snap cards, 28 rem wide; buttons 5.7 rem (mobile) / 8.4 rem (desktop), `disabled{opacity:.35}`, `transition:opacity …ease`. Cards rise `translate3d(0,100%,0)→0` staggered `.08 s` per `--card-index`. |
| Ticker hover | `animation-play-state:paused` on `:hover` and `:focus-within` — pause-on-hover *and* pause-on-keyboard-focus. |
| Fox hover | `onEnter:()=>L("ears_shake")` with a 300 ms debounce; engage = it acknowledges you. |
| Focus | 18 `:focus-visible` rules, all `outline:3px inset #639af9;outline-offset:3px` (inset `-3px` on cards). |
| No odometers, no counters | Stats are static text (`4.7 ★`, `App Store · 77k reviews`) that only fade/slide in. |
| No magnetic buttons, no custom cursor | Confirmed: 0 `mousemove` handlers on CTAs; the only cursor-follow is the fox. |

---

## Background liveliness

Layer count at rest: **3** — flat `#f5f5f5`, the `#C66EF5→#FA4B00` masked SVG panel, the dark screenshot. There is no gradient mesh, no noise/grain overlay, no particle field, no video loop, no lit borders, no canvas background.

- Fixed WebGL layer: `.webgl{pointer-events:none;position:fixed;z-index:99;top:0;left:0}` with `html.header-dropdown-opened .webgl{z-index:110}` — the fox lives above content, below nav.
- `<Canvas frames={1} className="inset-0" visible={webglSupported}>` — **render-on-demand**, so the 3D scene costs one frame per invalidate, not a rAF loop.
- Fallback: `isWebGLSupported ? … : <dotlottie svg>` with `renderer:"svg"` + `disableOnInViewWebGL:!0`; DOM gets `webgl-not-supported` on `<html>`-adjacent wrapper.
- Shape language is *mask*, not decoration: `mask-image` 18×, e.g. hero panel `url(/assets/home-rebrand/hero/screenshot-mask.svg)` (324 B), banner `mask-composite:exclude` with `hole.svg` (535 B), security cards `card-notch.svg` (264 B) composed with two `linear-gradient(#000 0 0)` layers.
- Only 2 `backdrop-filter:blur(1.8rem)` and 2 `mix-blend-mode` in the entire 437 KB — restraint.
- `prefers-reduced-motion` path exists for all CSS; **not** for the GSAP/Lenis paths (see below).

---

## Reduced motion + perf

8 `@media (prefers-reduced-motion)` blocks. The system is a **global scalar**, quoted verbatim:

```css
@media(prefers-reduced-motion:reduce){:root{--motion:0}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
```

Every one of the 155 motion-dependent durations multiplies by it (`calc(var(--motion)*…)`), so one declaration disables the whole site. The other 6 blocks are *opt-in* pre-states, i.e. content is never hidden from reduced-motion users. Verbatim examples:

```css
@media(prefers-reduced-motion:no-preference){.trade-carousel_cards__SBmUn:not([data-revealed]) .trade-carousel_card__HWC2D{transform:translate3d(0,100%,0)}}
```
```css
@media(prefers-reduced-motion:no-preference){.security-cards_header__OghGi:not([data-revealed]) .security-cards_text__RlSGA,.security-cards_header__OghGi:not([data-revealed]) .security-cards_title__Le172{transform:translate3d(0,100%,0)}.security-cards_cards__TfxOr:not([data-revealed]) .security-cards_card__lElyS{transform:translate3d(0,6rem,0);opacity:0}.security-cards_cards__TfxOr:not([data-revealed]) .security-cards_icon__WkyWE{transform:scale(.6) rotate(-12deg)}.security-cards_stats__8E5Yv:not([data-revealed]) .security-cards_stat__OHOaH{transform:translate3d(0,50%,0);opacity:0}}
```
```css
@media screen and (min-width:1025px)and (prefers-reduced-motion:no-preference){.hero_title__B2yKX{visibility:hidden;opacity:0}.hero_text-container__pp_9v{transform:translateY(50%);opacity:0}}
```

Compositor vs layout: `transform:` 213×, `filter:blur` 2×, `clip-path` 26×, `will-change` 8× (`transform` ×6, `gap`, `top`). **7 of 139** transitions animate layout props — toast `height`, nav icon `width`, hero `top`/`margin-top` at 1.235 s, scroll-dot `width/height`. Everything else is transform/opacity/clip-path.

Cost profile: 63.6 KB gzip CSS (over our entire 60 KB budget, for CSS alone), 607.6 KB gzip JS, 69.8 KB gzip HTML, ~400 KB of `woff2` with no font preloads, plus 503 KB GLB. The page is **not** a JS-only shell — 21 H2s, 30 images, 85 inline SVGs and all copy are in the SSR HTML — but *visibility* of the hero title, hero visual and every revealing section depends on hydration (`visibility:hidden` / `:not([data-revealed])`), so a JS failure leaves a titled-but-empty page on desktop.

---

## Steal these 6

1. **`--motion` scalar + `[data-revealed]` pre-state.** One `:root` variable (`--motion:1`, `0` under reduce) multiplied into every duration, and reveals expressed as `:not([data-revealed])` transforms inside `@media (prefers-reduced-motion:no-preference)`. → **`app.css :root`, replacing our per-rule reduced-motion overrides**, and applied to `/` rows 1–40 of the catalog so ~~60 lines of JS become 3 of CSS.
2. **Stagger via an inline index, not JS.** `--card-index` / `--reveal-index` / `--stat-index` written in SSR markup, consumed as `calc(.2s + var(--card-index,0)*.1s)`. → **our provider grid and the "152 providers" list**: put the index in the row's `style` attribute server-side; zero JS, zero observer.
3. **Dual-label slot-machine CTA.** `overflow:hidden` slot, real label `translateY(-210%)`, duplicate `aria-hidden` label rising from `100%`, `.5 s` on `cubic-bezier(.4,1.35,.5,.97)`, surface overshoots to `scale(1.03)`. → **the "Get free key" button at y≈420 on our home page**; our ink-on-parchment button becomes ultramarine with a paper-coloured second label, and the effect is pure CSS.
4. **Sub-1 KB SVG masks as the entire shape language.** 324 B hero mask, 535 B banner hole with `mask-composite:exclude`, 264 B card notch. → **the ledger's perforated edge**: one ~300 B SVG of a torn/perforated strip, used as `mask-image` on the header rule and on every 12th catalog row. No new asset pipeline, no image requests we don't already make.
5. **Pausable, CLS-safe marquee.** `animation: … 60s linear infinite` on `translate3d(-50%,0,0)`, `animation-play-state:paused` on `:hover` and `:focus-within`, and a fixed `--ticker-height:8.4rem` min-height so the empty SSR container reserves its space. → **a 48 px "latest additions" strip directly under the masthead**, height reserved inline so the first catalog row never moves above y=700.
6. **Disabled-skeleton CTA instead of a lying button.** `disabled` + `opacity:.3` + `--button-text-color:transparent` + 3.1 s shimmer until the key request is ready. → **our anonymous-key button**, which today either looks frozen or lies during the fetch.

---

## Do not copy 3

1. **The 3D fox.** 503,188 B GLB, three.js + React Three Fiber in the initial JS, 15 baked face clips, plus a `dotlottie` SVG fallback path and a WebGL-support probe — all for a mascot we do not have and a host that renders through SwiftShader. Our equivalent "character" is the ledger itself; spend nothing.
2. **21 stylesheets / 437 KB CSS / 607 KB JS.** Their CSS-gzip alone (63.6 KB) exceeds our entire 60 KB CSS budget and their JS is 10× our whole `app.js`. Nothing in this document requires that weight: every effect above fits in the 139-transition vocabulary we already have.
3. **JS-gated visibility and an ungated scroll easter egg.** `visibility:hidden` on the hero title plus `:not([data-revealed])` hides leave a broken page if hydration fails, and the `deltaY<=-300 → y:-200` footer jump has no `prefers-reduced-motion` guard in its call site (GSAP does not auto-respect it). Copy their `--motion` idea, not their dependency on JS for first paint.

---

### Could not measure

- The hero module's own client chunk (loaded through `p.A` module resolution, not present in any statically referenced `<script src>`), so the hero title/visual intro **curve and duration are unquoted**. The CSS proves there is one (`visibility:hidden` + `translateY(50%)` pre-states under `no-preference`).
- The `/masks/0{c}/{w}x{h}/0{c}_MM_Mask-effect_{w}x{h}.lottie` assets 404 on every path shape I tried (`1x1`, `16x9`, `9x16`), so mask Lottie byte sizes are unknown; runtime is `@lottiefiles/dotlottie-web`, `speed:1.5`, `loop:!1`, `autoplay:!1`, started after `0.5*Math.random()+0.25` s.
- Actual TBT/LCP in a real browser (no headless run available here); all perf numbers are transfer sizes.
