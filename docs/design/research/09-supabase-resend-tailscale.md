# 09 — Supabase / Resend / Tailscale: motion + presentation teardown

Fetched 2026-12-13, `curl -sSL --compressed`, Chrome 131 UA, into `/tmp/r-{supabase,resend,tailscale}`. All three are Next.js App Router (RSC flight payload inlined in HTML), Tailwind v4, no `<canvas>`, no GSAP, no Lottie anywhere.

## 0. Evidence base (measured, not estimated)

| | supabase.com | resend.com | tailscale.com |
|---|---|---|---|
| HTML raw / gzip | 1,349,533 / 120,763 | 613,708 / 71,618 | 300,264 / 43,635 |
| CSS raw / gzip (files) | 540,017 / 84,342 (3) | 1,108,085 / 163,915 (4) | 308,183 / 46,124 (2) |
| JS in home HTML (decoded) | 2,523,195 (36 files) | 4,498,075 (61 files) | 1,934,579 (21 files) |
| `@keyframes` declared | 51 | 71 (≈36 unique; 2 CSS files are 92.6 % identical) | **6** |
| `animation:` declarations | 72 | 125 | **11** |
| `transition-property` | 36 | 130 | 34 |
| `cubic-bezier(` | 35 | 193 | **8** |
| `@supports` | 240 | 677 | 283 |
| `backdrop-filter` | 15 | 116 | 1 |
| `mask-image` | 41 | 114 | 24 |
| `animation-timeline` | 2 | 8 | 0 |
| Video / 3D | none | 1 Spline `.splinecode` 516,349 B + 4 `<video>` | none |
| Fonts | 3 woff2 preloaded (Next local) | 8 woff2 in HTML, 6 preloaded, all `font-display:swap` | 3 woff2 preloaded = 166,148 B: Inter var roman 37,780 + italic 46,048 + **MDIO VF** mono 82,320 |

Verified header sizes via `curl -sI`; JS totals are `Content-Length` sums over every `<script src>` in the served HTML (decoded — confirmed on two chunks that `Content-Length` equals decoded bytes).

---

## 1. Personality verdict

**Supabase** is a product showroom: black surface, green `#3fcf8e` accent, one 46 px headline, and *everything else is hover*. Its above-the-fold load choreography is a single `delay-300` fade-in on the nav's right cluster — the page is deliberately still until your cursor arrives, then marquees run, product art dims to 80 %, buttons compress to `scale(.97)`. Motion says "we're a tool, not a toy".
**Resend** is a boutique: a 96 px Domaine serif headline with a white→60 % gradient clipped into the glyphs, a 516 KB WebGL cube, and 193 easing curves. Its motion vocabulary is soft and slow (1 s `ease-in-out` fade-ups, 180 s marquees, 6 s rotating conic border) — the site whispers "craftsmanship" and means typography, not speed.
**Tailscale** is the odd one out and the closest to us: warm-paper greys (`#faf9f8` / `#eeebea` / ink `#2e2d2d`), a **40 px** headline, a 1 px-based spacing grid, six keyframes in total. It animates almost nothing; its liveliness is *content* (a diagram that swaps per tab) plus 200 ms translucency on the nav and skeletons while media streams. Its restraint is the actual flex: 46 KB gzip of CSS runs the whole home page.

---

## 2. Structure above the fold

### 2.1 supabase.com — 1440×900
1. `<header>` — logo, 4 nav groups, theme toggle, right cluster `opacity-0 animate-fade-in scale-100! delay-300`.
2. `<header>` inside main (hero): `md:pt-40!` → 160 px top padding.
3. h1, two-tone: `<span class="block">Build in a weekend</span><span class="text-primary block">Scale to millions</span>`.
4. One 16 px deck line, `text-balance`.
5. Two 38 px buttons: **Start your project** (solid) / **Request a demo** (raised).
6. `<section id="products">` — 7 product cards (Postgres, Auth, Edge Functions, Storage, Realtime, Vector, Data APIs), each `sm:h-[400px]`, `rounded-xl`, `bg-linear-to-b from-border to-border/50`, with SVG product art and one hover-run marquee.

