# Openoid

A self-hosted tool marketplace and metered gateway, built after reverse-engineering
[monid.ai](REPORT.md). One key, a catalog of priced endpoints, per-call metering,
a runnable web UI, and an MCP server any agent harness can attach to.

Live at **https://openoid.eduardoneville.com**; the same process runs on this
machine as a user systemd service on port 8890. Zero runtime dependencies — Node
built-ins only (`node:sqlite`, `node:http`, `fetch`).

**4,463 endpoints from 118 providers** across 67 categories: 11 native handlers
that work with no credentials, 4,445 catalog endpoints executed through a
declarative HTTP connector layer, and 7 curated MobyRick endpoints that also run
credential-free. 13 providers have a researched connector (`base_url` + auth
scheme), covering 2,420 endpoints; they run as soon as that provider's credential
is in the environment, and return `provider_not_configured` — unbilled — until
then. The MobyRick connectors need no credential at all.

Catalog coverage is **99.8%** of what the upstream advertises (4,445 of 4,455 at
last merge), bounded by how many indexed queries exist, not by our patience —
see `reports/12-gap.md`.

## What it does

```
agent ──► discover ──► inspect ──► run ──► wallet debited ──► typed JSON
           (ranked)     (schema)   (metered)      │
                                                  └─ failure ⇒ full refund
```

- **11 native endpoints** that need no upstream key: page metadata, readable text,
  technology fingerprinting, agent-discovery probes, sitemap/robots/feed parsing,
  header + redirect audits, DNS, hashing, UUIDs.
