# 07 — Mosaic bento

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

## Thesis

The grid is generated from the data's own shape: a provider with 930 endpoints gets a tall tile, a
free tool gets a wide one, a single-endpoint provider gets a chip — so **scale is visible before it
is searched**, and the page cannot be mistaken for a wall of equivalent cards. It makes catalog
concentration legible at a glance, which an equal-weight card grid actively hides.

## References

- **Apple product pages (bento sections)** — unequal tiles that encode importance; the eye reads
  size as hierarchy before it reads any text.
- **Vercel AI SDK demos** — a grid where one tile is a live artifact and the rest are links; motion
  is confined to the live tile so the page stays calm.
- **Linear changelog** — a single column of dated entries with one wide media tile per release; the
  rhythm comes from alternating tile widths, not from decoration.
- **Figma community** — cover images at fixed aspect ratios inside a masonry flow, which keeps a
  heterogeneous set scannable.

## Primary screen (1440×900)

```
┌ Openoid ───────────────────────────────────────────────────────── 4,456 endpoints · 13 keyed ┐
│  [ find a tool ……………………………………………………… ]     Scrapers 1,023 ▾   Free only ☐        │
├───────────────────────────────┬───────────────────────────────┬────────────────────────────┤
│                               │                               │  Douyin            364     │
│   Scrapers                    │   Company search              │  ▸ 12 runnable             │
│   1,023 endpoints             │   312 endpoints               ├────────────────────────────┤
│   ▸ 611 runnable with a key   │   ▸ 0 runnable                │  Instagram   168           │
│   ▸ from $0.0001              │                               │  ▸ 44 runnable             │
│                               ├───────────────┬───────────────┼────────────────────────────┤
│   [ open → ]                  │  Twitter  93  │  Free  266    │  Crypto & DeFi     281     │
│                               │               │  $0 fixed     │  ▸ 88 runnable             │
├───────────────────────────────┴───────────────┴───────────────┴────────────────────────────┤
│  First provider tile at y=150 · first endpoint row reachable in one click · 30 tiles/screen  │
└───────────────────────────────────────────────────────────────── 1 of 5 · page 2 → ─────────┘
```

## The tiling rule

Tile size is derived, never authored:

1. `weight = log2(1 + endpoint_count)` — a 930-endpoint provider scores 9.9, a 1-endpoint provider
   scores 1. A log compresses the outlier so it dominates without swallowing the canvas.
2. `runnable = endpoints with a configured connector` — runnable weight is added as `0.5 × weight`,
   so a big-but-unusable provider outranks nothing it should not.
3. Tiers: `weight ≥ 8` → full-width row; `≥ 5` → half; `≥ 3` → one third; else chip. On a 12-column
   grid that yields roughly 30 tiles per screen.
4. Order is a **stable sort key**: `(tier desc, endpoint_count desc, id asc)`. The mosaic only
   reflows when a tier or count changes, not on every render, so it is stable across visits.
5. Ties are broken by id, never by recency, so the page does not shuffle under you.

It avoids "dashboard mush" by using **one tile per provider**, not one per endpoint — 117 providers
is a number a human can hold; 4,456 is not. Endpoints appear only after you enter a tile.

## Interaction

- **Pointer**: hover lifts a tile 1 px and reveals its top three endpoints inline; click opens the
  provider page (`/p/:id`), which is the register's list scoped to that provider.
- **Keyboard**: arrow keys move a focus ring across the mosaic in reading order, `⏎` enters a tile,
  `/` jumps to search, `f` toggles "free only", `Esc` returns to the mosaic.
- **2nd visit**: your last filter and page are restored; tiles you have run from get a small dot.
- **10th visit**: tiles you use most are promoted one tier (a personal `weight` bonus of +1, capped),
  so the mosaic slowly becomes yours.
- **100th visit**: the mosaic is mostly your working set; "show all providers" is the escape hatch.

## Scale

4,456 endpoints collapse to **117 tiles**, 30 per screen, so the catalog is 4 screens instead of 149
pages. Drilling in shows a 100-row page (26 ms to build 4,456 → <1 ms for 100), and search filters
locally in 2.8 ms. The mosaic itself is a CSS grid with `subgrid`-free explicit spans (measured:
supported, but spans are cheaper), so no layout JavaScript runs on scroll.

## Motion

- Tile → provider page: `startViewTransition` with the tile's rect as the shared element, 220 ms.
- Tier promotion (10th visit): 180 ms `ease-out` transform, once per session, never on first paint.
- Hover reveal: 120 ms opacity only.
- `prefers-reduced-motion: reduce`: no shared element, no transform — instant navigation, hover
  reveal becomes a static second line.

## Failure modes

- **It lies about importance.** Size encodes count, not usefulness: a 930-endpoint provider of
  near-duplicate scrapers looks essential. Mitigation: the tile states `runnable` count and `from`
  price, and the caption is never omitted — but a user skimming sizes will be misled.
- **It hides the long tail.** 1-endpoint providers are chips; a stranger looking for exactly that
  tool needs search, so the search field must be the loudest element on the page.
- **390 px**: a mosaic collapses to a single column of `provider · count · from`, which is
  effectively a list — acceptable, and cheaper than a horizontally scrolling grid.

## Verdict

**Yes.** Search sits in the first 90 px, 30 named tiles with counts and prices follow immediately,
and one click reaches a runnable endpoint. The honest caveat: the mosaic is a *map of supply*, not a
recommendation engine, and it rewards someone who wants to understand the catalog over someone who
just wants one tool.