- **First 40 words:** "Build in a weekend. Scale to millions. Start your project with a Postgres database. Add Authentication, Data APIs, Edge Functions, Realtime Data, Storage, and Vector embeddings." — hero is **26 words** total.
- **First interaction:** the *Start your project* link. Second: card hover (art → `opacity-80`, marquee starts).
- **Fold split** (class arithmetic: 60 nav + 160 pad + 92 h1 + 24 + 24 + 24 + 38 + 64 pad ≈ **y≈486**): **~46 % copy, ~46 % product evidence**, 4 cards visible.

### 2.2 resend.com — 1440×900
1. `<header class="sticky top-0 z-40 transition duration-200 ease-in-out …">` — texture PNG veil, masked blur hairline.
2. `<section class="mx-auto max-w-5xl px-6 pb-8 md:h-screen md:max-h-[950px] md:max-w-7xl">` — **hero IS the fold** (h-screen, capped 950 px).
3. `h1` `font-domaine text-[4rem] md:text-[6rem] tracking-[-0.01em] leading-[100%]` → 96 px at 100 % leading, with `effect-font-gradient`.
4. One 18 px deck line, `max-w-[30rem]`.
5. `Get started` + **`Setup prompt`** (copies `Fetch and follow the instructions at https://resend.com/setup.md to set up Resend for me.`).
6. Right half: lazy Spline cube over two full-bleed 1920×1080 light layers; bottom of hero: logo wall ("Companies of all sizes trust Resend…").

- **First 40 words:** "Email for developers. The best way to reach humans instead of spam folders. Deliver transactional and marketing emails at scale." — **20 words**.
- **First interaction:** `Setup prompt` (agent hand-off, 9 words of copy → clipboard). Then `Get started`.
- **Fold split:** copy block ≈ 400 px of a 900 px box (**~45 %**), **~50 % is one 3D object**, ~5 % logo strip.

### 2.3 tailscale.com — 1440×900
1. Sticky nav (`sticky top-0 transition-transform duration-200 ease-in-out motion-reduce:transition-none`), 25-link mega menu, black pill CTA.
2. `main` `mt-[-60px] lg:mt-[-66px]` + inner `mt-[65px] max-w-[1440px] px-64`.
3. `h1 class="text-display-sm text-neutral-800 mx-auto mb-24 w-full text-balance"` — **2.5 rem / 1.1 / 500 / -0.01em = 40 px**.
4. `p class="text-title-sm … max-w-[768px]"` — 18 px / 1.2.
5. `inline-flex items-center gap-8 mt-24`: *Start connecting devices* + *Contact sales*.
6. `mt-64` → four tab buttons (Business VPN / Privileged Access / Securing AI / Infra access), each `text-body-md rounded-lg hover:bg-white transition-[color] duration-150`.
7. Streamed media panel — at first paint four `<div class="h-64 border-neutral-600 animate-pulse rounded-lg">` skeletons, replaced by RSC when the stream lands.

- **First 40 words:** "Maybe don't put it on the public internet. A Zero Trust identity-based connectivity platform that replaces your legacy VPN, and PAM and connects remote teams, multi-cloud environments, CI/CD pipelines, Edge & IoT devices, and AI workloads." — **36 words**.
- **First interaction:** tab buttons (swap the diagram). Primary CTA is a plain link.
- **Fold split** (65 + 44 + 24 + 54 + 24 + 40 + 64 + 56 ≈ **y≈371**): **~41 % copy, ~55 % diagram** — but that 55 % is a grey pulsing rectangle until hydration/stream completes.

---

## 3. Tokens

### 3.1 supabase.com — palette is a *generator*, not a list
```css
{--hue:157.5; --chroma:.005; --surface:.19; --elevation-step:.025; --contrast:.5;
 --foreground-lightness:.95; --muted-foreground-level:.8; --tertiary-foreground-level:.65}
--background: oklch(var(--surface) calc(var(--chroma) * .5) var(--surface-hue))
--border: oklch(from var(--foreground) l calc(c * .54) h / calc(2% + 20% * var(--contrast)))
```
Light theme flips only `--surface:.995`, `--foreground-lightness:.1`, `--surface-hue-offset:180`. Brand: `--brand-default:152.9deg 60% 52.9%` → `#3fcf8e` (dark `--brand-500:154.9deg 100% 19.2%` → `#006239`).

