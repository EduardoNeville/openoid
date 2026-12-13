# 03 — phantom.com

Fetched 2025-12-13, `HTTP 200`, `text/html`. Raw 144,183 B / 28,329 B gzip. Remix + React Router v7, vanilla-extract CSS, no build-less path. Everything below is read from `/tmp/r-phantom/{index.html,css/*.css,js/*.js}`; nothing inferred from screenshots.

## Personality verdict

Phantom is a consumer brand wearing a crypto wallet's clothes, and the motion says so: the hero is a 3.84 MB grainy 3D film of a lime ghost-coin and a gem, not a screenshot of the product — the brand is the product. Under that film sits a full, 13-preset motion system (84 ms `outCubic` → 800 ms `outExpo`, plus five named spring configs) with an unusually disciplined ramp: rapid 150 ms hover responses, 400 ms default, and 800 ms only for section-scale moves. The personality is *physical, not digital* — nothing rotates in 3D, nothing counts up; cards lean ≤10 px toward your cursor and spring back 250 ms later, headers fade in over the first 20% of a pinned 150vh range, and the entire page palette cross-fades 400 ms every time you cross a section boundary. Liveliness comes from 26 hover-played MP4s and 4 inline dotLottie glyphs, i.e. bought with media bytes, not with JS choreography: only 11 `@keyframes` exist in 465 KB of CSS and load-time choreography is *zero* — the SSR HTML paints the finished hero, then the video starts.

## Structure above the fold

At 1440×900, computed from the CSS (not rendered — see caveats). Header is `position:fixed`, `min-height:92px`, `padding:24px 48px 8px`.

| # | Section (`<section>` in `<main>`) | z-index | Copy | Media | Canvas |
|---|---|---|---|---|---|
| 1 | `web-page-site-intro` — hero | — | h2 eyebrow + h1 + 1 CTA | 2 `<video>` (full-bleed) | 0 |
| 2 | Trading | 6 | h2 + 5 card slides | 10 `<video>` | 1 Lottie |
| 3 | Move Money | 5 | h2 + 3 slides | 6 `<video>` | 1 Lottie |
| 4 | Security | 3 | h2 + 4 slides | 8 `<video>` | 1 Lottie |
| 5 | CTA | 1 | h3 + 2 h2 | 0 | 1 Lottie |
| 6 | Disclaimer | 0 | legal | 0 | 0 |

`z-index` is JS-assigned descending (`zIndex: e.length-1-l`), i.e. a stacking stack, not a scroll driver.

- **Eyebrow:** `<h2>` renders **before** the `<h1>`: `"Where the world trades"` — `font-size:24px; line-height:1.35; letter-spacing:-.025em; opacity:.8; margin-bottom:24px`.
- **H1 (exact):** `Your home for trading crypto, predictions, perps, and more` — 3 `<span class="nz8a0k0">` lines (`display:block` only, **no animation**), `font-size:clamp(1px,5.555555555555555vw,96px) !important` → 80 px at 1440, `line-height:1.1`, `letter-spacing:-.025em`, `text-align:center` (`._1owvkpc2`), `font-weight:400`.
- **First interaction offered:** one link, `Download Phantom` → `/download`. Padded `16px 32px`, `border-radius:32px`, 24 px phone icon.
- **Hero first 40 words = the whole hero:** 19 words total (`h2` 4 + `h1` 9 + button 2 + logo/nav). No subcopy, no stats, no social proof.
- **Fold composition:** 100% brand film / copy, **0% product evidence**. The full-bleed video is `1632×886` (measured from the poster JPEG: `dims 1632 x 886`, matching `aspect-ratio:1632/885`), `position:absolute; inset:0`, `object-fit:cover`, `max-height:calc(100svh - 96px)`. The genuine product UI on this page appears only below the fold, and only as hover-played MP4s.
- **What is above y=700:** eyebrow (~y=144), h1 (~176–440), CTA (~504–560), and video. Nothing else. Phantom has no above-the-fold evidence requirement; we do.

## Tokens

Palette — theme class `._1t5rw0h0` (one of 6: light, dark, darkPurple, lightPurple, violet, purple), all consumed as `--eofi4sN`:

