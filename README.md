# Openoid

An open-source marketplace for MCP servers. Publishers submit a server, we review
it and add it to the catalog; people and agents then call every hosted tool through
one origin, free, with no account.

Live at **https://openoid.eduardoneville.com** · [GitHub](https://github.com/EduardoNeville/openoid) ·
MIT licensed · Node 22 built-ins only, no build step, no runtime dependencies.

**4,388 endpoints · 151 providers · 74 subjects · 114 free to run.** Live counts:
[`/public/v1/stats`](https://openoid.eduardoneville.com/public/v1/stats).

## What it is

One origin that hosts a catalog of MCP servers and HTTP tools and serves it three
ways: a web UI, a REST API, and an MCP server any harness can attach to. Catalog
rows show what the provider charges you; we add no markup, and there is no
subscription, seat or card. Where a provider requires its own account, you bring
your own key and pay that provider directly.

The loop is **discover → inspect → run**: search by need, read the authoritative
input schema, call it, get typed JSON back. Every call is recorded, so the run log
is an audit trail; nothing is charged for it.

- **Anonymous by default.** Browsing the catalog and calling the MCP server never
  needs an account or a password. `POST /v1/keys` with an optional email returns a
  free key, no password.
- **MCP-native.** One stdio server exposes `discover`, `inspect`, `run` and `runs`
  to Claude Code, Cursor, or any MCP harness.
- **REST, no SDK.** `POST /v1/discover`, `/v1/inspect`, `/v1/run`; a read-only
  `/public/v1/*` surface answers without a key.
- **Free endpoints need no key.** The $0 tools (page metadata, readable text,
  tech fingerprint, headers and redirects, robots/sitemap/feeds, DNS, SEC facts,
  jobs, domain rank) run anonymously under a per-IP limit.
- **An account only to publish.** Email and password, a session cookie, and a form
  at [`/publish`](https://openoid.eduardoneville.com/publish). Nothing else on the
  site asks you to sign in.

## Use it

MCP over stdio, four tools. The server is a thin client of the hosted API at
`https://openoid.eduardoneville.com`, so a key minted there is all the setup it
needs:

```json
{
  "mcpServers": {
    "openoid": {
      "command": "node",
      "args": ["/path/to/openoid/src/mcp.mjs"],
      "env": { "OPENOID_API_KEY": "ok_...", "OPENOID_ORIGIN": "https://openoid.eduardoneville.com" }
    }
  }
}
```

`OPENOID_API_KEY` is required; `OPENOID_ORIGIN` is optional and defaults to the
hosted origin above. A key is free and anonymous: `POST /v1/keys` with `{}` or
`{"email":"you@example.com"}`.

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

Status codes: `400` invalid input (with per-field issues), `401` missing key,
`404` unknown endpoint, `409` already pending, `422` tool failure, `429` rate
limited.

## Publishing your MCP server

The catalog grows because publishers add to it. Publishing needs an identifiable
account: open [`/publish`](https://openoid.eduardoneville.com/publish), register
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
- Provider keys (bring-your-own-key) are sealed at rest with `OPENOID_SECRET` and
  never logged or echoed back.
- Inputs are validated against each endpoint's JSON Schema before any network call.
- URL-fetching endpoints refuse loopback, private, link-local, CGNAT and
  cloud-metadata addresses (`169.254.169.254` included).
- Rate limits: 120 req/min per IP, 240 on `/public/*`. Abuse quotas reset every
  five hours: 300 anonymous runs, 30 keys, 20 accounts and 40 sign-ins per IP.
- No analytics, no third-party scripts, no external assets in the UI.

## Routes

| route | what it does |
|---|---|
| `POST /v1/keys` | mint a free anonymous key, optional `email` |
| `POST /v1/discover` | search the catalog: `query`, `category`, `provider`, `limit`, `offset` |
| `POST /v1/inspect` | one endpoint with its authoritative input schema |
| `POST /v1/run` | execute an endpoint; no key needed for the $0 tools |
| `GET /v1/runs`, `GET /v1/runs/{id}` | your run log |
| `POST /v1/accounts` | register a publisher account (email, password) |
| `POST /v1/sessions`, `DELETE /v1/sessions` | sign in, sign out |
| `GET /v1/me`, `PATCH /v1/me` | your account, your publisher name |
| `POST /v1/publish` | submit a tool for review |
| `GET /v1/me/submissions` | your submissions, newest first |
| `POST /v1/provider-keys`, `GET /v1/provider-keys`, `DELETE /v1/provider-keys/{provider}` | bring-your-own-key storage |
| `GET /public/v1/{stats,endpoints,endpoints/{id},providers,categories}` | the read-only catalog, no key |
| `GET /public/v1/content/{blog,docs}[/{slug}]` | the blog and the manual as JSON, no key |
| `GET /blog`, `/blog/{slug}`, `/blog/feed.xml` | the blog, RSS, and every post also as `/blog/{slug}.md` |
| `GET /docs`, `/docs/{slug}`, `/docs/llms.txt` | the manual: quickstart, API, MCP, publishing, self-hosting |
| `GET /categories` | every subject with its endpoint count, price floor and providers |
| `GET /brand` | the mark, the palette and the type scale |
| `GET /.well-known/{agent-skills/index.json,api-catalog}` | the skill manifest (with its digest) and the API catalog |
| `GET /openapi.json`, `/llms.txt`, `/llms-full.txt`, `/SKILL.md` | generated machine-readable docs |
| `GET /health` | liveness |

Pages: `/` catalog, `/categories`, `/docs/*`, `/blog/*`, `/brand`, `/publish`, `/about`,
`/agents`, `/account`, plus the
detail templates `/e/{id}`, `/p/{id}`, `/c/{id}`.

## Tests

No network is required for the offline suites; they are assert-based Node scripts.

```bash
npm test                                        # the core loop end to end
for t in test/*.test.mjs; do node "$t"; done    # every suite
```

The suites cover the boot path and the served shell, catalog shape and quality
gates, the generic connector and its SSRF guard, provider-key sealing, the free
endpoints, the generated agent docs, and the account, session and publishing
contract.

CI runs the same suites plus a container build, run and health check.

## Develop locally

For local development, from a checkout: Node 22.5+, no dependencies to install.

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

`deploy/` carries the container entrypoint, a compose file and a systemd unit.

## Layout

| path | role |
|---|---|
| `src/catalog.mjs` | the native catalog: providers, endpoints, prices, input schemas |
| `src/executor.mjs` | the generic HTTP connector: request building, auth, SSRF guard, caps |
| `src/providers.config.mjs` | per-provider `base_url` / auth scheme / path rewrite |
| `data/catalog.json` | the ingested catalog |
| `data/catalog.local.json` | curated endpoints outside the ingest |
| `src/schema.mjs` | flattens upstream parameter groups into one enforceable input schema |
| `src/ingest.mjs` | loads `data/catalog.json` into SQLite (tombstones stale rows) |
| `src/tools.mjs` | the handlers, the SSRF guard, fetch/parse utilities |
| `src/core.mjs` | discover / inspect / run, accounts and publishing |
| `src/db.mjs` | SQLite schema, transactions, key and password hashing, sessions |
| `src/docs.mjs` | `/llms.txt`, `/llms-full.txt`, `/SKILL.md`, `/openapi.json` |
| `src/server.mjs` | HTTP and the UI |
| `src/mcp.mjs` | stdio MCP server (`discover`, `inspect`, `run`, `runs`), a client of the hosted REST API |
| `public/` | the web UI, static HTML/CSS/JS, no build step |
| `docs/publish.md` | the publisher contract |
| `test/` | assert-based offline suites |

## Known limits

- No password reset and no email delivery: a forgotten password means a new
  account, and review happens on the site, not in an inbox.
- Submissions are reviewed by hand, so publishing is not instant.
- No streaming or async runs: a call is bounded by the connector's 20 s timeout.
- Catalog coverage is 99.8% of the endpoints our enumerator can reach; upstream
  cursor paging stops after roughly 200 to 300 documents per provider, so
  `catalog_complete` is reported by `/public/v1/stats` rather than assumed.
- Nested object schemas and `anyOf`/`items` are not enforced; documented formats
  (`uri`, `email`, `uuid`, `date`, `date-time`) are.
- Rate limiting is per process and in-memory; restarting resets it.
- Single-writer SQLite with `journal_mode=wal`: fine for one host, not a cluster.
- MCP is stdio only; there is no remote MCP transport yet.

## License

MIT, see [LICENSE](LICENSE). Issues and pull requests welcome; publisher entries
especially.
