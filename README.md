# Openoid

An open-source marketplace for MCP servers. Publishers submit a server, we review
it and add it to the catalog; people and agents then call every hosted tool through
the gateway, free, with no account.

Live at **https://openoid.dev** · tools and MCP at
**https://gateway.openoid.dev** ·
[GitHub](https://github.com/EduardoNeville/openoid) · MIT licensed · Node 22
built-ins only, no build step, no runtime dependencies.

**4,388 endpoints · 151 providers · 236 free to run** on the live instance. Counts:
[`/public/v1/stats`](https://openoid.dev/public/v1/stats) (a fresh
offline seed with no gateway connection shows fewer rows).

Remaining work for future agents: see [ROADMAP.md](ROADMAP.md).

## The split

This repository is the **website and control plane**: the UI, the catalog
(`/public/v1/*`), accounts and sessions, free API keys, the run audit log, the BYOK
vault and publishing. It has no tool execution and no MCP bridge.

The **gateway** (`https://gateway.openoid.dev`) is the data plane:
it serves the full catalog and executes tools over `POST /v1/discover`,
`/v1/inspect`, `/v1/run`, the remote MCP endpoint at `/mcp`, and the generated
agent docs `/SKILL.md`, `/llms.txt`, `/llms-full.txt`, `/openapi.json` and
`/.well-known/*`. Node records every run the gateway reports through the
token-gated `/internal/*` API. The site control-plane spec is published only
as the interactive [API reference](https://openoid.dev/docs/api-reference);
Node intentionally answers `404` for `/openapi.json`, and the gateway owns
that URL for tool routes.

The loop is **discover → inspect → run**: search by need, read the authoritative
input schema, call it, get typed JSON back. Every call is recorded, so the run log
is an audit trail; nothing is charged for it.

## Use it

MCP is a remote server at the gateway (Streamable HTTP), with three tools:
`discover`, `inspect` and `run`. Install it in your client:

**Claude** — [Add Openoid as a custom connector](https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Openoid&connectorUrl=https%3A%2F%2Fgateway.openoid.dev%2Fmcp), or in Claude Code:

```bash
claude mcp add --transport http openoid https://gateway.openoid.dev/mcp
```

**Cursor** — [Install in Cursor](cursor://anysphere.cursor-deeplink/mcp/install?name=openoid&config=eyJ1cmwiOiJodHRwczovL2dhdGV3YXkub3Blbm9pZC5kZXYvbWNwIn0%3D), or add `openoid` under `mcpServers` in `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "openoid": {
      "url": "https://gateway.openoid.dev/mcp"
    }
  }
}
```

**VS Code** — one command adds it to your VS Code user profile (Copilot agent mode); for a portable config, add the `mcpServers` entry below to `~/.copilot/mcp-config.json` or `.mcp.json`:

```bash
code --add-mcp '{"name":"openoid","type":"http","url":"https://gateway.openoid.dev/mcp"}'
```

**Any MCP client** — add the server to its `mcpServers` config:

```json
{
  "mcpServers": {
    "openoid": {
      "type": "http",
      "url": "https://gateway.openoid.dev/mcp"
    }
  }
}
```

REST:

```bash
# browse with no key (site)
curl -s 'https://openoid.dev/public/v1/endpoints?q=page+metadata'

# run a free endpoint with no key (gateway)
curl -s -X POST https://gateway.openoid.dev/v1/run \
  -H 'content-type: application/json' \
  -d '{"endpoint":"wikipedia--search","input":{"q":"parchment","limit":2}}'

# mint a key at the site, then use the full catalog at the gateway
KEY=$(curl -s -X POST https://openoid.dev/v1/keys \
  -H 'content-type: application/json' -d '{}' | jq -r .api_key)

curl -s -X POST https://gateway.openoid.dev/v1/discover \
  -H "Authorization: Bearer $KEY" -H 'content-type: application/json' \
  -d '{"query":"page metadata"}'