| var | value | role |
|---|---|---|
| `--eofi4s0` | `#3C315B` | page bg (this theme) |
| `--eofi4s4` | `#FFFDF8` | ink |
| `--eofi4s5` | `#FFFDF8` | dim ink |
| `--eofi4s9` | `#F1FF52` | primary button |
| `--eofi4sa` | `#F6F6F6` | button hover |
| `--eofi4se` | `#00000035` | surface |
| `--eofi4s16` | `#2C2250` | raised |
| brand (static) | `#AB9FF2` `#E2DFFE` `#4A87F2` `#FF7243` `#FFDADC` `#C18FFF` `#4878D8` `#FFFFC4` `#FFD13F` `#2EC08B` `#1C1C1C` `#FFFDF8` `#86848D` | |

Two glass recipes, both built on CSS **relative color syntax**:
```
--eofi4sq: linear-gradient(157deg, rgba(from #FFFDF8 r g b / 65%) 2.12%, rgba(from #FFFDF8 r g b / 10%) 39%, rgba(from #FFFDF8 r g b / 20%) 54.33%, rgba(from #FFFDF8 r g b / 10%) 93.02%)
--eofi4sr: 0 -3px 40px 0 rgba(from #1C1C1C r g b / 9%), 0 2px 10px 0 rgba(from #1C1C1C r g b / 8%)
--eofi4ss: blur(40px)
```

Type — 10 `@font-face`, only 3 with `display:swap` and only 3 preloaded (`Phantom-Regular` 53,540 B, `Book` 55,900 B, `Bold` 58,192 B = **167,632 B / 163 KB**); Light/Medium/italics are `display:optional`. Fallback stacks get `size-adjust` + `ascent-override` + `descent-override` (`"Phantom Fallback Helvetica Neue"`).

| token | size / line / tracking |
|---|---|
| `._1gmuhxx2` | `clamp(1px, 8.6805556vw, 150px)` (hero alt) |
| `._1gmuhxx5` | `clamp(1px, 5.5555556vw, 96px)` (h1) |
| `._1owvkpcp` | 40 / 1.2 / normal |
| `._1owvkpcv` | 24 / 1.35 / -.025em (h2) |
| `._1owvkpcp`+`._1gmuhxxb` | `clamp(1px, 2.0833333vw, 36px)` (card p) |
| `._1owvkpcy` | 20 / 1.4 / normal (declared twice: 18px then 20px — the 18px rule is dead) |
| `._1owvkpc14` | 13 / 16px / normal |

Spacing rhythm is a px ladder, not a 4/8 scale: `0,1,2,3,4,6,8,10,12,14,16,18,20,22,24,28,32,34,36,40,44,48,56,64,72,80,88,96,128,160,192,200,220,240,...420`. Radii: `0–48` (no 11/13/15) + `full:9999px`. Buttons: `32px` / `75px` / `100px` / `48px`. Mobile `64px` radius hero card. Breakpoints `375/640/768/1024/1280/1536/1728`. Max content width: none declared — gutters only (`padding:24px 48px`).

## Motion inventory

Duration scale is literal ms: `{0,100,200,300,400,500,600,700,800,900,1000}`. Easing is 24 named beziers (`ei` array, `Xo` string map). Semantic presets (`transition` object, 13):

| preset | duration | curve |
|---|---|---|
| `xtreme` | 84ms | `cubic-bezier(0.33,1,0.68,1)` outCubic |
| `fast` | 150ms | `cubic-bezier(0.25,1,0.5,1)` outQuart |
| `default` | 400ms | `cubic-bezier(0.22,1,0.36,1)` outQuint |
| `slow` | 800ms | `cubic-bezier(0.16,1,0.3,1)` outExpo |
| `screen` | 300ms | `cubic-bezier(0.5,1,0.89,1)` outQuad |
| `livePulse` | 1800ms | `cubic-bezier(0.2,0,0.4,1)` |
| `cardSpin` | 2700ms | `cubic-bezier(0.4,0.08,0.6,0.92)` |
| `activePulse` | 950ms | `linear` |
| `tickerExitFade` | 200ms | `cubic-bezier(0,0,0.58,1)` |
| `tickerExitSlide` | 450ms | `cubic-bezier(0,0,0.58,1)` |
| `tickerEntrance` | 450ms | `cubic-bezier(0.25,0.1,0.25,1)` |
| `pressInColor` | 150ms | outExpo |
| `pressOutColor` | 300ms | outExpo |