| Token | Value |
|---|---|
| Type scale | `--text-xs:.75rem` … `--text-base:.9375rem` (15 px) … `--text-5xl:2.875rem` (46 px), `--text-8xl:5.875rem` |
| Weights | `normal:450`, `medium:500`, `semibold:600` — body is **450**, not 400 |
| Tracking | `tighter:-.05em`, `tight:-.025em`, `wide:.025em`, `widest:.1em` |
| Radius | `xs .166667rem, sm .333333, md .5rem, lg .666667, xl 1rem, 2xl 1.33333, 3xl 2rem` |
| Spacing | `--spacing:.25rem` (4 px grid) |
| Shadows | `--button-shadow-raised: var(--button-shadow-drop), inset 0 1px 0 0 hsl(…/4%), inset 0 0 0 1px hsl(…/6%), inset 0 0 0 1px hsl(…/10%)` — a 3-layer *inset* bevel |
| Width | `.section-container{max-width:var(--container-7xl)}` = 80rem = **1280 px**, `padding-inline: 24/48/96 px` |
| Fonts | Inter (sans), Manrope (`--font-heading`), Source Code Pro (mono) |

### 3.2 resend.com
| Token | Value |
|---|---|
| Display | `domaine` 400/500/700 — h1 `4rem`→`6rem`, `leading-[100%]`, `tracking-[-0.01em]` |
| UI | `aBCFavorit` 400/500; `inter` variable as fallback; `commit-mono` for code |
| Gradient text | `.effect-font-gradient{-webkit-text-fill-color:transparent;background:linear-gradient(to bottom right,#fff 30%,#ffffff80);background-clip:text}` |
| Emboss | `.effect-font-hero{-webkit-text-stroke:.4px #ffffff80;-webkit-text-fill-color:transparent;text-shadow:-1px -1px #fff3,1px 1px #0000001a}` |
| Palette | Radix slate/gray **alpha** scales on black, each value shipped 3×: sRGB hex, `color(display-p3 …)`, and light/dark pair (`--slate-a6:#d6ebfd30` / `--slate-a12:#fcfdffef`) |
| Radii | `rounded-3xl` (24 px) sections, `rounded-2xl` (16 px) cards |
| Shadow | `--shadow-button:0px 0px 4px #ffffff0f, 0px 1px 14px #ffffff1f, 0px 3px 32px #ffffff2e` (white glow, not black) |
| Width | `max-w-5xl` 1024 px / `md:max-w-7xl` **1280 px**, `px-6` |
| Durations | `--default-transition-duration:.15s`; observed histogram `.2s`(24) `.15s`(13) `.3s`(12) `.5s`(8) `.36s`(8) |

### 3.3 tailscale.com — the printed-page cousin
| Token | Value |
|---|---|
| Paper | `--color-neutral-50:#faf9f8`, `-100:#f9f7f6`, `-200:#f7f5f4`, `-300:#eeebea`, ink `-800:#2e2d2d`, `-950:#1f1e1e`, `--color-black:#181717` |
| Accent | `--color-blue-500:#4b70cc`, `-300:#85aaf5`, `-100:#cae0fc` |
| Spacing | `:root{--spacing:.0625rem!important}` → **1 px is the unit**; `p-32` = 32 px, `mt-64` = 64 px, `gap-8` = 8 px |
| Type | `display-sm 2.5rem/1.1/500/-0.01em`, `display-lg 3rem`, `title-sm 1.125rem/1.2/500`, `body-md .875rem/1.5/400`, `button-md 1rem/1/500`, `mono-sm .875rem/1/500 + uppercase + .05em` |
| Sticky nav | `transition-transform duration-200 ease-in-out motion-reduce:transition-none` |
| Width | `max-w-[1360px]` / `md:max-w-[1440px]`, `px-24 md:px-64` → 1312 px content |
| Easing | **8 cubic-bezier total**, 4 of them `(.4,0,.2,1)`, 2 `(.4,0,.6,1)` (pulse), 2 `(0,0,.2,1)` |

---

## 4. Motion inventory