```

Status codes: `400` invalid input (with per-field issues), `401` missing or
invalid key, `404` unknown endpoint or route, `409` already pending, `422` tool
failure, `429` rate limited, `503` `upstream_unavailable` when the gateway cannot
reach the control plane.

## Publishing your MCP server

The catalog grows because publishers add to it. Publishing needs an identifiable
account: open [`/publish`](https://openoid.dev/publish), register
with an email and a password, and submit one form.

The form asks for a small, reviewed record, no SDK, no build, no fee:

- the server `name`, an `https` `repo_url`, an optional homepage
- `transport`, either `stdio` or `http`
- `tools`, 1 to 20 names, one line each
- `needs_provider_key`, whether a caller must bring the provider's own key
- `license`, and optional `notes` for the reviewer

A maintainer reviews every submission by hand: the server starts (or the remote URL
answers), the tool list matches what it exposes, and the description is accurate
about the data and about the key. Expect questions, not gatekeeping.

Prefer version control? The
[publish a tool](https://github.com/EduardoNeville/openoid/issues/new?template=publish-tool.yml)
issue form carries the same fields and we write the entry with you. See
[`docs/publish.md`](docs/publish.md) for the field rules, the review bar, what we
host and what we do not.

## How auth works

- **Keys are anonymous.** `POST /v1/keys` takes an optional email and returns a
  fresh account and key. A key is shown once, stored as SHA-256, and compared in
  constant time.
- **Passwords are scrypt.** `crypto.scryptSync` with N=16384, r=8, p=1, a 32-byte
  hash and a 16-byte random salt, stored as
  `scrypt$16384$8$1$<salt>$<hash>` and verified with `timingSafeEqual`. Minimum 10
  characters, maximum 200. A wrong email and a wrong password both return the same
  `401 bad_credentials`.
- **Session tokens are hashed.** 32 random bytes, base64url, stored in the
  `sessions` table only as a SHA-256 digest, 30-day expiry, `last_seen_at`
  refreshed on use. The cookie is `openoid_session`, `HttpOnly`, `SameSite=Lax`,
  `Path=/`, `Max-Age=2592000`, plus `Secure` when the request arrived over https.
  Logout deletes the row and expires the cookie.
- **CSRF.** A cookie-authenticated `POST` or `DELETE` must send
  `content-type: application/json`. Bearer-authenticated calls are unaffected.
- **Sessions live in SQLite**, in the same file as the catalog and the run log.

Not built yet, and the site says so: no password reset, no email delivery. A
forgotten password means a new account; a submission confirmation is the page, not
an inbox.

## Security

- API keys are stored as SHA-256 and compared in constant time; a key is shown
  once, at mint. Passwords are scrypt hashes, session tokens are stored as
  digests.
- Provider keys (bring-your-own-key) are sealed at rest with `OPENOID_SECRET`,
  never logged or echoed back, and fetched by the gateway only through the
  token-gated `/internal/provider-key` route.
- Rate limits: Node enforces 120 req/min per IP, 240 on `/public/*`, plus
  five-hour per-IP quotas of 30 keys, 20 accounts and 40 sign-ins; the gateway
  applies its own per-IP burst limit. There is no long-window anonymous run
  quota.
- No analytics, no third-party scripts, no external assets in the UI.

## Routes on Node

| route | what it does |
| `GET /health` | liveness |
| `GET /public/v1/{stats,endpoints,endpoints/{id},providers,categories}` | the read-only catalog, no key |
| `POST /v1/keys` | mint a free anonymous key, optional `email` |
| `POST /v1/accounts` | register a publisher account (email, password) |
| `POST /v1/sessions`, `DELETE /v1/sessions` | sign in, sign out |
| `GET /v1/me`, `PATCH /v1/me` | your account, your publisher name |
| `POST /v1/publish` | submit a tool for review |
| `GET /v1/me/submissions` | your submissions, newest first |
| `POST /v1/provider-keys`, `GET /v1/provider-keys`, `DELETE /v1/provider-keys/{provider}` | bring-your-own-key storage |
| `GET /v1/runs`, `GET /v1/runs/{id}` | your run log (written by the gateway) |
| `GET /internal/catalog`, `POST /internal/auth`, `POST /internal/provider-key`, `POST /internal/runs/claim`, `POST /internal/runs/finish` | token-gated gateway API (`x-openoid-internal: <OPENOID_INTERNAL_TOKEN>`): catalog snapshot with ETag, key lookup, BYOK key, run audit |
| `GET /blog`, `/blog/{slug}`, `/blog/feed.xml` | the blog, RSS, and every post also as `/blog/{slug}.md` |
| `GET /docs`, `/docs/{slug}`, `/docs/llms.txt` | the manual: quickstart, API, MCP, publishing, self-hosting |
| `GET /categories`, `/brand`, `/agents`, `/publish`, `/about`, `/account` | UI pages (plus `/e/{id}`, `/p/{id}`, `/c/{id}`) |
| `GET /sitemap.xml`, `/index.md`, `/palette-index.json` | generated site surfaces |

Moved to the gateway (`https://gateway.openoid.dev`):
`POST /v1/discover`, `POST /v1/inspect`, `POST /v1/run`, `/mcp`, `/SKILL.md`,
`/llms.txt`, `/llms-full.txt`, `/openapi.json` and `/.well-known/*`. Unknown
paths under `/v1/` answer `404 not_found`.

The control-plane OpenAPI spec is published only as the interactive
[API reference](https://openoid.dev/docs/api-reference) (generated from
`tools/openapi.mjs` at docs build time). The gateway owns `/openapi.json` for
the tool routes; Node intentionally returns `404` for `/openapi.json` — do not
reintroduce the old tool OpenAPI route.

## Tests

No network is required for the offline suites; they are assert-based Node scripts.

```bash
npm test                                        # control-plane smoke (seed/ingest, accounts, run audit)
for t in test/*.test.mjs; do node "$t"; done    # every suite
```

The suites cover the boot path and the served shell, catalog shape and quality
gates, provider routing and retirement, provider-key sealing, the internal
gateway contract, registry sync, the catalog filter contract, taxonomy, UI motion
and the account, session and publishing contract.

CI runs the same suites plus a docs build and a container build, run and health
check.

## Develop locally

For local development, from a checkout: Node 22.5+, no dependencies to install.

```bash
node src/seed.mjs owner@local     # native catalog + curated local endpoints
node src/ingest.mjs               # load data/catalog.json and data/catalog.local.json into SQLite
node src/server.mjs               # API and UI on :8787
```

Environment variables:

| variable | default | purpose |
|---|---|---|
| `PORT` / `HOST` | `8787` / `0.0.0.0` | listen address |
| `OPENOID_DB` | `data/openoid.db` | SQLite file |
| `OPENOID_PUBLIC_ORIGIN` | `https://openoid.dev` | canonical site origin for links, sitemap and shell placeholders |
| `OPENOID_GATEWAY_PUBLIC_ORIGIN` | `https://gateway.openoid.dev` | gateway origin substituted into `{{GATEWAY}}` (the `openoid-gateway` meta tag and copy) |
| `OPENOID_GATEWAY_URL` | `http://gateway:8892` | where `syncGateway` fetches `/registry.json` |
| `OPENOID_INTERNAL_TOKEN` | unset | enables `/internal/*`; without it those routes answer `403 internal_disabled` |
| `OPENOID_SECRET` | unset | seals provider keys for BYOK |
| `OPENOID_ALLOW_SIGNUP` | `1` | set to `0` to close public key minting |
| `OPENOID_IDEM_TTL_DAYS` | `7` | days an `Idempotency-Key` replays; older keys are cleared (`idem_key = null`) and the run row stays. `0` disables expiry |
| `OPENOID_RUN_RETENTION_DAYS` | `0` | `0` keeps all run history; a positive N deletes run rows older than N days (`ledger` rows are not deleted) |
| `OPENOID_RETENTION_INTERVAL_MINUTES` | `60` | how often the retention/expiry job runs; it also runs once on boot. Malformed values fall back to the defaults |

`deploy/` carries the container entrypoint, a compose file and a systemd unit.
The live stacks read shared secrets (`OPENOID_INTERNAL_TOKEN` and provider
credentials) from `/home/eduardoneville/.config/openoid-shared/env` (both the
Node and gateway compose projects). `OPENOID_SECRET` lives separately in
`/home/eduardoneville/.config/openoid-secret/env`, read only by the Node
`openoid` service; the gateway never receives it. Both are `0640
eduardoneville:docker` (secret parent dir `0750`), and editing them requires
recreating the affected containers. Rotating `OPENOID_SECRET` invalidates all
stored BYOK provider keys.

## Backups

`npm run backup` writes a dated snapshot to `~/openoid-backups/<YYYY-MM-DD>/`
(directory `0700`) from the live `openoid` container: a consistent `openoid.db`
made with `VACUUM INTO`, plus `openoid-shared.env` and `openoid-secret.env`
(each `0600`; values are never printed). Existing snapshots are never
overwritten, and the newest `OPENOID_BACKUP_KEEP` (default `14`) dated dirs are
kept. For a local database use
`OPENOID_BACKUP_MODE=local OPENOID_DB=data/openoid.db npm run backup`; other
overrides and the restore runbook are in
[deploy/README.md](deploy/README.md#backups-and-restore).

## Layout

| path | role |
| `data/catalog.native.json` | data-only native catalog: providers, endpoints, prices, input schemas |
| `data/catalog.json` | the ingested catalog |
| `data/catalog.local.json` | curated endpoints outside the ingest |
| `src/providers.config.mjs` | ingest metadata per provider (`base_url` / auth / path rewrite) |
| `src/schema.mjs` | flattens upstream parameter groups into one enforceable input schema |
| `src/ingest.mjs` | loads `data/catalog.json` into SQLite (tombstones stale rows) |
| `src/describe.mjs` | catalog description cleaning and generation |
| `src/core.mjs` | seed, discover / inspect, accounts, sessions, publishing, runs |
| `src/gateway-sync.mjs` | pulls the gateway hosted registry into the catalog |
| `src/retention.mjs` | boot-time and scheduled run-log retention and idempotency-key expiry |
| `src/internal.mjs` | the token-gated `/internal/*` API for the gateway |
| `src/site.mjs` | canonical site and gateway origins from the environment |
| `src/db.mjs` | SQLite schema, transactions, key and password hashing, sessions |
| `src/server.mjs` | HTTP, the control plane, and the UI |
| `public/` | the web UI, static HTML/CSS/JS, no build step |
| `pages/`, `blog/`, `changelog/` | the Zudoku docs site |
| `docs/publish.md` | the publisher contract |
| `test/` | assert-based offline suites |

## Known limits

- No password reset and no email delivery: a forgotten password means a new
  account, and review happens on the site, not in an inbox.
- Submissions are reviewed by hand, so publishing is not instant.
- Tool execution is at the gateway. If Node is down, the gateway's `/v1/run`
  answers `503 upstream_unavailable`: run audit is fail-closed, so a call is never
  executed unrecorded.
- MCP is the gateway's remote endpoint at `/mcp`; Node no longer ships a stdio
  bridge.
- Catalog coverage is what the enumerator reached: upstream cursor paging stops
  after roughly 200 to 300 documents per provider, so `catalog_complete` is
  reported by `/public/v1/stats` rather than assumed.
- Rate limiting is per process and in-memory; restarting resets it. Anonymous
  keys have no long-window run quota beyond these per-IP limits.
- Run history is kept forever by default (`OPENOID_RUN_RETENTION_DAYS=0`). With
  pruning enabled, `ledger` rows are left in place and can reference a deleted
  `run_id`. Idempotency keys expire after `OPENOID_IDEM_TTL_DAYS` (default 7); a
  retry after expiry runs fresh with a new `run_id`.
- Single-writer SQLite with `journal_mode=wal`: fine for one host, not a cluster.

## License

MIT, see [LICENSE](LICENSE). Issues and pull requests welcome; publisher entries
especially.
