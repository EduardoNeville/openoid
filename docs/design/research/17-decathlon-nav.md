# 17 — Decathlon.es navigation teardown (recovered)

**Provenance:** the lane that ran this timed out at 30 minutes without writing a file — it spent its
budget downloading 61 CSS and 27 JS chunks from web.archive.org instead of writing up what it had
already measured. The facts below were recovered from that lane's transcript and log; everything is
from the live `www.decathlon.es` HTML it fetched. **Mobile behaviour, the category-page filter sidebar,
and the search dropdown were not captured — marked unmeasured rather than inferred.** No tracked file
was changed by the failed lane.

## The navbar

Eight top-level triggers, in this order:

`Deportes · Mujer · Hombre · Niños · Equipamiento deportivo · Electrónica · Nutrición y salud · Descuentos`

Note what the first four are: three of them are **audiences** (Mujer, Hombre, Niños), not product
categories. The taxonomy mixes "what it is" with "who it is for", and the menu is the primary
navigation — there is no separate "all categories" page.

### Panel anatomy (measured on all eight)

| panel | HTML | link lists | primary | secondary | "Ver todo" | images |
|---|---:|---:|---:|---:|---:|---:|
| Deportes | 21,773 B | 8 | 12 | 43 | 8 | 1 |
| Mujer | 17,904 B | 8 | 7 | 41 | 7 | 1 |
| Hombre | 17,405 B | 8 | 7 | 39 | 7 | 1 |
| Niños | 21,725 B | 8 | 12 | 43 | 8 | 1 |
| Equipamiento deportivo | 22,278 B | 8 | 12 | 43 | 8 | 1 |
| Electrónica | 19,941 B | 8 | 12 | 32 | 8 | 1 |
| Nutrición y salud | 20,647 B | 8 | 9 | 43 | 8 | 1 |
| Descuentos | 21,439 B | 8 | 12 | 40 | 8 | 1 |

Every panel is between 17 and 22 KB of server-rendered HTML and carries **7 to 12 primary rows, 32 to
43 secondary rows, and one image**. That is the whole budget: the menu is finite because each section
is a curated list, not the catalogue.

### One panel in full (Deportes)

```
feature link        →  "Deportes" + arrow, links to /es/deportes      (the group root)
section 1  columns-1 → Ciclismo · Bicicletas eléctricas · Bicicletas · Ropa y equipación ·
                       Accesorios bicicleta · Componentes bicicleta · Ver todo
section 2  columns-1 → Running · Zapatillas hombre · Zapatillas mujer · Ropa hombre ·
                       Ropa mujer · Trail Running · Ver todo
section 3  columns-1 → Fitness cardio · Máquinas fitness · …
… 4 sections of primary+secondary rows, then:
thematic card columns-1 → one image, aspect-ratio 9-16, "Patinetes eléctricos"
```

So the shape is: **one feature link to the group root, then four link columns of (primary row +
its children + a "Ver todo" row), and one image card in the last column.** The primary rows are the
sub-sections; the secondary rows are what sits under them.

### Markup and accessibility (quoted)

- The triggers are real buttons, not links: `<button type="button" class="horizontal-menu-item__trigger" aria-label="Deportes" id="…-trigger-deportes" data-state="closed" aria-expanded="false" aria-controls="…-content-deportes" value="deportes">`.
- The panel is `<div id="…-content-deportes" aria-labelledby="…-trigger-deportes" data-state="closed" class="horizontal-menu-item__content" style="pointer-events:none">` — closed panels stay in the DOM with `pointer-events: none` and are flipped by `data-state`, which is the Radix navigation-menu pattern. That is why the whole taxonomy is in the initial HTML and the menu works before hydration.
- Layout is a grid: `grid grid-cols-4 grid-cols-m-8 grid-cols-l-5 grid-cols-xl-5`, with the link area at `grid__item-span-l-4` and the image card at `grid__item-span-l-1 grid__item-start-l-5`.
- Section wrappers are `horizontal-menu-section__wrapper--columns-1` (×4), `--columns-2` (×2), `--columns-4` (×4) — the column count is a per-section property, not a global one.

## What we take, and what we do not

**Take:**
1. **A finite, curated menu.** Every panel is a hand-listed set of 7–12 groups with their children and
   a "see all" escape. Ours is even easier: our taxonomy is 10 groups and 74 subjects, so a panel can
   show a whole group without truncation.
2. **Group root + sections + "Ver todo".** Our `See all N` row is the same mechanism, and it earns its
   place because our counts are real.
3. **The trigger is a `<button>` with `aria-expanded`/`aria-controls`**, and closed panels remain in the
   DOM. We get keyboard and no-JS behaviour from the same shape.
4. **The column count is per-section.** Our panels will have a 4-subject section and a 19-subject
   section (Social Platforms), so the layout must accept both without reflowing the panel.

**Do not take:**
1. **Audience as a top-level axis.** Decathlon's Mujer/Hombre/Niños are meaningless for us; our ten
   groups are all subject-matter, which is why our mapping validated so cleanly.
2. **Images in the menu.** One 9:16 card per panel is 20 KB of the 22 KB payload. Our identity has no
   imagery and our subjects are data, not products.
3. **A 22 KB panel.** Ours renders from the taxonomy module and live counts, so the markup is generated
   once and stays small.

## Unmeasured

Mobile behaviour of the same taxonomy (drawer, accordion or tabs); the category-page filter sidebar and
its result-count wording; the search dropdown's contents; every CSS timing value (the lane downloaded
the stylesheets but timed out before reading them). None of these block the design in
`docs/design/17-catalog-navigation-and-docs.md`, which derives the panel from the structure above and
from our own 10-group taxonomy.
