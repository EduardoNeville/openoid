# Positioning

## The one sentence

Openoid is an **open-source marketplace for MCP servers**: anyone can publish one,
Openoid hosts the listing and the catalog, and every tool in it is one free key
away, with no account to create.

## The three truths, above the fold

1. **We host the marketplace.** The catalog, the REST API, the MCP server and the
   generated agent documents are ours to keep up. People and agents get the tools
   *through us*. We do not run a publisher's server process: the entry points at
   their repo or their public endpoint.
2. **Open source, MIT, on GitHub**, https://github.com/EduardoNeville/openoid.
   The GitHub mark belongs in the top-right header and in the footer.
3. **Anonymous to use, identity only to publish.** Browsing the catalog and
   calling the MCP server never ask for an account. A key is free and anonymous.
   An email and password exist for one reason: a reviewed submission needs an
   owner we can reach.

## Identity

| who | what it costs to start |
|---|---|
| anyone reading the catalog | nothing: `/`, `/docs`, `/about`, `/agents` are public |
| an agent or a script | `POST /v1/keys` with `{}` or an optional email, no password |
| a publisher | an account: email and password, a session cookie, the form at `/publish` |

Passwords are scrypt hashes, session tokens are stored only as SHA-256 digests,
and both live in the same SQLite file as the catalog. There is no password reset
and no email delivery yet, and the site says so instead of pretending otherwise.

## Money

Openoid is free: no subscription, no seat, no card, no markup. Some tools need the
*provider's own* account; then you bring your own key (BYOK) and pay that provider
directly, never us. When a provider price is shown, label it as what the provider
charges the caller, never "our price", "pricing", "billing" or "rate card".

## Who it is for

| Audience | Job they hire it for |
|---|---|
| **Agent builders** | One remote MCP server (`discover`, `inspect`, `run`) at the gateway that unlocks the whole catalog instead of a hundred vendor integrations. |
| **Analysts and data engineers** | Pull web, search, social, SEC and crypto data from one origin, with a run log per call, instead of a scraper per source. |
| **Publishers** | Submit an MCP server through one form and have it listed and callable without building a gateway or a billing layer. |

## The loop

Discover → inspect → run. Search by need, read the authoritative input schema,
call it, get typed JSON back. The loop is the product; every surface repeats it in
the same order.

## Why not call providers directly

1. **One gateway, one key.** 151 providers behind a single key, instead of 151
   accounts and 151 auth styles.
2. **Unified contracts.** Every endpoint validates input against its JSON Schema
   before the network call; failures are structured errors, not vendor HTML.
3. **A run log.** Every run is recorded and nothing is charged for it; the
   `Idempotency-Key` prevents a duplicate run.
4. **MCP-native.** The catalog is callable from Claude Code, Cursor and any MCP
   harness without an SDK.

## The six pages

| route | page |
|---|---|
| `/` | statement, search and the result grid; the catalog is the landing |
| `/docs` | key, discover, inspect, run, MCP wiring, status codes |
| `/publish` | the publisher contract; anonymous visitors get a sign-in gate |
| `/about` | who runs it, what free means, MIT, security in five lines |
| `/agents` | the machine-reader page, footer link only |
| `/account` | sign in or register when anonymous; identity, key and submissions when signed in |

`/e/{id}`, `/p/{id}`, `/c/{id}` are the detail and thin browse templates behind
those pages. There is no directory of MCP servers as a page of its own, and no
separate pricing, free or quickstart page: those files were removed on purpose, so
a listing must never link to them.

## Above the fold at 1440×900 (first CTA above 700 px)

1. **Value line**, "The open-source marketplace for MCP servers" plus
   "4,388 endpoints · 151 providers · 236 free", y ≈ 96 px.
2. **GitHub mark and MIT badge** in the top-right header.
3. **Search box** over the catalog, y ≈ 150 px.
4. **A real tool row** with its price and provider, y ≈ 210 px.
5. **Connection badges** (MCP · REST) with copy-ready snippets, y ≈ 320 px.
6. **Two calls to action**, "Browse the catalog" and "Publish your tool",
   y ≈ 480 px.
7. **Trust signals**, free, no account to use, BYOK only where needed, run log,
   SSRF-safe fetching, y ≈ 620 px.

## Anti-patterns we avoid

1. **Hero carousels**, they rotate claims nobody reads and push the first real
   tool below the fold.
2. **Logo walls**, 151 logos say nothing about runnability.
3. **Unlabeled icons**, a magnifier, a bolt, a cube; without text they are a
   memory test.
4. **Fake urgency**, countdowns, "seats left", pulsing CTAs. The catalog is free
   and public; there is nothing to hurry.
5. **A login wall on the catalog.** Signing in is for publishers; putting it in
   front of the tools kills the product's only real advantage.
