---
title: Self-hosting
description: "Run the API and the UI yourself: environment variables, the seed and ingest steps, one SQLite file, and the limits that come with it."
---

The whole thing is Node 22.5 or newer and no runtime dependencies: `src/` is the API and the
catalog, `public/` is the UI, and all state lives in one SQLite file. Clone the repository and
run it from the checkout.

```bash
git clone https://github.com/EduardoNeville/openoid
cd openoid
```

## Environment variables

| variable | default | what it does |
|---|---|---|
| `PORT` | `8787` | the port the HTTP server listens on |
| `HOST` | `0.0.0.0` | the address it binds |
| `OPENOID_DB` | `data/openoid.db` | the SQLite file: catalog, accounts, sessions, runs and sealed provider keys |
| `OPENOID_PUBLIC_ORIGIN` | `https://openoid.dev` | the site's canonical origin (links, sitemap, `{{GATEWAY}}` substitution); never taken from the request `Host` header |
| `OPENOID_GATEWAY_PUBLIC_ORIGIN` | `https://gateway.openoid.dev` | the gateway origin printed into the site's pages and meta tag |
| `OPENOID_GATEWAY_URL` | `http://gateway:8892` | where the gateway registry sync fetches `/registry.json` |
| `OPENOID_INTERNAL_TOKEN` | unset | required for `/internal/*`, the token-gated API the gateway calls for catalog, auth, BYOK and run claim/finish |
| `OPENOID_SECRET` | unset | seals stored provider keys. 32 bytes as 64 hex characters or base64, or any passphrase, which is hashed with SHA-256. Without it, `POST /v1/provider-keys` answers `501 byok_unavailable` |
| `OPENOID_ALLOW_SIGNUP` | `1` | set to `0` to close public key minting: `POST /v1/keys` then answers `403 signup_disabled`, and keys come from the operator |
| `OPENOID_IDEM_TTL_DAYS` | `7` | days an `Idempotency-Key` replays before it expires; `0` disables expiry |
| `OPENOID_RUN_RETENTION_DAYS` | `0` | `0` keeps all run history; a positive N deletes run rows older than N days |
| `OPENOID_RETENTION_INTERVAL_MINUTES` | `60` | how often the retention/expiry job runs after its boot pass. Malformed values fall back to the defaults |

Behind a reverse proxy, set `OPENOID_TRUST_PROXY=1`: rate limiting then keys on the first
`x-forwarded-for` address instead of one shared proxy address.

On the hosted compose deployment the variables are split across two env files:
`/home/eduardoneville/.config/openoid-shared/env` (`OPENOID_INTERNAL_TOKEN` and
provider credentials, read by both the Node and gateway compose projects) and
`/home/eduardoneville/.config/openoid-secret/env` (`OPENOID_SECRET`, read only by
the Node `openoid` service). The gateway never gets `OPENOID_SECRET`; it fetches
provider keys through `/internal/provider-key`. Keep the same `OPENOID_SECRET`
value when moving it or existing sealed provider keys become unreadable. Editing
either file requires recreating the affected containers.

## Seed, ingest, start

```bash
node src/seed.mjs owner@local   # native catalog, curated local endpoints, one account
node src/ingest.mjs             # data/catalog.json into SQLite
export OPENOID_SECRET=$(node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))")
node src/server.mjs             # API and UI on :8787
```

`seed.mjs` prints the account it created and its key once; the key is stored only as a hash, so
copy it. `ingest.mjs` loads the harvested catalog, leaves the hand-written native endpoints
alone, and tombstones rows that are no longer in the file, so it is safe to re-run after a new
harvest. The server seeds the native catalog itself on boot, which is why a fresh instance
already answers with the free endpoints.

The secret above is generated once per shell. Keep it: a secret generated again on the next
start makes the provider keys already sealed with the old one unreadable.

Run them with the same `OPENOID_DB` you give the server, or the work lands in a different file:

```bash
OPENOID_DB=/var/lib/openoid/openoid.db node src/seed.mjs owner@local
OPENOID_DB=/var/lib/openoid/openoid.db node src/ingest.mjs
OPENOID_DB=/var/lib/openoid/openoid.db PORT=8787 node src/server.mjs
```

`deploy/` carries what the hosted instance runs on: a container entrypoint that ingests the
catalog on first boot, a compose file and a systemd unit.

## One SQLite file, one writer

The database uses `journal_mode=wal`, and SQLite allows a single writer at a time. That is fine
for one host and one server process: reads stay fast during a write, and the run log, the
sessions and the catalog share one file with no extra service to run. It is not a cluster: do
not point two server processes at the same file, and scale by giving each instance its own
database.

Keys, passwords and session tokens are stored as hashes, never as plaintext. Provider keys are
the exception that needs `OPENOID_SECRET` on Node only, because the gateway fetches them through
`/internal/provider-key` to send them upstream.

## Run history and idempotency keys

The server runs a retention job once on boot and then every
`OPENOID_RETENTION_INTERVAL_MINUTES` (default 60) on an unref'd timer, in the same process. The
job is idempotent, does not depend on requests, and records its last pass in `meta`:
`retention_last_run_at`, `retention_last_idem_expired` and `retention_last_runs_pruned`.
Malformed values for the three variables fall back to their defaults.

- **Idempotency keys** expire after `OPENOID_IDEM_TTL_DAYS` days (default 7; `0` disables
expiry). Expiry sets `idem_key = null` on the old run row; the run and its history stay. A
retry with an expired key executes fresh and gets a new `run_id`, while a key that is still
fresh replays through the unique index on `(account_id, idem_key)`.
- **Run rows** are kept forever by default (`OPENOID_RUN_RETENTION_DAYS=0`). A positive value
deletes rows from `runs` older than that many days. `ledger` is not touched: it has no
foreign key to `runs`, so a pruned run can leave a `ledger.run_id` that no longer resolves.

Back up with `npm run backup`: for a local `OPENOID_DB`, run
`OPENOID_BACKUP_MODE=local npm run backup` to write `~/openoid-backups/<YYYY-MM-DD>/openoid.db`
with a consistent `VACUUM INTO` copy (never a raw copy while WAL is active). Keep the database
and `OPENOID_SECRET` together: without the same secret the sealed provider keys are
unreadable. The container restore runbook is in `deploy/README.md`.

## Known limits

- No password reset and no email delivery. A forgotten password means a new account, and a
  submission's record is the account page, not an inbox.
- Tool execution lives at the gateway; Node serves the site, the catalog and the control plane.
  If Node is down, the gateway's `/v1/run` answers `503 upstream_unavailable` (fail-closed audit).
- Rate limits are per process and in memory, so restarting a process resets them and two
  instances do not share a budget. Put a proxy in front if you need hard limits. Node enforces
  120 req/min per IP (240 on `/public/*`) and five-hour per-IP quotas of 30 keys, 20 accounts
  and 40 sign-ins; the gateway applies its own per-IP burst limit. There is no long-window
  anonymous run quota.
- MCP is served by the gateway at `/mcp` (Streamable HTTP); Node no longer ships a stdio bridge.
- Nested object schemas and `anyOf`/`items` are not enforced on inputs, though the documented
  formats are.
- Catalog coverage is what the enumerator reached: upstream cursor paging stops after roughly 200
  to 300 documents per provider, so `/public/v1/stats` reports `catalog_complete` instead of
  assuming it.
- Idempotency keys expire after 7 days by default and run history is never pruned unless
  `OPENOID_RUN_RETENTION_DAYS` is positive. When pruning is enabled, `ledger` rows remain and
  can reference a removed `run_id`.