### 4.1 Supabase
| # | Element | Property | Dur | Easing (exact) | Trigger | Communicates | Quoted line |
|---|---|---|---|---|---|---|---|
| S1 | Nav right cluster | opacity | .3 s + 300 ms delay | default | load | "chrome arrives second" | `opacity-0 animate-fade-in scale-100! delay-300` |
| S2 | Product card art | opacity 1→.8 | 150 ms | default | hover | card is pressable | `transition-opacity group-hover:opacity-80` |
| S3 | Storage card chip rail | `transform: translate(0→-100%)` | **35 s** | `linear` | **hover only** | "there is more in here" | `class="… pause animate-marquee motion-safe:group-hover:run will-change-transform"` + `.pause{animation-play-state:paused}` `.run{animation-play-state:running}` |
| S4 | All buttons | bg/border/color/`scale` | 200 ms | `cubic-bezier(.22,1,.36,1)` | hover→press | 38 px target, tactile | `ease-[cubic-bezier(0.22,1,0.36,1)] duration-200 transition-[background-color,border-color,color,scale] … motion-safe:active:scale-[0.97]` |
| S5 | Panels / drawers | transform X | .2 s out / .25 s in | `--ease-move:cubic-bezier(.87,0,.13,1)` | click | spatial direction | `--animate-panel-slide-right-in:panelSlideRightIn .25s var(--ease-move)` |
| S6 | Overlays | opacity+scale | .3 s | `--ease-enter:cubic-bezier(.16,1,.3,1)` | click | "enters from you" | `--animate-overlay-show:overlayContentShow .3s var(--ease-enter)` |
| S7 | Skeleton | opacity 1→.5→1 | 2 s ∞ | `cubic-bezier(.4,0,.6,1)` | idle | streaming | `--animate-pulse:pulse 2s cubic-bezier(.4,0,.6,1) infinite` |
| S8 | Overflow containers | mask edge fade | scroll-linked | `linear` | scroll | content continues off-edge | `@supports (animation-timeline:scroll()){.scroll-fade-x{…animation-timeline:scroll(self inline);animation-range:0 48px,calc(100% - 48px) 100%}}` |
| S9 | Hero glyph lines | `stroke-dashoffset`/clip | 1.8 s+2.4 s | `linear` / `cubic-bezier(.4,0,1,1)` | `[data-glyph-lines-ready]` | *defined, not in home HTML* | `--animate-reveal-hatch:reveal-hatch 2.4s cubic-bezier(.4,0,1,1) 1.8s both` |

### 4.2 Resend
| # | Element | Property | Dur | Easing (exact) | Trigger | Communicates | Quoted line |
|---|---|---|---|---|---|---|---|
| R1 | Header | opacity + translateY(-16→0) | **1 s** | `ease-in-out` | load | "curtain up" | `--animate-header-slide-down-fade:header-slide-down-fade 1s ease-in-out` |
| R2 | Hero copy block | opacity + translateY(16→0) | **1 s** | `ease-in-out` | load | copy settles | `--animate-hero-text-slide-up-fade:hero-text-slide-up-fade 1s ease-in-out` |
| R3 | Spline cube | opacity + `scale(.7→1)` | **1 s** | `ease-in-out` | load (after async chunk) | object "lands" | `--animate-webgl-scale-in-fade:webgl-scale-in-fade 1s ease-in-out` |
| R4 | Active feature card `::before` | `rotate(0→360deg)` | **6 s** ∞ | `linear` | `[data-active]` | "this one is live" | `.…before:animate-disco-border …before:bg-conic …before:w-[400px]` + `@keyframes disco{0%{transform:translateY(-50%)rotate(0)}to{transform:translateY(-50%)rotate(360deg)}}` |
| R5 | Testimonial rail | `translate(0 → -100% - 32px)` | **180 s** ∞ | `linear` | idle | "many customers" | `--animate-scroll-x:scroll-x 180s linear infinite` |
| R6 | Terminal caret | opacity | 1.2 s ∞ | `ease-out` | idle | "typing is happening" | `animate-caret-blink motion-reduce:animate-none` + `@keyframes caret-blink{0%{opacity:1}20%{opacity:0}50%{opacity:0}70%{opacity:1}to{opacity:1}}` |
| R7 | Three loading dots | opacity .2→1 at 20 % | 1 s ∞, delays .1/.2/.4 | `ease-in-out` | idle | queue progress | `--animate-plop:plop 1s ease-in-out .1s infinite` (…plop2 .2s, plop3 .4s) |
| R8 | Scroll container hairline | `box-shadow` | scroll-linked | `linear` | scroll(self) | "list scrolls" | `.scroll-shadow-line{animation:linear both scroll-shadow-line;animation-timeline:scroll(self)}` |
| R9 | Mobile edge fade | `mask-image` stops | scroll-linked | `linear` | scroll, `≤md` | edge affordance | `@supports (animation-timeline:scroll()){.max-md\:scroll-fade-x{animation:linear both scroll-fade-x;animation-timeline:scroll(self inline)}}` |
| R10 | Hero light layers | `filter:brightness` 100→125, opacity | 300 ms / 500 ms | default | highlight flag | light follows the object | `"brightness-125 duration-300"` vs `"opacity-80 transition-opacity duration-500"` |
| R11 | Check-in-badge (send demo) | scale + clip-path | .42 s / .3 s / .9 s | `cubic-bezier(.16,1,.3,1)`, `(.36,.66,.6,1)` | simulated send | success | `--animate-success-check:success-check .3s cubic-bezier(.36,.66,.6,1) .38s both` + `@keyframes success-check{0%{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0)}}` |
| R12 | Rejected-email shake | translate ±6px | .3 s | `linear` | error state | failure | `@keyframes rejected-shake{15%{transform:translate(-6px)}30%{transform:translate(5px)}45%{transform:translate(-4px)}…}` |