- **4,445 catalog endpoints** (harvested from monid's credential-free ODP API) run
  through one declarative executor: method, path, query/body split and auth style
  come from the catalog record plus a per-provider config. No per-endpoint code.
- **7 curated MobyRick endpoints** (SEC reporting-owner search, positions, entity
  graph, changes, moves, graph walk, coverage) come from `data/catalog.local.json`
  and survive a re-harvest. The `/mcp` directory lists MCP servers, including
  MobyRick's seven-tool stdio server.
- **Metering you can audit.** The price is debited before the handler runs and
  refunded in full on failure. `Idempotency-Key` returns the original run instead
  of billing twice. Every movement lands in a `ledger` table.
- **Trust boundaries enforced.** Inputs are validated against each endpoint's
  JSON Schema before execution; API keys are stored as SHA-256 and compared in
  constant time; URL-fetching endpoints refuse loopback, private, link-local and
  cloud-metadata addresses (`169.254.169.254` included).
- **Three interfaces, one core.** REST (`/v1/*`), public read-only (`/public/v1/*`),
  and MCP over stdio — all calling the same functions in `src/core.mjs`.

## Interface

The web UI is a printed index: warm paper and ink, serif headlines, tabular
prices, hairline rules, and a compact market tape. Catalog entries read as
numbered, ruled rows instead of cards. The 67 subjects become a two-column
dotted index on desktop and a compact chip strip on mobile, with the rest
behind **All subjects**. A **Night** edition in the header switches the same
layout to a dark setting and is remembered in the browser. It stays
dependency-free: no build step, external fonts or assets.

## Layout

| path | role |
|---|---|
| `src/catalog.mjs` | the native marketplace: providers, endpoints, prices, input schemas |
| `src/executor.mjs` | the generic HTTP connector: request building, auth, SSRF guard, caps |
| `src/providers.config.mjs` | per-provider `base_url` / auth scheme / path rewrite |
| `data/catalog.local.json` | curated endpoints outside the harvest (MobyRick) |
| `data/mcp-servers.json` | MCP directory seed: public MCP servers only |
| `src/mcp-directory.mjs` | validates and searches the public MCP directory |
| `src/schema.mjs` | flattens ODP parameter groups into one enforceable input schema |
| `src/ingest.mjs` | loads `data/catalog.json` into SQLite (tombstones stale rows) |
| `tools/harvest-odp.mjs` | harvests the catalog from monid's ODP API |
| `src/tools.mjs` | the handlers, the SSRF guard, fetch/parse utilities |
| `src/core.mjs` | discover / inspect / run / metering / wallet / validation |
| `src/db.mjs` | SQLite schema, transactions, key hashing |
| `src/server.mjs` | HTTP: gateway, public API, UI, `/openapi.json`, `/llms.txt`, `/SKILL.md` |
| `src/mcp.mjs` | stdio MCP server (`discover`, `inspect`, `run`, `wallet`, `runs`) |
| `public/` | the web UI — static HTML/CSS/JS, no build step |
| `test/smoke.mjs` | assert-based self-check of the metering core |

## Run it

```bash
node src/seed.mjs owner@local 5     # native catalog + curated local endpoints, account with $5
node tools/harvest-odp.mjs          # optional: re-harvest the catalog (~20 min)
node tools/enrich-catalog.mjs       # attach the price model (fixed/metered/quote)
node src/ingest.mjs                 # load data/catalog.json + data/catalog.local.json
npm test                            # metering smoke; test/ also has catalog, executor and MCP checks
HOST=0.0.0.0 PORT=8890 node src/server.mjs
```

`OPENOID_PUBLIC_ORIGIN` sets the URL printed in `/llms.txt`, `/SKILL.md` and
`/openapi.json`. It defaults to `https://openoid.eduardoneville.com` and is
never taken from the request's `Host` header.

A catalog endpoint only runs when its provider has a connector **and** a
credential: `TIKHUB_API_TOKEN`, `ANYAPI_KEY`, `DATAFORSEO_*`, `APIFY_TOKEN`, …
`GET /public/v1/providers` reports `connector`, `credential_required` and
`configured` separately, so a missing key is never mistaken for a broken endpoint.

Persistence is already wired:

```bash
systemctl --user status openoid     # active (running)
loginctl show-user $USER --property=Linger   # Linger=yes ⇒ survives reboot
```

## API

```bash
KEY=$(curl -s -X POST https://openoid.eduardoneville.com/v1/keys \
  -H 'content-type: application/json' -d '{"email":"you@example.com"}' | jq -r .api_key)

# 1. find something
curl -s -X POST .../v1/discover -H "Authorization: Bearer $KEY" \
  -H 'content-type: application/json' -d '{"query":"page metadata"}'

# 2. read its authoritative schema and price
curl -s -X POST .../v1/inspect -H "Authorization: Bearer $KEY" \
  -H 'content-type: application/json' -d '{"endpoint":"webgraph--page_meta"}'

# 3. run it (billed once, refunded if it fails)
curl -s -X POST .../v1/run -H "Authorization: Bearer $KEY" \
  -H 'Idempotency-Key: demo-1' -H 'content-type: application/json' \
  -d '{"endpoint":"webgraph--page_meta","input":{"url":"https://example.com"}}'
```

Other routes: `GET /v1/wallet`, `GET /v1/runs/{id}`, `GET /v1/runs`,
`GET /public/v1/{stats,endpoints,providers,categories,runs,mcp-servers}`,
`GET /public/v1/mcp-servers/{id}`, `GET /openapi.json`
(generated from the catalog), `GET /llms.txt`, `GET /SKILL.md`.

Status codes: `400` invalid input (with per-field issues), `401` missing key,
`402` insufficient balance (with `required_micros` / `balance_micros`),
`404` unknown endpoint, `422` tool failure (refunded), `429` rate limited.

## MCP

Registered in `.pi/mcp.json` as `openoid` (5 tools, project scope):

```json
{
  "mcpServers": {
    "openoid": {
      "command": "node",
      "args": ["/home/eduardoneville/projects/openoid/src/mcp.mjs"],
      "env": { "OPENOID_API_KEY": "ok_..." }
    }
  }
}
```

Without `OPENOID_API_KEY` it falls back to the demo key in `data/demo-key.txt`.

## MCP directory

`/mcp` lists public MCP servers you can attach to an agent, separate from the
priced endpoint catalog. The seed is `data/mcp-servers.json`;
`GET /public/v1/mcp-servers` serves it and `GET /public/v1/mcp-servers/{id}`
serves one entry. Only public MCP servers are listed: there is no visibility
filter (`q=` is the only one), and local/loopback tools are deliberately
excluded. MobyRick is the only entry.

MobyRick is also a first-class marketplace provider: seven credential-free HTTP
endpoints in `data/catalog.local.json` (the six MCP proxy routes plus
`/api/health` for coverage). `src/seed.mjs`, `src/server.mjs`, `src/mcp.mjs` and
`src/ingest.mjs` load the overlay; rows are tagged `source='local'`, so a monid
re-harvest never retires them.

## Design decisions worth knowing

- **Charge-then-refund, not hold-then-settle.** Simpler to audit and impossible to
  serve unmetered. `held_micros` is still reported (sum of in-flight runs).
- **The demo account is deliberately public.** `GET /api/demo/key` hands out a key
  for the shared `demo@local` account, capped at $10, so the UI playground works
  without signup. Everything else is per-account.
- **Signup is a trial faucet.** `POST /v1/keys` grants $0.50 and is limited to 10
  keys/hour per process. Set `OPENOID_ALLOW_SIGNUP=0` to disable.
- **The SSRF guard blocks the tailnet too** (`100.64.0.0/10` is CGNAT). Deliberate:
  this instance cannot be used to reach hosts inside your own network.
- `shortcut:` the guard resolves DNS then fetches by hostname, so a rebinding
  attacker has a TOCTOU window. Pin the IP with a custom dispatcher before
  exposing this beyond the tailnet.

## Known limits

- No streaming or async runs: a call is bounded by the connector's 20 s timeout.
- Catalog coverage is 99.8% (4,445 of 4,455): monid's ODP cursor paging stops
  issuing `next` after ~200–300 documents, and `?ids=`/`?offset=`/`?page=` are
  ignored, so coverage depends on the enumerator space (see `reports/12-gap.md`).
  `catalog_complete` is reported by `/public/v1/stats`.
- Catalog paths are sometimes monid's own routes. Mechanical rewrites are declared
  per provider (`defillama` strips `/api`); the rest fail honestly at the upstream
  rather than returning the wrong resource. See `reports/09-executor.md`.
- Nested object schemas (212 occurrences) and `anyOf`/`items` are not enforced;
  only documented formats (`uri`, `email`, `uuid`, `date`, `date-time`) are.
- Rate limiting is per-process and in-memory; restarting resets it.
- Single-writer SQLite with `journal_mode=wal` — fine for one host, not a cluster.
- The UI is client-rendered from JSON; there is no SSR, so crawlers see the shell.
