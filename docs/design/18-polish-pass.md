# 18 — The polish pass: catalog rows, rail, header, set-up line

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

The operator's verdict: the navigation is a step in the right direction but the site "still looks
amateur", including the catalog pages. The set-up line is fine in content but not in form; the docs and
the palette are approved. Evidence: screenshots of `/c/scrapers` and `/e/agentline--calls_id` at
1440×900 plus their computed values, against the calibration in `research/13-calibration.md`.

## What is actually wrong (measured, from the two screenshots)

| # | tell | where | fix |
| 1 | **Three styles on one meta line**: mono path, sans provider, sans category, all 12–13 px, separated by nothing but whitespace | every catalog row | provider moves to its own column; the meta line keeps category + path with a real separator |
| 2 | **"provider price" repeats on every row** | every row's price cell | delete it; the column header carries the meaning once |
| 3 | **No column header**, so "quote" and "from $0.0001" are unlabelled and the price column floats | results head | a sticky `list-head` row: Endpoint · Provider · Price |
| 4 | **Index number competes** at the same weight as the meta | every row | 12 px mono, `--line-strong`, right-aligned in a 32 px column |
| 5 | **Browser-default `<details>` triangle** and name+count run together ("Web Scraping & Browser 1,066") | rail | marker removed, custom chevron, name left and count right-aligned in its own column |
| 6 | **Active rail item is a bare left border** with no surface | rail | accent text + 2 px accent left border + `--subtle` background, radius 4 |
| 7 | **Counts do not align** down the rail (proportional glyphs, ragged right edge) | rail | fixed 56 px count column, `tabular-nums`, right-aligned |
| 8 | **Badges are inconsistent**: grey pill, then bare mono text, then yellow pill, then bare muted text | endpoint page badge row | every piece of metadata is a pill; the mono one gets the same pill treatment |
| 9 | **Cryptic stat labels**: "the provider's price", "tag", "input fields" | endpoint stat strip | "Price", "Tags", "Input fields" — the value carries the detail |
| 10 | **The set-up line is a full-bleed slab** that reads like a system alert | home | an inline command chip inside the hero column, max ~520 px, `--subtle`, radius 4 |
| 11 | **The Search button dominates the header** as a solid ultramarine block | masthead | ghost button with a `⌘K` hint, so it reads as a shortcut, not the primary action |
| 12 | **A generated sentence with no information**: "Endpoints in this category." | category header | drop it; show the real description when the category has one |

## The target

**Catalog list = a ruled table, not a card list.** Header row, then rows of
`32px | minmax(0,1fr) | 160px | 120px` — index, endpoint, provider, price — with the price column
right-aligned in mono tabular and the provider truncated to one line. 56 px rows, `--subtle` hover, no
left bar, no lift, no shadow. The row answers "what is it, who serves it, what does it cost" left to
right, once.

**Rail = an index with two columns.** Name and count, counts aligned, groups separated by a 1 px rule,
children indented with the active one surfaced. The chevron is ours, not the browser's.

**Header = quiet chrome.** The palette trigger is a ghost button with a `⌘K` kbd hint; the status stays
12 px muted; the active nav item keeps its 2 px accent underline.

**Set-up line = a command, not an alert.** One line inside the hero column, mono, on `--subtle`, with a
ghost Copy button, and it must not exceed the hero column's width.

## Contract (frozen: one lane writes markup, one writes CSS)

```
catalog        div.catalog-layout > aside.rail + div.catalog-main
list head      div.list-head > span + span + span.n          (Endpoint · Provider · Price)
row            article.card > div.card-no + div.card-body + div.card-prov + div.card-aside
                 div.card-body  > h3 > a  +  div.card-meta > a.cat-link + span.sep + span.path
                 div.card-prov  > a  (provider name, one line, truncated)
                 div.card-aside > span.price  (mono, tabular, right)
rail           aside.rail > details.rail-group > summary > span.rail-name + span.rail-count
                 children: a > span.rail-name + span.rail-count, active link gets class="on"
rail chips     ul.rail-chips > li > a
set-up line    p.setup-line > span.setup-cmd > b + button.ghost[data-action=copy]
palette trigger button.palette-open[data-palette-open] > span + kbd
badges         span.badge  and  span.badge.badge-mono  (all metadata, uniformly)
stats          div.stats > div.stat > span.n + span.l
```

Sizes: row title 16/600, meta 12, provider 13, price 13 mono, index 12 mono, list head 12/500 muted,
rail name 13, rail count 12 mono tabular, stat value 28 mono, stat label 12.
Only the six type sizes from `15-visual-system.md` may be used. No uppercase. No shadows. No new
keyframes.

## Acceptance

1. No element in a row repeats information another element in that row already carries.
2. Every numeric column is `tabular-nums` and right-aligned, and its header sits directly above it.
3. `/c/scrapers` at 1440×900: first row still above y=700, no horizontal scroll at 360 or 390.
4. The rail's counts form a straight right edge, and the browser's default marker is gone.
5. The set-up line is no wider than its hero column.
6. Contrast: every text/background pair ≥ 4.5:1; hairlines ≥ 1.5:1 (they are decoration, not text).
