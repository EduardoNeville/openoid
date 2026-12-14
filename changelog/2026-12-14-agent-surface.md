---
title: Agent surface
description: "A 10-group, 74-subject taxonomy drives navigation and Command+K, and docs, blog and changelog move to a static Zudoku build served by the existing Node process."
date: 2026-12-14
---

## Navigation: one taxonomy, three surfaces

The catalog now carries 10 groups over its 74 subjects: Web Scraping & Browser (1,066 endpoints),
Social Platforms (936), Company, People & Jobs (607), Finance & Crypto (374), Data & Developer
Tools (366), Commerce & Marketplaces (361), Media & Gen-AI (259), Search, Ads & Research (242),
Travel, Maps & Cars (191) and Agent & Communication (99). Counts come from
`/public/v1/categories` at render time; a subject that gains or loses endpoints needs no code
change. `/categories` redirects to `/` rather than returning 404.

The same mapping renders in three places: the navbar mega-menu, the catalog sidebar and the
Command+K palette. Command+K opens one dialog; its index is fetched on first open, not on page
load, and results group by subject with a link to the filtered catalog.

## Docs and blog: Zudoku

Docs, blog and changelog move from the hand-rolled renderer to Zudoku 0.94.1 (MIT): 5 docs pages
plus a landing page, 3 blog posts, 1 changelog entry and an OpenAPI reference generated from
`src/docs.mjs`. The output is a static `docs-site/` directory with Pagefind search, `.md` twins for
docs, `llms.txt`, an RSS feed for blog and changelog, and a sitemap.

The existing Node process serves the build at `/docs`, `/blog` and `/changelog`. No new container,
hostname or tunnel rule. The image builds the docs in a Node stage and copies only `docs-site`;
the runtime image still ships no `node_modules`.

## What changed, plainly

- Kept: every docs and blog slug, `/docs/<slug>.md`, `/blog/feed.xml` (aliased to `/blog/rss.xml`)
  and `/docs/llms.txt`.
- Retired: `/public/v1/content/*`, the JSON content API the old views called.
- Cost: a docs build adds a 528-package dev tree to the repo and a docs page becomes a React app
  instead of a 33 KB server-rendered page. The app itself keeps no runtime dependencies.
