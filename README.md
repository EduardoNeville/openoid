# Openoid

An open-source marketplace for MCP servers. Publishers submit a server, we review
it and host it; people and agents then call every hosted tool from one place —
free to use, with bring-your-own-key only where a provider needs its own account.

Live at **https://openoid.eduardoneville.com** · [GitHub](https://github.com/EduardoNeville/openoid) ·
MIT licensed · Node 22 built-ins only, no build step, no runtime dependencies.

**4,501 endpoints · 152 providers · 74 subjects · 305 free to run.** Live counts:
[`/public/v1/stats`](https://openoid.eduardoneville.com/public/v1/stats).

## What it is

One origin that hosts a catalog of MCP servers and HTTP tools and serves it three
ways: a web UI, a REST API, and an MCP server any harness can attach to. Catalog
rows show what the provider charges you — we add no markup, and there is no
subscription, seat or card. Where a provider requires its own account, you bring
your own key and pay that provider directly.

The loop is **discover → inspect → run**: search by need, read the authoritative
input schema, call it, get typed JSON back. Every call is recorded, so the run log
is an audit trail; nothing is debited.

- **MCP-native.** One stdio server exposes `discover`, `inspect`, `run`, `wallet`,
  `runs` to Claude Code, Cursor, or any MCP harness.
- **REST, no SDK.** `POST /v1/discover`, `/v1/inspect`, `/v1/run`; a read-only
  `/public/v1/*` surface answers without a key.
- **Free endpoints need no key.** The $0 tools — page metadata, readable text,
  tech fingerprint, headers and redirects, robots/sitemap/feeds, DNS, SEC facts,
  jobs, domain rank — run anonymously under a per-IP limit.
- **Audit trail.** Each run is recorded with its endpoint, status and timing;
  `Idempotency-Key` returns the original run instead of recording a second one.
  `cost_micros` is always `0` here — the catalog price is the provider's.

## Use it

MCP over stdio, five tools:

```json
{
  "mcpServers": {
    "openoid": {
      "command": "node",
      "args": ["/path/to/openoid/src/mcp.mjs"],
      "env": { "OPENOID_API_KEY": "ok_..." }
    }
  }
}
```

REST:

```bash
# browse with no key
curl -s 'https://openoid.eduardoneville.com/public/v1/endpoints?q=page+metadata'

# run a free endpoint with no key (anonymous runs are limited to native $0 tools)
curl -s -X POST https://openoid.eduardoneville.com/v1/run \
  -H 'content-type: application/json' \
  -d '{"endpoint":"wikipedia--search","input":{"q":"parchment","limit":2}}'

# mint a key, then use the full catalog
KEY=$(curl -s -X POST https://openoid.eduardoneville.com/v1/keys \
  -H 'content-type: application/json' -d '{"email":"you@example.com"}' | jq -r .api_key)

curl -s -X POST https://openoid.eduardoneville.com/v1/discover \
  -H "Authorization: Bearer $KEY" -H 'content-type: application/json' \
  -d '{"query":"page metadata"}'
```

Other routes: `GET /v1/wallet`, `GET /v1/runs/{id}`, `GET /v1/runs`,
`GET /public/v1/{stats,endpoints,providers,categories,runs,mcp-servers}`,
`GET /public/v1/mcp-servers/{id}`, plus the generated documents `GET /openapi.json`,
`GET /llms.txt`, `GET /llms-full.txt`, `GET /SKILL.md`.

Status codes: `400` invalid input (with per-field issues), `401` missing key,
`404` unknown endpoint, `422` tool failure, `429` rate limited.

## Publish your MCP server

The catalog grows because publishers add to it. An entry is a small, reviewed
record — no SDK, no build, no hosting fee:

- **stdio server**: `id`, `name`, `description`, `transport: "stdio"`, the
  `command`/`args` to start it, and a `tools` list with one purpose line each.
- **remote server**: the same with `transport: "http"` and the public `url`.
- Note whether a tool needs the provider's own key, and who to contact.

Open a pull request against [`data/mcp-servers.json`](data/mcp-servers.json) (see
[`docs/publish.md`](docs/publish.md) for the exact shape and the review bar), or
open the
[publish an MCP server](https://github.com/EduardoNeville/openoid/issues/new?template=publish-mcp-server.yml)
issue and we will write the entry with you. We review for reachability, a working
tool list and a clear description, then host it for free — same origin, same key,
same audit trail. Hosting is ours to keep up; you keep the server, and you can ask
for removal at any time.

## Security

- API keys are stored as SHA-256 and compared in constant time; a key is shown
  once, at mint.
- Provider keys (bring-your-own-key) are sealed at rest with `OPENOID_SECRET` and
  never logged or echoed back.
- Inputs are validated against each endpoint's JSON Schema before any network call.
- URL-fetching endpoints refuse loopback, private, link-local, CGNAT and
  cloud-metadata addresses (`169.254.169.254` included).
- Rate limits are per process: 120 req/min, 240 on `/public/*`, 60 anonymous free
  runs/hour per IP.
- No analytics, no third-party scripts, no external assets in the UI.

## Tests

No network is required for the offline suites; they are assert-based Node scripts.

```bash
npm test                          # run core: validation, idempotency, free runs
node test/catalog.test.mjs        # catalog shape and quality gates
node test/executor.test.mjs       # connector request building, SSRF guard
node test/mcp-servers.test.mjs    # MCP directory validation
node test/byok.test.mjs           # provider-key sealing and routes
node test/docs.test.mjs           # generated docs: canonical origin, no IP literals
node test/boot.test.mjs           # the server really boots and serves
```

CI runs all of the above plus a container build, run and health check.

## Run it yourself

The hosted instance is the product; the same process runs from a checkout if you
want your own. Node 22.5+, no dependencies to install.

```bash
node src/seed.mjs owner@local     # native catalog + curated local endpoints
node src/ingest.mjs               # load data/catalog.json and data/catalog.local.json into SQLite
node src/server.mjs               # API and UI on :8787
```

Environment: `PORT`, `HOST`, `OPENOID_DB` (SQLite path),
`OPENOID_PUBLIC_ORIGIN` (URL printed in `/llms.txt`, `/llms-full.txt`, `/SKILL.md`
and `/openapi.json`; defaults to the canonical origin and is never taken from the
request `Host` header), `OPENOID_SECRET` (seals provider keys), and
`OPENOID_ALLOW_SIGNUP=0` to disable public key minting.

A catalog endpoint only runs when its provider has a connector **and** a
credential: `TIKHUB_API_TOKEN`, `ANYAPI_KEY`, `DATAFORSEO_*`, `APIFY_TOKEN`, …
`GET /public/v1/providers` reports `connector`, `credential_required` and
`configured` separately, so a missing key is never mistaken for a broken endpoint.

`deploy/` carries a Dockerfile entrypoint, a compose file and a systemd unit.

## MCP directory

`/mcp` lists public MCP servers you can attach to an agent, separate from the
catalog of HTTP endpoints. The seed is `data/mcp-servers.json`;
`GET /public/v1/mcp-servers` serves it and `GET /public/v1/mcp-servers/{id}`
serves one entry. Only public, remotely reachable servers are listed — loopback
and host-only tools are deliberately excluded — and a typo in the file fails
loudly at read time instead of rendering an empty card.

MobyRick is the first entry: seven credential-free SEC tools with a public HTTP
API, also published as seven priced catalog endpoints in
`data/catalog.local.json`.

## Layout

| path | role |
|---|---|
| `src/catalog.mjs` | the native catalog: providers, endpoints, prices, input schemas |
| `src/executor.mjs` | the generic HTTP connector: request building, auth, SSRF guard, caps |
| `src/providers.config.mjs` | per-provider `base_url` / auth scheme / path rewrite |
| `data/catalog.json` | the ingested catalog |
| `data/catalog.local.json` | curated endpoints outside the ingest (MobyRick) |
| `data/mcp-servers.json` | the MCP directory: public MCP servers, publisher entries |
| `src/mcp-directory.mjs` | validates and searches the MCP directory |
| `src/schema.mjs` | flattens upstream parameter groups into one enforceable input schema |
| `src/ingest.mjs` | loads `data/catalog.json` into SQLite (tombstones stale rows) |
| `src/tools.mjs` | the handlers, the SSRF guard, fetch/parse utilities |
| `src/core.mjs` | discover / inspect / run / wallet / validation |
| `src/db.mjs` | SQLite schema, transactions, key hashing |
| `src/docs.mjs` | `/llms.txt`, `/llms-full.txt`, `/SKILL.md`, `/openapi.json` |
| `src/server.mjs` | HTTP and the UI |
| `src/mcp.mjs` | stdio MCP server (`discover`, `inspect`, `run`, `wallet`, `runs`) |
| `public/` | the web UI — static HTML/CSS/JS, no build step |
| `docs/publish.md` | the publisher path |
| `test/` | assert-based offline suites |

## Known limits

- No streaming or async runs: a call is bounded by the connector's 20 s timeout.
- Catalog coverage is 99.8% of the endpoints our enumerator can reach; upstream
  cursor paging stops after roughly 200–300 documents per provider, so
  `catalog_complete` is reported by `/public/v1/stats` rather than assumed.
- Some providers needed a per-provider path rewrite (`defillama` strips `/api`); a
  path we cannot map fails honestly at the upstream instead of returning the wrong
  resource.
- Nested object schemas and `anyOf`/`items` are not enforced; documented formats
  (`uri`, `email`, `uuid`, `date`, `date-time`) are.
- Rate limiting is per process and in-memory; restarting resets it.
- Single-writer SQLite with `journal_mode=wal` — fine for one host, not a cluster.
- The UI is client-rendered from JSON; there is no SSR, so crawlers see the shell.
- MCP is stdio only; there is no remote MCP transport yet.

## License

MIT — see [LICENSE](LICENSE). Issues and pull requests welcome; publisher entries
especially.
