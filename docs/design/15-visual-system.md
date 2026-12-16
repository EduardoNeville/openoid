# 15 — Visual system v2: the instrument

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

Supersedes §2 of `14-home-personality-and-motion.md` (serif display, uppercase mono labels, 50 px field
are deleted here, not tuned). Values marked *(borrowed)* are quoted in `docs/design/research/01` and `/06`.
No webfonts, images, decorative gradients or build step. Light is the default; `[data-theme="night"]` is a
peer theme, not a filter. 390 px is a supported layout, not a fallback.

## 1. Surface and ink

**Cool neutral white.** Parchment (#f3efe5) reads as a printed page and fights the product: its yellow
cast shifts ultramarine toward violet-grey and turns good/warn/bad into vintage swatches, and at 9–13 px
it lowers the apparent contrast of 1 px rules. Near-black as the *default* maximises halation on 13 px
text and makes side-by-side price/status comparison harder in daylight. A near-neutral white leaves the
only chroma on the page to the accent and the three statuses — which is what an instrument needs. Dark
is #0b0d0f (near-black, not charcoal) for the same neutrality.

| role | light | dark | used for |
|---|---|---|---|
| page | `#f8f9fa` | `#0b0d0f` | body, top bar, table header |
| raised | `#ffffff` | `#121518` | panels, inputs, popovers, cards |
| subtle | `#eef1f3` | `#171b1f` | row hover, selected filter, code inline bg |
| hairline | `#e1e5e9` | `#22272c` | row separators, panel borders |
| hairline-strong | `#b6bec8` | `#363d45` | control borders, table header rule, pager |
| ink | `#0f1317` | `#e9ecef` | headings, body, primary text |
| ink-muted | `#59626d` | `#9aa4af` | labels, meta, secondary text, table headers |
| accent | `#1e3f9e` | `#8ba4ff` | links, primary button, focus, active nav |
| accent-hover | `#152e78` | `#a8baff` | button/link hover (darker light, lighter dark) |
| good | `#157347` | `#56c98f` | free, ok, running |
| warn | `#8a5a00` | `#e0b358` | provider key needed, slow |
| bad | `#b3261e` | `#f27d76` | error, failed run, destructive |

Nine base tokens plus three status colours are the whole palette; nothing else is a colour.

Contrast (computed, WCAG 2.1): ink/page **17.7:1** light, **16.4:1** dark. ink-muted/page **5.9:1**
light, **7.7:1** dark. accent/page **8.8:1** / **8.2:1**. Page text on accent **8.8:1** / **8.2:1**, so
`--page` is the on-accent colour in both themes. Control borders are 1 px `--hairline-strong` (1.8:1):
the label above the field, not the border, is what identifies it; the focus ring is the 8.8:1 signal.

## 2. Type

One family, no display face, one mono. The display serif (`h1`, `.brand`, card titles, `.stat .n`,
`.card-no`, `.empty-title`) is deleted — a serif headline over a data table is the magazine cue.

`--sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`
`--mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace`

| # | role | px | weight | letter-spacing | line-height | where |
|---|---|---|---|---|---|---|
| T6 | display | 36 (28 <640) | 600 | -.022em | 40 (34) | home `h1` only |
| T5 | readout / page title | 28 | 500 mono / 600 sans | -.015em | 34 | 3 stat values (mono); subpage `h1`, empty title (sans) |
| T4 | heading | 20 | 600 | -.01em | 26 | panel/section titles, `h2`, dialog title |
| T3 | body | 16 | 400; row title 600 | 0 | 24 | statement, prose, input text, catalog row title |
| T2 | data | 13 | 400; buttons/nav 500 | 0 | 18 | table cells, meta line, buttons, chips, pager, prices |
| T1 | label | 12 | 500 | .01em | 16 | field labels, table headers, panel labels, footer, status |

Six sizes, no exceptions. A seventh value (e.g. 14 px) is a bug; use T2. Numbers always carry
`font-variant-numeric: tabular-nums` (T5 stats also `slashed-zero`).

**Mono is allowed for values only:** prices, counts, ids, run ids, paths, elapsed ms, timestamps, code,
keyboard keys. Never for labels, nav, buttons, headings, statuses or body. Prices/ids are T2 mono;
the 28 px readout is T5 mono; the row index is T1 mono.

**Replacing the uppercase-mono micro-label** (.eyebrow, .brand-sub, .panel-title, .field label,
nav, `.tag`, `.badge`, `.open`, footer, table `th`, `.chip`, `.status`): use **T1, 12 px, 500, sentence
case, `--ink-muted`**. At 9–10 px with .1–.18em tracking, all-caps destroys word shape and is read
letter by letter; it also spends mono on prose, so real numbers stop looking special. Hierarchy moves to
size, weight, colour and space — three quiet signals instead of a costume. No `text-transform:
uppercase` anywhere; the only tracked text left is values.

## 3. Spacing, width, radius

4 px base, 8 px rhythm: `4 8 12 16 24 32 48 64` (`--s1`…`--s8`). Container `1200px`; gutter 24 px
(≥1000), 20 px (640–999), 16 px (<640). Section rhythm 48 px desktop / 32 px mobile; panel padding 20;
control gap 8; label→field 6; row padding-block 10.

Radius: **4 px** controls (button, input, chip, tag, notice) and **8 px** surfaces (panel, search group,
stat strip) — half/whole of one scale, no pills, no 0. 8 px is OpenRouter's `border-radius:.5rem` *(borrowed)*
on the catalog container; 4 keeps a 32 px control crisp and square-shouldered. Tables and rows are square
(they are ruled, not boxed). No shadows except a popover (`0 8px 24px rgb(0 0 0 / .12)`).

At 390 px this yields 358 px of content, a 28 px h1, stacked rows and a 3-up stat strip; there is no
horizontal scroll anywhere (the `min-width:560px` table scroller is deleted, tables re-flow at 640).

## 4. Components

### Chrome and controls

| component | values |
|---|---|
| top bar | 56 px (52 <640), sticky, bg `--page`, 1 px `--line` bottom; inner = container + gutter; brand T3/600 `--ink`, mark 14×14 `--accent` radius 4; nav T2/500 `--ink-muted`, gap 20, active `--ink` + 1 px `--ink` underline 2 px below; right: live dot 6 px `--good` + T1 status (hidden <640), "API key" secondary button, "GitHub ↗" ghost text |
| primary button | h 32 (40 <640), padding 0 12, radius 4, bg `--accent`, text `--page` T2/500, no border, hover bg `--accent-hover`, active `transform: scale(.98)`, 120 ms; disabled 40% opacity |
| secondary button | same box, bg `--raised`, 1 px `--hairline-strong`, text `--ink`, hover bg `--subtle`, border `--ink-muted` |
| ghost / icon | text only, h 32, T2/500 `--ink-muted`, padding 0 8, hover `--ink` + `--subtle` radius 4 |
| search | group h 44, radius 4, bg `--raised`, 1 px `--hairline-strong`, padding-left 12; input T3 16 px (iOS floor), placeholder `--ink-muted`; submit inside right: h 32, margin 6, padding 0 10, radius 4, `--accent`/`--page`, T2; `/` kbd T1 `--ink-muted` right of submit (hidden <760). Focus: border `--accent` + `box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 20%, transparent)`; no outline |
| form field | label T1/500 `--ink`, 6 px below; input h 36 (40 <640), radius 4, 1 px `--hairline-strong`, bg `--raised`, T3, padding 0 10; hint T1 `--ink-muted` 4 px below; error: border `--bad`, hint `--bad`; textarea T2 sans, min-h 88 |
| notice | radius 4, bg `--raised`, 1 px `--line` + 3 px left bar in `--good` / `--warn` / `--bad` / `--ink-muted`, padding 12 16, title T2/600 `--ink`, body T2 `--ink-muted`; no dashed variants |
| empty state | block padding 48 0, no box; title T4/600, body T3 `--ink-muted` max-width 46ch, one secondary button + one ghost link; text left-aligned, no illustration |

### Catalog and data

| component | values |
|---|---|
| catalog row | h 60 desktop, grid `40px minmax(0,1fr) 88px`, column-gap 12, padding-block 8, 1 px `--line` bottom, no outer box, no radius. Col 1: index T1 mono `--ink-muted`, tabular, right-aligned. Col 2: title T3/600 `--ink` (1 line) + meta T1 `--ink-muted` (provider · path · runnability). Col 3 **numeric column = price**, T2 mono tabular, right-aligned, `--ink` or `--good` for "free"; optional secondary "n runs" T1 mono `--ink-muted`. Hover: bg `--subtle`, index → `--ink`, 120 ms; no lift, no shadow, no left bar. <640: grid `minmax(0,1fr) auto`, index hidden, min-h 64, title may wrap 2 lines |
| stat / proof panel | raised surface, 8 radius, 1 px `--line`, grid 3 equal cols, 0 gap, padding 20; value T5 mono 500 `--ink` tabular + label T1 `--ink-muted` 4 px below; 1 px `--line` dividers between cols (inset 0, full height), no per-stat boxes. <640 stays 3 cols; labels wrap, value stays 28 |
| panel / card | bg `--raised`, 1 px `--line`, radius 8, padding 20, header = T1/500 `--ink-muted` label left + T2 action right, margin-bottom 12; optional title T4. No shadow, no nested panels, no coloured header |
| table | width 100%, `border-collapse: collapse`; th T1/500 `--ink-muted`, text-left, padding 8 12, height 36, 1 px `--hairline-strong` bottom, sticky with `--raised` bg; td T2, padding 10 12, 1 px `--line` bottom, `overflow-wrap: anywhere`; numeric/price/id cells mono tabular, right-aligned, fixed width 72–96; row hover bg `--subtle`; no zebra, no vertical rules; <640: each row becomes a 2-col label/value block, `th` hidden |
| pager | row gap 8, margin-top 16, 1 px `--line` top, padding-top 12; prev/next 32×32 radius 4, 1 px `--hairline-strong`, `--ink`, disabled 40%; range "1–30 of 4,501" T2 `--ink-muted` with figures mono tabular; "Page 1 / 151" T1; jump input 64 px wide h 32, hidden <560 |

## 5. Delete / keep

**Delete** — `.grain`/`body` radial-gradient dot background (a 6 px noise that dirties every hairline);
`--serif` and all seven uses; every `text-transform: uppercase` + `.08–.18em` tracking listed in §2
(nav, `.eyebrow`, `.brand-sub`, `.status`, `.panel-title`, `.tag`, `.badge`, `.open`, `th`, `.chip`,
`.field label`, `.req`, `.kv dt`, footer, `.tabs button`, `.landing-links`, `.step-no`, `.loading`,
`.results-head .mono`, `.ghost-btn`); `.search input { height:50px; border:1px solid var(--ink) }` and the
attached 50 px slab submit (replace with §4); the 136 px 3-column row and its serif index; `.tag::before/
::after` brackets; `h1 em`/`h1 .grad` italic-accent line and any `background-clip:text` gradient;
`.results-head { border-bottom:2px solid var(--ink) }` → 1 px `--hairline-strong`; dashed notices;
2 px rules as section separators (one rule weight: 1 px); the `min-width:560px` table scroller.

**Keep** — ultramarine as the single accent (hue kept, value retuned to `#1e3f9e` for screen contrast);
1 px hairlines as the whole structural language; tabular figures; the row = one endpoint with index,
title, provider, price; real counts above the fold; the 14×14 square mark; text-only chrome; dark mode;
the honesty of "free / provider price / open".

## 6. References

| site | property borrowed | exact value |
|---|---|---|
| Linear | 32 px control with 13 px label; title tracking *(research/06)* | buttons h 32, 13 px; titles -.012em → -.022em |
| OpenRouter | catalog container radius + numeric-column table *(research/01)* | `border-radius:.5rem` (8 px) on the table shell; price/context as right-aligned sortable columns |
| Vercel | 4 px space base; two-ring focus *(research/06)* | `--geist-space:4px`; `0 0 0 2px var(--ds-background-100), 0 0 0 4px var(--ds-focus-color)` |

## 7. Paste-ready tokens

```css
:root {
  color-scheme: light;
  --page:#f8f9fa; --raised:#ffffff; --subtle:#eef1f3;
  --line:#e1e5e9; --line-strong:#b6bec8;
  --ink:#0f1317; --ink-muted:#59626d;
  --accent:#1e3f9e; --accent-hover:#152e78;
  --good:#157347; --warn:#8a5a00; --bad:#b3261e;

  --sans:-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --mono:ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace;

  --t1:12px; --t2:13px; --t3:16px; --t4:20px; --t5:28px; --t6:36px;
  --s1:4px; --s2:8px; --s3:12px; --s4:16px; --s5:24px; --s6:32px; --s7:48px; --s8:64px;
  --r1:4px; --r2:8px;
  --w-page:1200px; --gutter:24px;
}
:root[data-theme="night"] {
  color-scheme: dark;
  --page:#0b0d0f; --raised:#121518; --subtle:#171b1f;
  --line:#22272c; --line-strong:#363d45;
  --ink:#e9ecef; --ink-muted:#9aa4af;
  --accent:#8ba4ff; --accent-hover:#a8baff;
  --good:#56c98f; --warn:#e0b358; --bad:#f27d76;
}
@media (max-width:999px) { :root { --gutter:20px } }
@media (max-width:639px) { :root { --gutter:16px } }

body { margin:0; background:var(--page); color:var(--ink);
  font:400 var(--t3)/24px var(--sans); -webkit-font-smoothing:antialiased; }
h1 { font:600 var(--t6)/40px var(--sans); letter-spacing:-.022em; margin:0; }
h2 { font:600 var(--t4)/26px var(--sans); letter-spacing:-.01em; margin:0; }
::selection { background:var(--accent); color:var(--page); }
:where(a,button,input,select,textarea,summary):focus-visible {
  outline:2px solid var(--accent); outline-offset:2px; border-radius:var(--r1); }
.num, .price, td.n, th.n { font-variant-numeric:tabular-nums; }
@media (max-width:639px) { h1 { font-size:var(--t5); line-height:34px; } }
```

## 8. What shipped, and where this spec was wrong

Implemented in `public/style.css` (full rewrite), `public/app.js` (`landing()`, `card()`),
`public/index.html` and `src/server.mjs` (the landing's figures are replaced server-side).

| spec said | shipped | why |
| display 36 px | **44 px** (28 at 390) | calibration measured the references at 44–72 px; 36 left the hero without presence at 1440 |
| three stats in the panel | stats + three fact rows | the panel stretched to the copy column's 274 px and 120 px of it was air; the rows are product truths, not slogans |
| — | `main { min-height: calc(100vh - 56px) }` | the short shell parked the footer at y=843; the app's first render moved it to 2,772 and the page scored **CLS 0.063**. Reserving the viewport brought it to **0.00008** |
| panel-title 12 px muted | **16 px / 600 ink** | docs sections ("1. Get a key") were labels; they are headings |
| — | `pre` wraps | the JSON schema and the curl block clipped mid-token at the panel edge |
| nav keeps four links | GitHub + Publish/About drop below 700 px | brand + Catalog + Docs + Sign in + Night is what fits at 390 px without a menu |

**Deleted after review:** the provider wire (P3). Forty names drifting between the results head and the
first row read as a second header; the panel already states the count. Its CSS, markup and twelve test
assertions went with it. The per-row `connector` badge went the same way: thirty identical pills are not
information.

Measured at 1440×900 after the rewrite: 7 distinct font sizes (was 13), **0 uppercase elements** (was 109
above the fold), mono only on paths/prices/ids, first catalog row at y=528, CLS 0.00008, no horizontal
scroll at 360 or 390 px, both themes rendering. CSS **6,569 B gz** (was 8,047), app 19,572, shell 2,850
= 29.0 KB of the 60 KB ceiling.
