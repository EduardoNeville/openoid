---
title: Two redesigns, measured
description: "The first design read as a print pastiche for measurable reasons, and the rewrite deleted it: here are the numbers on both sides."
date: 2026-12-14
---

## The first design took a position, and the position was print

The first version of this home page was a ledger: parchment ground, a serif display at 78 px weight
500, uppercase monospace micro-labels at 9 and 10 px with 0.1 to 0.18 em of tracking, a 50 px search
field with a solid ink border, two-pixel rules, no corner radius, and an h1 that faded to 62% ink by
its baseline. It read as a printed page being typeset, which was the intent, and as amateur, which
was not.

The useful part is that "amateur" was not a taste judgment but measurements, taken with
`tools/measure.mjs`, the repo's zero-dependency CDP harness, at 1440×900, DPR 1, in headless Chrome
159. Every number below is read out of the live DOM and sits in
`docs/design/research/13-calibration.md` or `docs/design/15-visual-system.md` §8.

## What the measurement said

- **101 of 128 above-fold text elements were under 10 px.** No reference in the set goes below 12 px
  above the fold; ours had four below it, down to 8.5 px. The nav and the primary button's label were
  both 10 px.
- **113 of the same 128 elements were monospace — 88%.** The three references ship two, zero and
  eleven. At 88% mono, a price stops looking like data because everything looks like data.
- **Thirteen distinct font sizes, twelve of them above the fold.** The set was 78, 26, 23, 18, 17,
  15, 13.5, 13, 10, 9.5, 9, 8.5 against 4, 6 and 6 on the three references. Four of those steps
  sat below 12 px.
- **Hairlines at 1.41:1 contrast.** The warm-grey rule (`#d1cbbf`) on parchment (`#f3efe5`) survives
  on paper and disappears on a backlit screen at 1 px.
- **109 elements were uppercase.** The references: 0, 0, 0.
- **The serif was never fetched.** Zero webfont requests; the h1 named EB Garamond, and CDP reported
  the resolved face as a platform font. On a host without it the headline falls back to Georgia and
  then Times, so the most expressive element on the page rendered differently on every machine.

Add the geometry: a 137 px catalog row carrying nine x positions and seven font sizes, against a
62 px two-line row on the closest reference. One radius in the document, on an avatar.

## The rewrite deleted before it designed

The second design is an instrument: cool neutral ground, one family, one mono, ultramarine as the only
chroma, 1 px hairlines as the entire structural language. Most of the work was removal.

- **Six type steps and a 12 px floor:** 12, 13, 16, 20, 28, 36. A seventh value is a bug; 14 px is a
  bug. The measured build still renders seven distinct sizes, down from thirteen, because the display
  shipped at 44 px — calibration put the references at 44 to 72 and 36 left the hero without presence
  at 1440.
- **Zero uppercase.** The tracked text that remains is values only.
- **Mono for values only:** prices, counts, ids, paths, elapsed milliseconds. Never nav, labels,
  buttons, headings or body.
- **One radius scale:** 4 px on controls, 8 px on surfaces, square on ruled rows. Contrast becomes
  arithmetic: ink on page 17.7:1, muted text 5.9:1, accent 8.8:1, control borders at 1.8:1 because
  the label above a field, not its border, identifies it.

Two things were deleted after review: a provider ticker that put forty names
between the results header and the first row, which read as a second header — its CSS, markup and
twelve test assertions went with it — and a per-row connector badge, because thirty identical pills
are not information.

## The bill, in numbers

- **CSS: 8,047 → 6,569 bytes gzip.** It is 18% smaller than the pastiche it replaced, because a
  six-step scale and one radius delete more declarations than they add. App JS measures 19,572 bytes
  gzip, shell 2,850: 29.0 KB of the 60 KB ceiling.
- **CLS: 0.063 → 0.00008.** The 0.063 was the shell, not the typography: the short shell parked the
  footer at y=843 and the first render pushed it to 2,772. Reserving the viewport with
  `main { min-height: calc(100vh - 56px) }` fixed it. A design can be right and still score badly on a
  layout bug.
- **First catalog row at y=528**, 0 uppercase elements above the fold (was 109), no horizontal scroll
  at 360 or 390 px, both themes rendering.

## Three places the spec was wrong

The display went to 44 px, not the 36 the spec asked for. Panel
titles at 12 px muted were labels pretending to be headings; they ship at 16 px, weight 600, full
ink. And `pre` wraps now, because the schema block and the curl snippet were clipping mid-token at
the panel edge — a detail no amount of type theory finds, only a screenshot at 1440.

## The rule we keep

A design claim without a number is a preference. "Reads amateur" is not actionable; "101 of 128 text
elements under 10 px" is a work item with a finish line. Every critique in `docs/design/research/`
is written that way, the same way this catalog refuses to publish a price it did not read from the
provider. Measure the fold, write the number down, change the number.