### 4.3 Tailscale (the whole inventory)
| # | Element | Property | Dur | Easing | Trigger | Communicates | Quoted line |
|---|---|---|---|---|---|---|---|
| T1 | Streamed media placeholder ×4 | opacity 1→.5→1 | 2 s ∞ | `cubic-bezier(.4,0,.6,1)` | load | "media is coming" | `h-64 border-neutral-600 animate-pulse rounded-lg` |
| T2 | Sticky nav | transform | 200 ms | `ease-in-out` | scroll | hide-on-scroll | `sticky top-0 transition-transform duration-200 ease-in-out motion-reduce:transition-none` |
| T3 | Agent/product cards | `scale` 1→`--agent-hover-scale` | default | default | hover **and** focus-visible | target alive | `motion-safe:[&:hover]:scale-[var(--agent-hover-scale)]:hover` + `[--agent-hover-scale:1.03]` (1.01 for two agents) |
| T4 | Links / tabs | `color`, `background-color` | 150–200 ms | `ease-in-out` | hover | cheap feedback | `transition-[color] duration-150` |
| T5 | Mobile nav backdrop | opacity | 300 ms | default | menu open | dim the page | `…opacity-0 transition-opacity duration-300` |
| T6 | Copy button check | `stroke-dashoffset:1→0` | 400 ms | `ease-out` | copy | "it worked" | `.copy-button.copied .check-icon path{stroke-dasharray:1;stroke-dashoffset:1px;animation:.4s ease-out forwards draw-check}` |
| T7 | Logo marquee (mobile) | `translateX(var(--marquee-travel))` | **45 s** | `linear` | `[data-running=true]` | *global CSS; not in home HTML* | `.motion-safe\:data-\[running\=true\]\:animate-logo-marquee[data-running=true]{animation:var(--animate-logo-marquee)}` |

---

## 5. Load + scroll choreography

| | Load order after first paint | Total ms to "alive" |
|---|---|---|
| Supabase | everything static → nav cluster fades at **300 ms** (ends 600 ms) → cards/marquees await cursor. No stagger system, no entrance for h1. | **600 ms**, then hover-driven only |
| Resend | header (−16 px), hero copy (+16 px) and cube (`scale .7`) all fire simultaneously at paint, **1 s each, `ease-in-out`, no `both`, no stagger**; cube real content arrives later (async chunk); mobile gets `<video autoPlay loop muted playsInline 225×225 poster="/static/cube-fallback.jpg">` with **no `src` in HTML** (JS injects it) | **1000 ms** for the copy; cube whenever the 516 KB `.splinecode` + runtime land |
| Tailscale | SSR text at first paint; **four `animate-pulse` skeletons** where the hero diagram should be; RSC stream swaps them in; no entrance animation anywhere | **~0 ms** (text) / stream-dependent (diagram) |

