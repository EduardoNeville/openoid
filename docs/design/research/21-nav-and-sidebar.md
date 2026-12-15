# 21 — Headers and sidebars, measured

**Provenance:** the two lanes assigned to this both timed out at 30 minutes without writing a file
(they over-fetched site assets and never produced output; no tracked file was touched). What follows is
my own measurement pass with `tools/measure.mjs`, which loads each site in a real browser and reads
computed values. **Coverage is honest and thin: 6 headers, 2 sidebars.** Everything is labelled
measured or unmeasured; nothing here is inferred from a screenshot I did not take.

## Headers (measured, 1440×900)

| site | height | position | background | border-bottom | shadow | links+buttons | search in header |
|---|---:|---|---|---|---|---:|---|
| supabase.com | 56 px | static | transparent | 0 | none | 13 | no |
| vercel.com | 64 px | sticky | transparent | 0 | none | 88 | no |
| raycast.com | 64 px | absolute | transparent | 0 | none | 0 (client-rendered) | no |
| linear.app | 72 px | relative | transparent | 1 px `rgba(255,255,255,.08)` | none | 12 | no |
| stripe.com | 76 px | relative | transparent | 0 | none | 14 | no |
| github.com | 111 px | relative | transparent | 0 | none | 67 | **yes** |

What the numbers say:

1. **56–76 px is the whole range.** Ours is 56 px, at the bottom of it — that is not the problem.
2. **Not one of them puts search in the header**, except GitHub, and GitHub's header is 111 px because
   it is two stacked rows. The leaders treat search as a *palette* or a *page-level* field, not a
   header control. We already do both (a `⌘K` trigger and a page field), so this is confirmation, not
   a gap.
3. **Every header is transparent with no shadow and (mostly) no border.** Where there is a boundary it
   is a 1 px hairline at 8% opacity, which is exactly the `--line` treatment we use. No drop shadows
   anywhere in the set — the "elevated header" is not a 2026 pattern.
4. **Sticky is not universal.** Vercel is sticky, Linear and Stripe are `relative`, Supabase is
   `static`. So stickiness is a per-product decision, not a convention to copy blindly.

**Unmeasured:** openrouter.ai and resend.com did not return in the pass; whether any of these condense
on scroll, their mobile collapse, and their active-item treatment.

## Sidebars (measured)

| site | width | position | links | active treatment |
|---|---:|---|---:|---|
| tailwindcss.com/docs | 240 px | static | 198 | transparent background, dark ink, **0 radius, 1 px left border** |
| vercel.com/docs | 300 px | relative | 75 | not resolvable (no `aria-current` on the rendered item) |

So: **240–300 px wide**, and the only active treatment I could read is a **1 px left border with no
background** — which is what we had before this week, and what we deliberately moved away from toward a
2 px accent border *plus* a surface. Ours is the more emphatic choice; the reference is quieter.

**Unmeasured:** Stripe and Supabase docs expose no element matching a sidebar (client-rendered), so
scroll behaviour, separator recipes, expand/collapse motion, and hover states are **not** measured for
any site in this set. Any claim about "what the leaders do for sidebar motion" would be invention, so
this file makes none.

## What this means for the two decisions

**The header.** We are already inside the measured convention: 56 px, transparent, hairline boundary,
no shadow, search as a palette plus a page field. "More cutting edge" therefore is **not** a taller or
fancier masthead. The modern move the references point at — a persistent second row that carries the
context of the page you are on — is what Linear, GitHub and Vercel do in their *product* surfaces
(issue lists, search results, dashboards) rather than on their marketing pages. For us that row is the
catalog bar: breadcrumb, applied facets, result count, all sticky under the 56 px masthead, so that
filtering and the count stay reachable while you scroll 4,501 rows.

**The sidebar.** The measurement says the reference is *quieter* than us, not louder. So "more
innovative" here should mean more **useful** and better **signposted**, not more decorated: a real
facet rail with sticky group labels, honest counts, an active indicator that moves rather than jumps,
a scroll fade so a long rail does not end in a hard cut, and separators that draw once on load. Those
are the details that read as craft without adding a single shadow.

Both are specified in `docs/design/19-filters-and-nav.md`, together with the filter system that
`22-filters.md` measured.