Six springs actually used: `{stiffness:150}` (card lean, no damping override), `{stiffness:100,damping:15}` (card enter), `{stiffness:160,damping:15,mass:.7}` (nav pill / overlays), `{stiffness:600,damping:75,mass:.5}` (scroll-velocity spring), `{damping:39,mass:1.09,stiffness:500}` (context menu), `{stiffness:100,damping:10}` (library default, used by the blob parallax with an empty config `Se={}`).

| Element | Property | Duration | Easing | Trigger | Communicates | Quoted |
|---|---|---|---|---|---|---|
| Hero text block | `opacity` 1→0, `scale` 1→0.8 | scroll-scrubbed, range = 1 viewport | linear (motion transform) | scroll | "the film takes over as you leave the title" | `{target:d,offset:["start center","start start"]}` … `fe(de,[0,1],[1,0])`, `fe(de,[0,1],[1,.8])`, `willChange: ee` (`"transform, opacity"` or `"auto"`) |
| Section header (pinned) | `opacity` 0→1, `scale` .95→1 | over first **20%** of a 150vh pin | linear (motion transform) | scroll + in-view | arrival of a new chapter | `T=[0,.2], ee=[0,1], se=[.95,1]` … `offset:["start start","end 50vh"]`, `style:{opacity:_,scale:h}` |
| Section header shell | none (layout) | 150vh | — | scroll | reserves pin distance | `._1wbywkv5{height:150vh;margin:calc(-50vh - 192px) auto 0}` |
| Pinned header anchor | `top:50vh; translateY(-50%)` | — | — | scroll | vertical centering of the pin | `._1wbywkv9{top:50vh;transform:translateY(-50%);margin-bottom:calc(var(--_1wbywkv0) + 96px)}` |
| Hairline rule under header | `height` in px | — | — | scroll | measures the section | `._1wbywkvb{width:1px;height:calc(var(--_1wbywkv1) + 96px);bottom:160px}` |
| Card (carousel) | `x/y` translate, clamp **±10px** | spring settle | `{type:"spring",stiffness:150}` | mousemove on card | "the card notices the cursor" | `const Y=10` … `L({x:Ce(-(H-P),[-x,x],[-Y,Y]),y:Ce(-(D-B),[-v,v],[-Y,Y])})` |
| Card auto-return | back to `{x:0,y:0}` | **250 ms** timer | same spring | after move | it is a nudge, not a drag | `k.current=setTimeout(()=>{y.start({x:0,y:0})},250)` |
| Card reveal | `x` from off-screen, `opacity` 0→1 | spring | `{type:"spring",stiffness:100,damping:15}` | in-view | content arrival | `const D=window.innerWidth/2-x+B*H` (`H=6` or `24`), `_.set({x:~~(D-Pe)})`, `Me.wrap({isHidden:!C&&!a})` |
| Card idle jitter | `x/y` ±10px random | spring 150 | — | in-view / slide change | tiny "alive" tell | `L({x:Math.random()*(Y*2)-Y,y:0})`, `L({x:0,y:Math.random()*(Y*2)-Y})` |
| Stacked deck (other pages) | `x,y` on radius **120px** circle, `scale` .85→1 | per-card **15%** of progress | lerp **α=0.15**/frame, stop at `|Δ|<5e-4` | scroll | cards fan out of a ring and land | `pt=.85,vt=1,_t=.15`, `C=2*Math.PI/o`, `{x:120,y:120}`, `vs(l.current??r,r,.15)` |
| Blob parallax | `rotate` 0→±45deg, `x` ±400→0, `y` ±200→0 | scroll-scrubbed, [0,.5]/[.5,1] | spring `{}` (default) | scroll | depth behind the copy | `{target:i,axis:"y",offset:["start end","end start"]}`, `d=r?[0,45]:[0,-45]`, `p=r?[-400,0]:[400,0]`, `x=r?[-200,0]:[200,0]` |
| Ticker/marquee | `x` px offset accumulate | continuous rAF | velocity spring 600/75/.5 then `|v|` → ×1..×3 | scroll velocity, hover, drag | "the page has momentum" | `l=c.current*l*(E/1e3)*20; L=L*D` where `D=Math.abs(x.get())+1`; hover → `c.current=.5`; `whileTap:{cursor:"grabbing"}`; `[...Array(4)]` segments |
| Nav active pill | `layoutId:"indicator"` FLIP | spring | `{stiffness:160,damping:15,mass:.7}` | hover/tab change | continuity of "you are here" | `<motion.div layoutId={o} … initial:{backgroundColor:surface.octonary,borderRadius:"32px"}` |
| Nav dropdown panel | `scale` .8|.9→1, `opacity` 0→1 | spring | hover/focus | opens from the item | `initial:{scale:L?.9:.8,opacity:0,pointerEvents:"none"}` |
| Nav dropdown items | `y` 10→0, `opacity` 0→1 | **50 ms stagger** | same spring | panel open | list order | `transition:{...U,delay:.05*(_e+1)}` |
| Nav chevron | `scaleY` 1→-1 | spring | — | open/close | state, without rotation | `animate:{scaleY:j?-1:1}` |
| Banner close | `rotate` 0→90deg | spring | — | hover | "this closes" | `whileHover:{rotate:90}` |
| Every button | `transform` (.985), `background-color`, `color`, `box-shadow` | 400ms | `cubic-bezier(.22,1,.36,1)` | hover | press-in feel on hover, not on press | `@media (hover:hover){._17m5bup0:hover{transform:scale(.985);box-shadow:var(--eofi4sp)}}` |
| Global theme | `background-color`, `color` on `html` | **400 ms** | `cubic-bezier(.22,1,.36,1)` | section boundary | the chapter changed | `html{transition-property:background-color,color;transition-duration:var(--eofi4s1a);transition-timing-function:var(--eofi4s1b)}` |
| Cash banner gradient | `--ou8f4l2/3/4` (registered colors) | **4 s**, `alternate`, `infinite` = 8 s round trip | `cubic-bezier(.76,0,.24,1)` | idle | never sits still | `.ou8f4la{animation-duration:4s;animation-direction:alternate;animation-iteration-count:infinite;animation-timing-function:cubic-bezier(.76,0,.24,1)}` |
| Cash banner gradient #2 | SVG `stop-color` via SMIL | `dur: 8s` | `keySplines:"0.76 0 0.24 1;0.76 0 0.24 1"` | idle | same drift, second engine | `<animate repeatCount="indefinite" dur={`${2*Ue}s`} keySplines="0.76 0 0.24 1" calcMode="spline">` with `Ue=4` |
| Floating props (coin, cloud, stars) | `transform` translate+rotate | 4 s alternate | same bezier | idle | parallax-ish float | `@keyframes ou8f4l7{0%{transform:translate(-15px) translateY(0) rotate(-8deg)}to{transform:translate(0) translateY(5px) rotate(3deg)}}` |
| Inline Lottie word | frame playback | 1967 / 733 / 3000 ms | — | in-view (20% margin) + hover on CTA | a word becomes a face | `{margin:"-20% 0px -20% 0px"}` → `play`, `setFrame(startAtFrame)` |
| Tweet copy button | icon swap | **6000 ms** hold | — | click | "copied" | `navigator.clipboard.writeText(t.url)`, `setTimeout(()=>n(!0),6e3)` reset |
| Skeleton | `background-position` 200%→-200% | **8 s** | `ease-in-out` | loading | placeholder | `animation:_loading_oi7hr_1 8s ease-in-out infinite` |

