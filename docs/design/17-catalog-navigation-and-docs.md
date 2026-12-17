# 17 — Catalog navigation, the palette, and the docs platform

> **Historical design record (pre-cutover).** Node no longer executes tools; tool routes live at the gateway (https://gateway.openoid.dev).

Supersedes the navigation and docs decisions in `16-agent-surface.md` (a standalone `/categories` page
and a hand-rolled `/docs` + `/blog`). Evidence: `research/17-decathlon-nav.md`,
`18-docs-platforms.md`, `19-command-palette.md`, `20-taxonomy.md`.

## The one decision everything else follows from

**One taxonomy, three surfaces.** `public/taxonomy.mjs` is the single source of the 10 groups and
their 74 subjects; the navbar mega-menu, the catalog sidebar and the Command+K palette all render from
it. Verified against the live API: 74 subjects, each in exactly one group, no duplicates, no invented
names, group totals summing to exactly 4,501, every group between 2.2% and 23.7% of the catalog.

| group | endpoints | subjects |
|---|---:|---:|
| Web Scraping & Browser | 1,066 | 3 |
| Social Platforms | 936 | 19 |
| Company, People & Jobs | 607 | 9 |
| Finance & Crypto | 374 | 3 |
| Data & Developer Tools | 366 | 6 |
| Commerce & Marketplaces | 361 | 8 |
| Media & Gen-AI | 259 | 4 |
| Search, Ads & Research | 242 | 10 |
| Travel, Maps & Cars | 191 | 7 |
| Agent & Communication | 99 | 5 |

Counts are always derived from `/public/v1/categories` at render time, never hardcoded: a subject that
gains or loses endpoints must not require a code change. The module exports the mapping; the counts
come from the caller.

## 1. Home: the set-up line

The home page states what an agent does to connect, and lets you copy it:

```
$ set up https://openoid.dev/SKILL.md
```

- One line, mono, on a `--subtle` strip with a copy button (the existing `data-action="copy"`
  handler, which already flashes and reverts after 1.6 s).
- The origin is `PUBLIC_URL` in `public/app.js` — already hardcoded to the canonical production
  origin, so the line is correct behind the tunnel and on the tailnet preview alike.
- It sits under the hero CTA, above the search field, so it is inside the first viewport at 1440×900
  and above the first catalog row.
- Server-rendered too: `index.html` carries the same line in the shell so a crawler and a no-JS
  reader see it.

## 2. Categories as navigation, not a page

Decathlon's pattern, scaled to 74 subjects: **the menu is the index.**

- **Navbar mega-menu.** `Catalog` becomes a trigger. Hover or click opens a full-width panel:
  left column = the 10 groups (each a link to its first subject); right = the subjects of the hovered
  group in a 3-column list, each with its endpoint count in mono, plus a `See all N` row. Panel is
  `--raised`, 1 px `--line`, radius `--r2`, no shadow. Escape closes, `aria-expanded` tracks state,
  the trigger is a `<button>`.
- **Catalog sidebar.** On `/` and `/c/:id`, a left rail lists the 10 groups with their subjects
  collapsible under them; the current subject is `.on`. Below 900 px it collapses into a
  horizontally scrollable chip row (the same one the palette groups by).
- **`/c/:id` keeps working** — it is the destination, not a separate index page. `/categories`
  redirects to `/` (301) rather than 404ing, because the URL was live for a day.
- Delete `viewCategories` and the `/categories` route from the app and the server; the counts it
  showed live on in the sidebar and the palette.

## 3. Command+K

Zero dependencies, per `research/19-command-palette.md`:

- One `<dialog>` opened with `showModal()`, toggled by `Cmd/Ctrl+K` (ignoring `isComposing`) and by a
  masthead `Search` button with `aria-haspopup="dialog"`. `/` is **not** hijacked — the page already
  has a search form.
- Results are grouped by **category**, max 3 rows per group, with `Show all N in {Category}` when a
  group has more; that navigates to `/c/{id}?q={query}` and closes. Empty query shows `Recent` (last 5,
  `localStorage`, only when non-empty) and the 74 subjects by count.
- Keyboard: `ArrowUp/Down` clamp, `Home/End`, `Enter`, native `Esc`, `aria-activedescendant` on the
  input, `aria-selected` on the active option, active row scrolled with `block: 'nearest'`.
- A visually-hidden `role="status"` announces `N results in M categories`, debounced 250 ms; the list
  itself is not a live region.
- The index is built once by `tools/build-palette-index.mjs` into `public/palette-index.json`
  (id, name, provider, category, tags), fetched **on first open** and cached in memory — never on page
  load. Budget: ~64 KB gzip, which is a deliberate exception to the 60 KB page budget because it is
  not part of a page load.

## 4. Docs and blog move to Zudoku

`research/18-docs-platforms.md` evaluated fifteen platforms and built the winner. **Zudoku 0.94.1
(MIT)** is the only option that is open source, emits static files, and ships docs **and** a blog
**and** a changelog **and** an OpenAPI reference **and** static search **and** `.md` twins — all from
markdown in git, built in CI. Mintlify was rejected at $450–540/mo with no blog; Fern, GitBook and
ReadMe are hosted-only; Fumadocs needs a server route for search and sources its changelog from
GitHub Releases; Starlight, VitePress, Nextra and Zensical have no blog or changelog.

| | |
| layout | repo root: `zudoku.config.tsx`, `pages/docs/*.md` (moved from `content/docs/`), `blog/*.md`, `changelog/*.md`, generated `openapi.json`, CI output in `docs-site/` (gitignored) |
| build | `npm ci && npm run docs:build` in CI, before `docker build`; the runtime image still ships no `node_modules` |
| serving | a static branch in `src/server.mjs` for `/docs`, `/blog`, `/changelog`, `/assets`, `/pagefind`, resolving `p` → `p` → `p.html` → `p/index.html`, 404 to `docs-site/404.html`. No new container, hostname or tunnel rule |
| keeps | `/docs/<slug>.md` twins (native), markdown reviewable in PRs, old slugs |
| aliases needed | `/blog/feed.xml` → `/blog/rss.xml`, `/docs/llms.txt`, blog `.md` twins (Zudoku only writes docs twins) |
| retires | `src/content.mjs`, `public/views-content.mjs`'s blog+docs views, `/public/v1/content/*`, `test/content.test.mjs`, the `viewDocs`/`viewBlogIndex` routes |

Trade-off, stated plainly: this adds a build step and a 528-package dev tree to a repo that had
neither, and a docs page becomes a React app of a few hundred KB instead of 33 KB. That is the price
of not maintaining a docs renderer, and it is confined to `docs-site/` — the app itself stays
dependency-free at runtime.

Known breakage to fix in the same change (found by the research lane): the `Dockerfile` copies `src`,
`public` and `data` but **not** `content`, so the deployed container currently serves zero docs and
blog pages. The docs build output must be copied in, and `deploy/` must gain the build step.

## 5. Waves and file ownership

| wave | lane | files (one writer each) |
| A | A1 taxonomy module + test | `public/taxonomy.mjs`, `test/taxonomy.test.mjs` |
| A | A2 palette engine + index builder + test | `public/palette.mjs`, `tools/build-palette-index.mjs`, `test/palette.test.mjs` |
| A | A3 docs project scaffolding | `zudoku.config.tsx`, `package.json`, `pages/`, `blog/`, `changelog/`, `.github/workflows/`, `Dockerfile`, `deploy/` |
| B | B1 nav, sidebar, home, palette wiring | `public/app.js`, `public/index.html`, `public/style.css` |
| B | B2 static docs serving + route retirement | `src/server.mjs`, `test/boot.test.mjs`, delete `src/content.mjs`, `test/content.test.mjs` |

Wave A lanes share no file. Wave B lanes share no file. Nothing in wave A depends on wave B.
