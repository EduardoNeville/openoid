# 12 — Reference teardown

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

Six marketplaces, fetched with `curl -sL` and counted from the returned HTML (`<nav>`, `<section>`,
`<input>`, `<button>`, `<a>`), first `<h1>`, and the first content links.

| site | what it is | structural idea worth adopting | what makes it feel rigid | evidence |
|---|---|---|---|---|
| **Hugging Face** `/models` | 1M+ model cards | **A dense, faceted result list is the product.** Filters are a left rail of counts; every row carries the 3 facts you sort by (downloads, likes, updated) as clickable columns | Filters are a wall: 5 `<input>`s and dozens of facets before you see a row on mobile; the row itself is text-only so scannability depends on reading | `h1="Models"`, nav 4, section 2, input 5, button 33, a 112 |
| **OpenRouter** `/models` | model gateway | **The catalog is one table you can sort by the thing that matters (price/context).** Model name links out, the numeric columns do the comparing | Almost no grouping or narrative; 89 buttons and 163 links flatten everything to equal weight, so nothing is recommended | `h1="Models"`, nav 3, section 1, input 1, button 89, a 163 |
| **Replicate** `/explore` | model marketplace | **Cards that show the artifact itself** (output images/video), so the demo *is* the listing | 274 links on the page; the grid has no price or latency signal, so "which is cheapest" is unanswerable from the index | `h1="Explore"`, nav 1, section 5, input 1, button 6, a 274 |
| **Smithery** `/` | MCP server directory | **Install is one line of text you copy**, not a modal flow. The connect snippet is the CTA | Hero copy ("Give agents more agency") precedes any catalog; entries read as logos, not capabilities | `h1="Give agents more agency"`, nav 1, section 2, button 0, a 34 |
| **Zapier** `/apps` | 10k+ app integrations | **Browse by job, not by vendor** — categories with counts, and a search that also accepts the task in plain words | 387 links and 7 `<nav>`s; the page is a link farm, and the fold is a marketing carousel rather than a way in | `h1="Apps and Software Integrations"`, nav 7, input 2, button 32, a 387 |
| **RapidAPI** `/hub` | API marketplace | not measurable | **The HTML is an empty shell** (1.7 MB, 0 links before JS), so the catalog is invisible to anything but a browser — a real cost we should not copy | 0 nav / 0 section / 0 a |

## Patterns worth adopting

1. **Numeric columns as the navigation** (Hugging Face, OpenRouter): price, runnability and latency as
   sortable columns beat decorative cards, because comparison is the actual job.
2. **One-line install as the CTA** (Smithery): for us that is a `curl` you can copy, plus the MCP
   connect string. No modal, no signup wall before you can see the command.
3. **Job-first entry** (Zapier): let the entry point accept a sentence ("get instagram comments"),
   then show the category it resolved to — the cheapest answer to the blank-page problem.

## Why marketplaces feel rigid

1. **Equal-weight card grids** — 4,456 endpoints cannot be equal; a 930-endpoint provider and a
   1-endpoint provider must not occupy the same tile.
2. **Filter rails that hide the catalog** — every facet you add pushes the first result down; at
   1440×900 the catalog must start above ~700 px.
3. **Pagination instead of progressive disclosure** — a page control is a promise you will look at
   the same list again; card counts, "load more" and instant local filtering keep momentum.
4. **Unlabeled icons and logo walls** — Replicate and Smithery lean on imagery; a tool market needs
   the verb, the price and the runnability, not the vendor's logo.

## The 1440×900 fold test

| site | what dominates above the fold | find a searchable item without scrolling? |
|---|---|---|
| Hugging Face | search + facet rail + first cards | **yes** — search is the first control |
| OpenRouter | table header + first rows | **yes** |
| Replicate | hero heading + media grid | **partly** — visuals first, no price |
| Smithery | marketing hero | **no** — catalog is below the fold |
| Zapier | carousel + category marketing | **no** — 387 links, no clear entry |
| RapidAPI | nothing (JS shell) | **not measured** |

## Verdict

The lesson for Openoid: **marketplaces fail at comparison, not at decoration.** The most valuable
structure is a compact, sortable surface where every row carries verb + price + runnability, entered
by a search that also accepts a sentence — and the first such row must sit above ~700 px at
1440×900.
