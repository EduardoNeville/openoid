# Positioning

## The one sentence

Openoid is an **open-source marketplace for MCP servers**: anyone can publish an
MCP server, Openoid hosts it, and every tool in the catalog is one key away — free
to use.

## The three truths, above the fold

1. **We host it.** Openoid is the host: people and agents get the tools *through
   us*. We are the connector between the people who build tools and the people
   and agents who call them. Self-hosting lives in the repository and gets one
   short mention; it is never the headline.
2. **Open source, MIT, on GitHub** — https://github.com/EduardoNeville/openoid.
   The GitHub mark belongs in the top-right header and in the footer.
3. **Publishers publish here.** A publisher opens a PR (or an issue) adding their
   MCP server; we review it and host it. That is how the catalog grows, and it is
   what the site asks for.

## Money

Openoid is free: no subscription, no seat, no card, no markup. Some tools need the
*provider's own* account; then you bring your own key (BYOK) and pay that provider
directly, never us. When a provider price is shown, label it as what the provider
charges the caller — never "our price", "pricing", "billing" or "rate card".

## Who it is for

| Audience | Job they hire it for |
|---|---|
| **Agent builders** | One MCP server (`discover`, `inspect`, `run`, `wallet`, `runs`) that unlocks the whole catalog instead of a hundred vendor integrations. |
| **Analysts and data engineers** | Pull web, search, social, SEC and crypto data from one origin, with an audit trail per call, instead of a scraper per source. |
| **Publishers** | Ship an MCP server and have it hosted, listed and callable without building a billing or gateway layer. |

## The loop

Discover → inspect → run. Search by need, read the authoritative input schema,
call it, get typed JSON back. The loop is the product; every surface repeats it in
the same order.

## Why not call providers directly

1. **One origin, one key.** 152 providers behind a single key, instead of 152
   accounts and 152 auth styles.
2. **Unified contracts.** Every endpoint validates input against its JSON Schema
   before the network call; failures are structured errors, not vendor HTML.
3. **An audit trail.** Every run is recorded; a failure is refunded, and
   `Idempotency-Key` prevents a duplicate charge.
4. **MCP-native.** The catalog is callable from Claude Code, Cursor and any MCP
   harness without an SDK.

## Above the fold at 1440×900 (first CTA above 700 px)

1. **Value line** — "The open-source marketplace for MCP servers" plus
   "4,501 endpoints · 152 providers · 305 free" — y ≈ 96 px.
2. **GitHub mark and MIT badge** in the top-right header.
3. **Search box** over the catalog — y ≈ 150 px.
4. **A real tool row** with its price and provider — y ≈ 210 px.
5. **Connection badges** (MCP · REST) with copy-ready snippets — y ≈ 320 px.
6. **Two calls to action** — "Browse the catalog" and "Publish your MCP server" —
   y ≈ 480 px.
7. **Trust signals** — free, no markup, BYOK only where needed, audit trail,
   SSRF-safe fetching — y ≈ 620 px.

## Anti-patterns we avoid

1. **Hero carousels** — they rotate claims nobody reads and push the first real
   tool below the fold.
2. **Logo walls** — 152 logos say nothing about runnability or price.
3. **Unlabeled icons** — a magnifier, a bolt, a cube; without text they are a
   memory test.
4. **Fake urgency** — countdowns, "seats left", pulsing CTAs. The catalog is free
   and public; there is nothing to hurry.