## Load + scroll choreography

**Load: nothing.** The hero `<h1>`, eyebrow and CTA are server-rendered with no `initial`, no inline `opacity:0`. Only *below-fold* elements ship pre-hidden (`style="opacity:0;transform:scale(0.95)"` on section-header wrappers, `style="opacity:0"` on the CTA h3). What animates in order at load:

1. `t=0` — HTML paint: finished hero, poster frame from CDN (`mode=frame,time=0s,width=1920`, 111,469 B JPEG, 1632×886).
2. `preload=auto` hero MP4 (3.84 MB) begins; `.play()` fires only when the hero is 50% in view (`{amount:.5,once:!0}` → `canPlay`).
3. `+500 ms` after app state reaches `idle` — nav active pill appears (`e.state==="idle"→setTimeout(()=>c(!0),500)`); hidden while `loading`.
4. Lottie WASM (1.33 MB) fetches, players `setFrame` + `play` per in-view.

No stagger, no delay chain, no curtain. Total ms until "alive" = time to first decoded video frame, i.e. gated on 3.84 MB.

**Scroll choreography (3 distinct scene types):**

1. **Hero exits** — `offset:["start center","start start"]`, opacity 1→0 and scale 1→0.8. It is *not* pinned; it shrinks and dissolves out.
2. **Each chapter header pins** — `150vh` container, inner sticky at `top:50vh`, driven `["start start","end 50vh"]`; the first 20% of that range is the fade+scale-in; the remaining 80% holds. A 1 px vertical rule (`._1wbywkvb`) grows with the measured section height (`--_1wbywkv1`), a printed "thread" under the title.
3. **Palette swap at boundaries** — `moduleThemeSwitcher` registers `{top, newTheme, key}` on layout; crossing a `top` changes all `--eofi4s*` and the `html` 400 ms transition cross-fades the whole document (this is the loudest motion on the site and it costs no JS per frame).
4. **Carousels are drag, not scroll** — Embla, `cursor:ew-resize`, `padding-top/bottom:48px` hit area; cards get `z-index:count-1-index`; on index change the incoming card gets a random ±10 px jolt.
5. **No parallax on the hero video, no scroll-scrubbed video, no counters, no scroll-driven progress bar, no `scroll-timeline`/`view-timeline`/`animation-timeline` anywhere (0 hits).**