**Scroll:**
- No site uses `position: sticky` scenes, pinned sections, parallax, counters or scroll-scrubbed video. Resend's hero is `md:h-screen md:max-h-[950px]` — a fixed-height block, not a pinned scene.
- The only scroll-driven motion is **native `animation-timeline`** (no JS): Supabase `scroll(self inline)` masks + `@keyframes scroll-fade-start{0%{--scroll-fade-start:0px}to{--scroll-fade-start:32px}}` registered via `@property --scroll-fade-start{syntax:"<length>";inherits:false;initial-value:0}`; Resend `scroll-shadow-line` / `scroll-shadow-line-y` (box-shadow appears only mid-scroll), all behind `@supports (animation-timeline:scroll())`.
- Tailscale: `html{scroll-behavior:smooth}` + `data-scroll-behavior="smooth"` attribute. That is the whole scroll story.

---

## 6. Micro-interactions

| Interaction | Site | Mechanism | Exact detail |
|---|---|---|---|
| **Copy → "Prompt copied!"** | Resend | `navigator.clipboard.writeText` then label + icon swap, revert `setTimeout(…,2e3)` | copies `Fetch and follow the instructions at https://resend.com/setup.md to set up Resend for me.`; button has `aria-live="polite"` |
| Copy → checkmark draw | Tailscale | SVG `stroke-dasharray:1; stroke-dashoffset:1px → 0` | `.copy-button.copied` class only; 400 ms |
| Hover-runs marquee | Supabase | `animation-play-state` toggled by `group-hover` | `.pause`/`.run`, wrapped in `motion-safe:` so it never runs under reduce |
| Tilt-free card scale | Tailscale | `scale` var per card | `--agent-hover-scale:1.03`, and `:not(:has([data-agent]:hover)) > [data-agent]:focus-visible` so keyboard focus scales only when nothing is hovered |
| Button press | Supabase | `scale:.97` on `:active` | `motion-safe:active:scale-[0.97]` |
| Inversion hover | Resend | icon `invert-0 → invert-100`, `opacity` | `group-hover:invert-100` on a black pill |
| Tab switch | Resend | CSS `[data-active]` ×3 groups | 4 `data-active=""` in HTML; the lit conic border only exists on the active card |
| Reference site has no | — | cursor-follow, magnetic buttons, odometers, skeletons-per-section, `clipboard` toasts beyond the above | Resend's toast component exists (`showToast`) for the clipboard *failure* path |

---

## 7. Background liveliness

| Site | Layers | What they are | Reduced-motion path |
|---|---|---|---|
| Supabase | **1** | `bg-surface-75` + `bg-linear-to-b from-border to-border/50` card gradients + inline SVG product art. No grain, no canvas, no video | n/a |
| Resend | **5** | ① black page ② `bg-hero-1.jpg` 331,560 B (1920×1080, `mask-image:linear-gradient(to top, transparent 15%, black 25%)`) ③ `bg-light.avif` **600,584 B** (same mask) ④ Spline cube ⑤ header `after:bg-[url("/static/texture-btn.png")]` 7,703 B grain under `bg-black/60 backdrop-blur-md` + `before:backdrop-blur-2xl before:backdrop-brightness-200` masked to `mask-size:100% 1px` = a **1 px blurred glow rule** | `@supports`-free: layers are static images, so reduce is safe; the *animated* subset is paused (below) |
| Tailscale | **0 fade layers** | flat `#faf9f8`/white, 1 px `neutral-300` rules, Sanity SVGs. `backdrop-filter` used once | n/a |

Decorative weight on Resend's hero alone: **932,144 B of JPG+AVIF** behind a 516,349 B 3D scene — ~1.4 MB of atmosphere before any text is styled.

---

## 8. Reduced motion + perf

**Resend — the only real kill-switch (verbatim):**
```css
@media (prefers-reduced-motion:reduce){
  .animate-scroll-x,.animate-scroll-broadcast-x,.animate-disco-border,.animate-globe-spin{animation-play-state:paused!important}
  .animate-hero-text-slide-up-fade,.animate-header-slide-down-fade,.animate-webgl-scale-in-fade{animation-name:fade-in!important}
}
```
plus, for its view transitions (used on gallery/skills pages, not home):
```css
@media (prefers-reduced-motion:reduce){
  ::view-transition-group(.skill-email){animation:none!important}
  ::view-transition-image-pair(.skill-email){animation:none!important}
  ::view-transition-old(.skill-email){animation:none!important}
  ::view-transition-new(.skill-email){animation:none!important}
  ::view-transition-old(.skill-page-out){animation:none!important}
  ::view-transition-old(skill-panel){animation:none!important}
  ::view-transition-new(skill-panel){animation:none!important}
}
```
Note the strategy: **degrade the transform, keep the fade** (`animation-name: fade-in`) and **pause, don't remove** the loops.

