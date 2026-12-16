# 13 — Feasibility bench

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

Measured on this host, not estimated. Scripts in `/tmp/bench/` (scratch).

## Method

- Chromium `159.0.8154.6` (playwright build 1255), `--headless=new --no-sandbox --disable-gpu
  --virtual-time-budget=25000 --dump-dom file:///tmp/bench/bench.html`.
- The page builds **4,456 synthetic endpoints** (the real catalog size) and writes `RESULT k=v`
  lines into the DOM, which `--dump-dom` returns after JavaScript has run.
- Frame cost is measured as **main-thread work per scroll step** (`scrollTop += 200`, then force
  style/layout/geometry), p50 and p95 over 30 steps. It is *not* a paint or compositor benchmark:
  scrolling an `overflow:auto` box is largely compositor work, so these numbers say "how much
  JavaScript and layout a scroll step costs", not "FPS".

## Rendering 4,456 rows

| approach | nodes in DOM | build | scroll p50 | scroll p95 | verdict |
|---|---|---|---|---|---|
| plain DOM, every row | 4,456 | **26.5 ms** | 0.00 ms | 0.10 ms | **viable** — one page of 4.4k is a single 26 ms hit |
| windowed list, 40 rows | 40 | **1.5 ms** | 0.00 ms | 0.10 ms | **best** for continuous scrolling |
| one `<canvas>`, text grid | 1 | **188.9 ms** | — | — | **avoid** for text; 17× slower than plain DOM |

Conclusion: the DOM is not the bottleneck at this catalog size. 4,456 rows render in 26 ms, so a
**100-row page costs ~0.6 ms** and virtualisation is an optimisation, not a requirement. Canvas text
is the wrong tool; reserve canvas for marks (dots, heat), never for rows of text.

## Feature support (Chromium 159)

| feature | supported | fallback cost |
|---|---|---|
| `:has()` | ✅ | none needed |
| `:focus-visible` | ✅ | none needed |
| CSS nesting | ✅ | none needed |
| `subgrid` | ✅ | manual column widths |
| container queries | ✅ | media queries only |
| View Transitions (`document.startViewTransition`) | ✅ | instant swap, loses continuity |
| scroll-driven animations (`animation-timeline`) | ✅ | IntersectionObserver |
| `popover` attribute | ✅ | absolutely-positioned dialog |
| `<dialog>` | ✅ | custom overlay + focus trap |
| CSS anchor positioning | ✅ | manual coordinates |
| `color-mix()` reported unsupported | ⚠️ | likely a probe syntax artifact — verify before relying on it |

Verdict: **safe to bet on** — `:has()`, container queries, `subgrid`, View Transitions,
scroll-driven animation, `popover`, `<dialog>`. These remove most of the JavaScript a "rich" UI used
to need. Do not bet on anchor positioning without a fallback, and re-verify `color-mix()`.

## Client-side search

Filtering all 4,456 rows on `id`, `provider` and `category` for `insta`: **2.80 ms**, 891 hits.

That is one keystroke's worth of work, so **search must be local and instant** — no debounce, no
round trip, no spinner. The server `/public/v1/endpoints?q=` stays for cold loads and deep paging.

## Byte budget

| file | raw | gzip |
|---|---|---|
| `public/index.html` | 2,202 B | 1,066 B |
| `public/app.js` | 50,247 B | 14,154 B |
| `public/style.css` | 33,544 B | 7,136 B |
| **total** | **85,993 B** | **22,356 B** |

A no-build UI of this size ships in **22 KB gzipped**. Recommended ceiling for the redesign:
**60 KB gzip total, 120 KB raw**, with no framework. That is 2.7× headroom over today — enough for a
substantially richer interface without a build step.

## WebGL on this host

`getContext('webgl2')` succeeds, but the renderer is
`ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))` — a **software rasteriser**. There is no
GPU on this host, so real 3D frame times cannot be measured here and would be unrepresentative
anyway. Verdict: **unproven here; any 3D direction must ship a 2D fallback that is the default** and
be judged on a machine with a GPU.

## Safe to bet on

- **Local, instant search** (2.8 ms) — never block typing on the network.
- **Dense DOM lists** (26 ms for 4,456 rows; 100-row pages cost <1 ms).
- **CSS-only richness**: `:has()`, container queries, subgrid, scroll-driven animation.
- **View Transitions** for route and card→detail continuity, with `prefers-reduced-motion` opting out.
- **`popover` + `<dialog>`** for sheets and palettes — no library.
- **Not**: canvas text grids, hardware-dependent 3D, anchor positioning as a load-bearing layout.