Route changes use `document.startViewTransition` when React Router supplies `viewTransitionOpts`.

## Micro-interactions

- **Hover = shrink.** `scale(.985)` plus a shadow swap, on *every* `.17m5bup0` button. Nothing grows.
- **Cards lean, they do not tilt.** No `rotateX`/`rotateY` exists in any site CSS or in the site's own components (the only `rotateX/rotateY` strings live inside the bundled motion library). The "3D card" look is a 2D `translate` clamped to ±10 px, spring 150, auto-return 250 ms.
- **Magnetic cursor:** none. No element follows the pointer; the ticker and the emoji-particle canvas are the only mouse-tracked things, and the particle canvas (`l4ofwa*`, `Path2D` particles with `life`, `angle = atan2`, cleared by `fillRect` each rAF) is **not** on the home page today.
- **Animated numerals / odometers:** none. `numeral.js` is bundled for formatting; `20+ million` is static text.
- **Copy-to-clipboard:** icon swaps to a check and resets after 6 s (tweet embed only).
- **Skeletons:** one gradient, `background-size:400%`, 8 s `ease-in-out` loop.
- **Focus:** `*:focus-visible:not(.custom-focus){outline:4px solid #FF7243;border-radius:32px}`; buttons add `outline-offset:2px`. Focus ring is the brand orange, 4 px.
- **Reduced-motion affordance is real but partial:** `html` picks `_1ejmypp0` (`--eofi4s1a: 0ms`) vs `_1ejmypp1` (`0.4s`), which zeroes every `var(--eofi4s1a)` transition, and `scroll-behavior: instant` vs `smooth`.
- **Accessibility scaffolding on motion:** carousel list `aria-live="off"`, slides `aria-roledescription="slide"` + `aria-label="Slide 3 of 5"`; every inline Lottie is `aria-hidden="true"`; the ticker is marked `aria-live`-free and drag-only.

## Background liveliness

Layer count on the home page: **1** — a full-bleed `<video>`. There is no gradient mesh, no canvas particle field, no WebGL, no noise overlay *in the DOM* (the grain is baked into the film), no lit borders on the home page. What exists in the codebase but is off for this visitor: the `moduleThemeSwitcher` palette fade, the `ou8f4l*` `@property` gradient+SMIL banner, and the `l4ofwa` particle canvas.