**Supabase:** no `prefers-reduced-motion` *base* block at all — it gates with `motion-safe:`/`motion-reduce:` utilities, so every keyframe lives inside `@media (prefers-reduced-motion:no-preference){…}` (240 `@supports`, but zero global reduce reset). Under reduce, the marquee has no `animation` at all, while plain `transition`s still run unless a `motion-reduce:transition-none` class is present.

**Tailscale:** same utility approach, plus genuine `motion-reduce:hidden`, `motion-reduce:mx-12` on the marquee track:
```css
@media (prefers-reduced-motion:reduce){.motion-reduce\:mx-12{margin-inline:var(--spacing-12)}.motion-reduce\:hidden{display:none}}
```

**Layout-property animation:** none of the three animates `width/height/top/left` in shipping motion except two deliberate cases — Resend's forge bars use `transition:height 1s ease-in-out` (a chart) and Supabase/Resend animate `grid-template-rows` (0fr↔1fr) for disclosure panels (`transition-[grid-template-rows,opacity] duration-250 ease-out`). Everything else is `transform`/`translate`/`scale`/`opacity`/`clip-path`/`mask`/`box-shadow`.

**Perf shape:** Tailscale proves a 60 KB-gzip budget is enough for a tier-one feel (**46,124 B CSS**, 6 keyframes). Resend is the counter-example: 163,915 B gz CSS (≈55 KB of it is literal duplication), 4.5 MB JS, 8 woff2, 1.4 MB hero atmosphere. Supabase: 84,342 B gz CSS but 1.35 MB HTML and 2.5 MB JS.

---

## 9. The cheap liveliness playbook — 10 CSS-only techniques observed

| # | Technique | Exact recipe (quoted from source) | Where it goes on OUR home page |
|---|---|---|---|
| 1 | **Registered custom property driven by a scroll timeline** | `@property --scroll-fade-start{syntax:"<length>";inherits:false;initial-value:0}` + `@keyframes scroll-fade-start{0%{--scroll-fade-start:0px}to{--scroll-fade-start:32px}}` + `animation-timeline:scroll(self inline)` inside `@supports (animation-timeline:scroll())` | the horizontally-scrollable endpoint table: edges fade in as you scroll, no JS, degrades to an opaque mask |
| 2 | **Pause-by-default marquee that runs on hover only** | `.pause{animation-play-state:paused}.run{animation-play-state:running}` + `motion-safe:group-hover:run` + `@keyframes marquee{0%{transform:translate(0)}to{transform:translate(-100%)}}` | the provider strip inside the fold: still until a cursor enters the row |
| 3 | **1 px masked backdrop-blur as a "lit" hairline** | `before:backdrop-blur-2xl before:backdrop-brightness-200 before:[mask-size:100%_1px] before:[mask-repeat:no-repeat] before:mask-[0_calc(100%-7.5rem)]` | the rule under our masthead and under the first table header — a 1 px line that glows over scrolled content |
| 4 | **Gradient-clipped display text** | `-webkit-text-fill-color:transparent;background:linear-gradient(to bottom right,#fff 30%,#ffffff80);background-clip:text` (translate to paper: `#161a21 30%, rgb(22 26 33 / .62)`) | the H1's second line only — "4,500 endpoints" loses 38 % opacity toward the baseline |
| 5 | **Rotating conic gradient behind the active item only** | `group-data-active:before:bg-conic group-data-active:before:from-green-500 group-data-active:before:w-[400px] group-data-active:before:animate-disco-border` + `@keyframes disco{to{transform:translateY(-50%)rotate(360deg)}}` at `6s linear infinite`, with `scale-x-[1.5] blur-xs` | the *selected* catalog row (post-click state): a slow ultramarine arc behind one row, nothing else moves |
| 6 | **Scroll-shadow that exists only while scrolled** | `@keyframes scroll-shadow-line{0%{box-shadow:0 -1px #0000}.01%,to{box-shadow:0 -1px 0 0 var(--scroll-shadow-line-color)}}` + `animation:linear both scroll-shadow-line;animation-timeline:scroll(self)` | our index rows' internal scroll area (long provider lists) |
| 7 | **Pre-rendered loop video, loaded one viewport ahead** | `IntersectionObserver(rootMargin: innerHeight+'px 0px')` → `preload={loaded?"auto":"none"} src={loaded?src:undefined}`; second observer calls `video.pause()` offscreen; aborts entirely on `prefers-reduced-motion` **and** `navigator.connection.saveData` | a 6-second 320×200 loop of one live MCP handshake in the hero — 0 bytes until the user is near, paused when scrolled past |
| 8 | **Skeleton as the loading state, not a spinner** | `h-64 border-neutral-600 animate-pulse rounded-lg` + `--animate-pulse:pulse 2s cubic-bezier(.4,0,.6,1) infinite` | the anonymous-key status chip while `/api/key` resolves |
| 9 | **`stagger by index × step` on arbitrary children** | `animation-delay:calc(var(--forge-enter-delay,0s) + var(--forge-bar-order) * 12ms)` + `animation:.56s cubic-bezier(.22,1,.36,1) backwards forge-enter-grow` | the catalog's first 8 rows on first paint: `--row-i * 28ms`, 320 ms `cubic-bezier(.22,1,.36,1)`, `backwards` fill so nothing flashes |
| 10 | **Whole palette derived from one hue** | `--hue:157.5; --surface:.19; --elevation-step:.025` + `--border:oklch(from var(--foreground) l calc(c * .54) h / calc(2% + 20% * var(--contrast)))` | one ultramarine hue (224) + one parchment lightness → every rule, shade and hover tint we need, replacing ~40 hand-picked hexes |

Bonus that didn't make the ten: Resend's `--animate-scroll-x:scroll-x 180s linear infinite` — a marquee slow enough to read as "alive" rather than "moving".

---

## 10. Steal these 6

1. **The scroll-driven mask on our table edges** (Supabase #1). Place: the endpoint table's horizontal scroller and the provider `<ul>`; 30 lines of CSS, 0 JS, and it's the only motion on the page that responds to *reading* rather than hovering.
2. **Hover-only marquee** (Supabase #2). Place: the "152 providers" ticker in the fold's right column. Idle CPU is zero, `prefers-reduced-motion` gets a static row, and the pause→run transition is the cheapest "there's more" signal in this whole document.
3. **Pre-rendered loop video with the observer gate** (Resend #7). Place: one 320×200 panel in the hero showing a real `tools/call` round-trip. Copy the exact guard order — reduce-motion first, `saveData` second, then `rootMargin: 100vh`.
4. **Gradient-clipped H1 second line** (Resend #4). Place: our H1, second line only, ink → 62 % ink. Costs 3 declarations and is the single cheapest way to stop a printed page from looking photocopied.
5. **The `--hue` generator** (Supabase #10). Place: our token block — replace the hex list with `--ink/--paper/--accent-hue` + `oklch(from …)`. Pairs with the "no build step" rule because it's pure CSS math the browser does at parse time.
6. **1 px masked backdrop-blur rule** (Resend #3). Place: under the masthead, above the sticky column header. Gives the ledger a lit edge without a shadow, a border or a gradient stop.

## 11. Do not copy 3

1. **Resend's hero apparatus** — 516 KB `.splinecode` + a lazily-loaded runtime + 932 KB of masked JPG/AVIF for atmosphere, on a 4.5 MB JS payload. It buys one beautiful object and spends our entire 60 KB gzip budget eight times over; it also needs WebGL. There is no SwiftShader-proof version of this.
2. **Supabase's token system** — `oklch(from …)` relative color, 240 `@supports`, 51 keyframes, 1.35 MB of inlined RSC. It's excellent and it is *generated*: the CSS is a Tailwind v4 build artifact with a 540 KB stylesheet. Copy the *idea* (one hue, derived shades), never the artifact.
3. **Tailscale's streamed-skeleton hero** — the fold's largest visual is `h-64 … animate-pulse` until React streams it. On a static, no-build, no-hydration page that would mean a permanently grey box; it also puts our first catalog row below y=700 and makes the LCP a rectangle. Keep the restraint, drop the streaming.