Reduced-motion path: yes for CSS (see blocks below) and for smooth scroll; **not** for JS transforms — the hero scroll fade, the card lean and the ticker run regardless (`uK()` in the bundled motion sets the global `prefers-reduced-motion` flag, but none of the site's own `useTransform`/`animate` calls consult it).

## Reduced motion + perf

Verbatim, all 4 blocks in 465 KB of CSS:

```css
@media (prefers-reduced-motion: reduce){ ._17m5bup0{transition:none}}
@media (prefers-reduced-motion: reduce){ ._skeleton_oi7hr_1{animation:none;background-position:200% 0}}
```
```css
@media (prefers-reduced-motion: no-preference){ ._1owvkpc6s5{transition-property:background-color,border-color,color,fill,stroke,opacity,box-shadow,transform,backdrop-filter;transition-duration:.4s;transition-timing-function:cubic-bezier(.22,1,.36,1)}._1owvkpc6s7{transition-property:background-color,border-color,color,fill,stroke;transition-duration:.15s;transition-timing-function:cubic-bezier(.25,1,.5,1)}… ._1owvkpc6th{transition-duration:2.7s;transition-timing-function:cubic-bezier(.4,.08,.6,.92)}…}
@media (prefers-reduced-motion: reduce){ ._1owvkpc6s6{transition-property:background-color,border-color,color,fill,stroke,opacity,box-shadow,transform,backdrop-filter;transition-duration:.4s;transition-timing-function:cubic-bezier(.22,1,.36,1)} … ._1owvkpc6ti{transition-duration:2.7s;transition-timing-function:cubic-bezier(.4,.08,.6,.92)} …}
```
The `reduce` variant is a **byte-identical duplicate** of the `no-preference` variant (vanilla-extract emits both class sets); it does not remove motion. The only thing that actually stops is `transition:none` on buttons, `animation:none` on the skeleton, and the `--eofi4s1a: 0ms` variable on `<html>`.

Layout-property animation: **the site is clean** — `transition-property: width,height` and `top,right,bottom,left,inset` utilities exist but only as `_1owvkpc6s*` variants and nothing on the home page animates geometry. Cost centres are elsewhere: `backdrop-filter: blur(20px)` ×8 and `filter: blur(20px)` ×8 (of 42 / 18 total occurrences), and a **gradient repaint every frame** on the banner (animating `--ou8f4l2/3/4` re-rasterises a `radial-gradient(111.08% 227.62% at 0% 109.57%, …)` — paint, not compositor).

`will-change` appears **3×**: `._1r918y74{will-change:transform}`, `._1r918y75{will-change:auto}`, and one JS toggle (`willChange: inView ? "transform, opacity" : "auto"`). That discipline is worth copying.

| Resource | Measured |
|---|---|
| HTML | 144,183 B raw / 28,329 B gzip |
| CSS | 26 files, 465,667 B raw / **74,995 B gzip** |
| JS | 57 modules, 5,096,322 B raw / **1,431,866 B gzip** (includes a 1,236,300 B error/analytics bundle) |
| Fonts | 10 faces declared, 3 preloaded `swap`: 167,632 B total |
| Hero video | **4,022,743 B** (+ 762,066 B Safari-alpha variant) |
| Card videos | 26 unique MP4s; sampled 1,317,396 / 1,457,006 / 2,702,979 / 3,175,868 B, all `preload="none"` + `#t=0.01` |
| Lottie payload | wink 2,813 B (30 fps, 59 fr, **1967 ms**) · bounce 3,585 B (15 fps, 11 fr, **733 ms**) · hearts 7,986 B (30 fps, 90 fr, **3000 ms**) |
| Lottie renderer | `@lottiefiles/dotlottie-web@0.49.0` WASM, **1,392,826 B** |

Motion census over 465 KB CSS: `@keyframes` **11**; `animation-name:` **10**; `animation:` shorthand **2**; `cubic-bezier(` **67**; `linear(` **0**; `steps(` **0**; `scroll-timeline`/`view-timeline`/`animation-timeline` **0**; `@supports` **0**; `@property` **4**; `mix-blend-mode` **0**; `clip-path` **2** (both `inset(50%)` screen-reader-only); `mask-image` **4** (2 `linear-gradient(black,transparent)`, 2 opaque); `font-variant-numeric` **3** (`tabular-nums` once).

## Steal these 8

1. **The 150vh pin + 20% fade-scale header.** `position:sticky; top:50vh` inside a `150vh` block, opacity 0→1 and `scale(.95)`→1 over the first 20% of the scroll range. **Where:** the section head above the catalog — a `<section class="catalog">` that pins the line `THE INDEX / 4,500 endpoints · 152 providers` at `top:50vh` for 150vh, with the first catalog row still landing above y=700 (pin the *eyebrow* only, let the rows start at y≈560).
2. **The 1px measuring thread.** `width:1px; height:calc(sectionHeight + 96px)` under a pinned title. **Where:** a single hairline rule running down the left gutter of the index, `background:#161a21` at 12% opacity, driven by `transform: scaleY()` (compositor-only) — replaces our nothing-at-all.
3. **Card lean, ±10px, spring 150, auto-return 250 ms.** A 2D clamp, not a 3D tilt — 4 lines, no library. **Where:** every catalog row: `mousemove` → `translateY(clamp(-3px, Δ, 3px))`, CSS `transition: transform .4s cubic-bezier(.22,1,.36,1)`, plus the 250 ms settle-back timer so it reads as alive rather than sticky.
4. **Hover = `scale(.985)`, never grow.** **Where:** the ultramarine `Connect` button and the copy-key button in the top-right, `transition: transform 400ms cubic-bezier(.22,1,.36,1)`, reduced-motion → `transition:none`.
5. **400 ms palette cross-fade at a section boundary.** Register one class on `<body>` when the "providers" band enters view. **Where:** the 152-provider band flips from parchment/ink to ink/parchment-subtle for exactly one section, then flips back — this is the closest legal analogue to their theme switcher, and it is one IntersectionObserver term we already have.
6. **Inline Lottie word → inline SVG glyph, 0 KB renderer.** They spend 1.33 MB of WASM to animate 2.8 KB. **Where:** the word `exchange` in our H1 becomes an inline 2 KB SVG `<animateTransform repeatCount="indefinite" dur="4s">` stamp/seal rotation — same "a word turns into a mark" trick, zero renderer, and it degrades to a static glyph.
7. **`@property` colour drift, scoped to 200×200.** `@property --seal{syntax:"<color>";inherits:false;initial-value:#223f8a}` + `@keyframes` 0%→100% + `animation: 4s cubic-bezier(.76,0,.24,1) infinite alternate`. **Where:** only the round "free key" seal in the nav, so the gradient repaint is 40,000 px², not the viewport.
8. **A11y scaffolding for motion, verbatim.** `aria-live="off"` on the auto-rotating list, `aria-roledescription="slide"` + `aria-label="Slide N of M"`, `aria-hidden="true"` on every decorative animation, `outline:4px solid` focus ring at 4 px with `border-radius` matched to the element, `font-display:swap` only on the 3 faces that are above the fold.

## Do not copy 3

1. **The 3.84 MB hero brand film.** 4,022,743 B of grain-textured 3D for a fold that contains zero product evidence, behind a `poster` that is itself 111 KB. It sets LCP, it needs a decoder, and on a no-GPU host it is 4 MB of CPU. Our fold has a catalog obligation theirs does not.
2. **1.33 MB of WASM to render 8 KB of Lottie.** Four `<canvas>` players on one page, each behind `@lottiefiles/dotlottie-web` (1,392,826 B) — a 174× payload-to-artwork ratio, for a wink.
3. **26 hover-only MP4s as the sole product evidence.** Every card's proof is a `<video preload="none">` that must be decoded on hover, and each card ships *two* encodes (`_1cn29y00`/`_1cn29y01`) to cover alpha-capable Safari. Their product evidence is a media budget; ours has to be the data itself.

## Unmeasurable / caveats

- No headless browser on this host (SwiftShader only), so the y-coordinates in "Structure above the fold" are computed from `min-height`, `padding`, `font-size` and `line-height` at 1440×900, not observed. The 80 px h1 and its 3 lines are exact; the ±10 px on the CTA position is not.
- Embla options are behind a minified wrapper (`useEmblaCarousel` call site is inside `ErrorBoundaryPage-*.js` and the option object is not recoverable as literal values); alignment is done in CSS (`.emblaScrollList({align:p?"flex-start":"center"})`).
- `Se={}` (the blob-parallax spring config) is an empty object, so the exact resolved stiffness/damping is the library default, quoted here as the bundled `Kt={stiffness:100,damping:10,mass:1}`.
- The cash banner and the ticker module are in the codebase but **not rendered for this fetch** (`ou8f4lb` and `q7269f` = 0 occurrences in the HTML); their numbers are quoted from the shipped CSS/JS, not from a live render.
- Frame-by-frame video content beyond t=0/2s/4s was not decoded; those three frames were fetched through the CDN's `mode=frame` endpoint.
