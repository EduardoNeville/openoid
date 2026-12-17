# Deploying Openoid

Openoid is one stateless Node container plus a SQLite volume. Cloudflare Tunnel
terminates TLS, Traefik routes by hostname, and the container serves port 8890
on the external `proxy-net`. No host port is published.

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| CF[Cloudflare edge]
  CF -->|tunnel 01627bec| CD[cloudflared container]
  CD -->|http://traefik:80| TR[Traefik container]
  TR -->|Host openoid.dev| O[openoid container :8890]
  O --- V[(openoid-data volume)]
```

The legacy tailnet systemd unit is **not** the serving path any more; see
[Legacy tailnet unit](#legacy-tailnet-unit-cleanup) for its current state and
cleanup.

## Files

| File | Purpose |
| --- | --- |
| `Dockerfile` | Multi-stage `node:24-bookworm-slim`: a Node stage builds the Zudoku docs into `docs-site`, the runtime stage copies only `docs-site` (no `node_modules`) and runs as `node`, healthcheck on `/` |
| `deploy/entrypoint.sh` | Refreshes `/app/data` from `/app/seed` on every boot and ingests the catalog, then `exec`s the server |
| `deploy/docker-compose.yml` | `openoid` service, `openoid-data` volume, Traefik labels, `proxy-net`, no published ports; reads the shared env file plus the Node-only secret env file (see [Env files](#env-files-and-secret-split)) |
| `deploy/cloudflare-ingress.sh` | Fallback only: inserts the `openoid.dev` hostname into a local `config.yml` if the tunnel is ever switched back from dashboard management |
| `deploy/prune-images.sh` | Post-deploy local image retention: keeps the newest `OPENOID_KEEP_IMAGES` (default 5) `sha-*` tags plus current, previous and `:latest`, and prunes dangling layers |
| `tools/backup.mjs` | Snapshot tool behind `npm run backup` (see [Backup and restore](#backup-and-restore)) |
| `deploy/openoid.service` | Legacy tailnet user unit, kept for reference; not the deployed service |
| `.github/workflows/deploy.yml` | PRs build an image only; `main` pushes and manual dispatches build locally on the runner and deploy |
| `.github/workflows/ci.yml` | `test`, `docs` and `image` jobs; builds, verifies and runs the image to prove it serves |

## Deploy

The deploy workflow runs on the self-hosted runner
`[self-hosted, linux, x64, phalanx]`. Everything is built locally on the host:
there is **no GHCR push and no GHCR pull** (host egress to GHCR's upload endpoint
intermittently black-holes in SYN-SENT). The image name keeps the
`ghcr.io/eduardoneville/openoid` prefix as a local tag only.

- A pull request runs the `build` job: `docker build --platform linux/amd64 -t
  ghcr.io/eduardoneville/openoid:pr-<number> .`. It never deploys and never
  pushes.
- A push to `main` or a `workflow_dispatch` runs the `deploy` job (concurrency
  group `deploy-openoid`, not cancel-in-progress):
  1. Checks that the runner can reach Docker and the `proxy-net` network.
  2. Builds `ghcr.io/eduardoneville/openoid:sha-<commit>` locally with
     `docker build --platform linux/amd64 -t ... .`. No host docs build step is
     needed: the `Dockerfile` runs its own docs stage.
  3. Records the currently running image for rollback via
     `docker inspect -f '{{.Config.Image}}' openoid` (empty when nothing runs).
  4. Runs
     `docker compose -f deploy/docker-compose.yml up -d --wait --wait-timeout 180`
     with `OPENOID_TAG=sha-<commit>`.
  5. If the `up` step fails (container never becomes healthy), rolls back to the
     recorded previous local image by deriving its tag and running the same
     `OPENOID_TAG=<previous-tag> ... up -d --wait --wait-timeout 180`. The
     previous image must still exist on the host; rollback refuses if there was
     no previous container, if it is already the failed tag, or if the image is
     missing. `--wait-timeout 180` bounds the wait; expect up to 180 s of
     5xx/connection errors during a failed deploy because the new container
     replaces the old one before `--wait` gives up on it.
  6. Creates the DNS route with
     `docker exec cloudflare cloudflared tunnel route dns 01627bec-9f81-4672-9452-5e748bbdd4c2 openoid.dev`
     ("record already exists/configured" counts as success). It does **not**
     edit tunnel ingress or restart `cloudflared`; ingress is dashboard-managed.
  7. Verifies the public site by curling `https://openoid.dev/` through
     Cloudflare DoH (`--doh-url https://cloudflare-dns.com/dns-query`) until the
     Openoid HTML appears: 30 attempts × 10 s. DoH avoids a stale negative cache
     in the host resolver.

After a deploy, confirm the container before trusting the site:

```bash
docker inspect -f '{{.State.Health.Status}}' openoid   # want: healthy
docker logs openoid --tail=100
```

### Manual fallback

Use this if the runner cannot be started. Run as a user with Docker access,
from a checkout of `main` after merge. No registry login or pull is needed:
build locally, or reuse an existing local tag.

```bash
cd ~/projects/openoid
git pull

# Build locally.
docker build --platform linux/amd64 -t ghcr.io/eduardoneville/openoid:sha-<commit> .
# Or reuse an existing local tag: docker images ghcr.io/eduardoneville/openoid

OPENOID_TAG=sha-<commit> docker compose -f deploy/docker-compose.yml up -d --wait --wait-timeout 180

# DNS route only (ingress is managed in the Cloudflare dashboard).
docker exec cloudflare cloudflared tunnel route dns \
  01627bec-9f81-4672-9452-5e748bbdd4c2 openoid.dev || true   # "already exists" is fine

curl -fsS --doh-url https://cloudflare-dns.com/dns-query https://openoid.dev/ | grep -q Openoid && echo live
```

Traefik discovers the container from its labels on `proxy-net`, so no Traefik
restart is needed. Do not edit
`/home/eduardoneville/deepblue-flux/cloudflared/config.yml` or restart
`cloudflared` as part of a deploy; see [Tunnel management](#tunnel-management).

### Rollback by hand

Read the running image and the previous local image recorded from
`docker inspect`, then redeploy the previous tag with the same health wait. No
registry access is involved; any local tag present on the host can be used:

```bash
docker inspect -f '{{.Config.Image}}' openoid           # ghcr.io/eduardoneville/openoid:sha-<commit>
docker images ghcr.io/eduardoneville/openoid            # tags present locally
OPENOID_TAG=sha-<previous-commit> docker compose -f deploy/docker-compose.yml up -d --wait --wait-timeout 180
```

Tunnel ingress is untouched by a rollback; the DNS record stays.

## Env files and secret split

The gateway never needs the BYOK sealing key, so the environment is split:

| File | Owner / mode | Read by | Contents |
| --- | --- | --- | --- |
| `/home/eduardoneville/.config/openoid-shared/env` | `eduardoneville:docker`, `0640` (dir `0750`) | Node and gateway | `OPENOID_INTERNAL_TOKEN` and provider credentials |
| `/home/eduardoneville/.config/openoid-secret/env` | `eduardoneville:docker`, `0640` (dir `0750`) | Node only | `OPENOID_SECRET` (same value, do not rotate) |

`deploy/docker-compose.yml` adds both `env_file` entries on the `openoid`
service only:

```yaml
env_file:
  - /home/eduardoneville/.config/openoid-shared/env
  - /home/eduardoneville/.config/openoid-secret/env
```

The gateway compose project reads only the shared env. Both files stay out of
the image and the repository.

Editing an env file requires **recreating** the affected container (compose
does not notice content changes on its own): use
`OPENOID_TAG=sha-<commit> docker compose -f deploy/docker-compose.yml up -d --force-recreate --wait --wait-timeout 180`
(or the gateway's own equivalent). Rotating `OPENOID_SECRET` invalidates every
stored BYOK provider key; rotating `OPENOID_INTERNAL_TOKEN` requires
recreating both Node and the gateway with the same new value or `/internal/*`
returns `403`.

### Owner migration (one-time, item 3)

Move the value without changing it, then verify the gateway no longer sees the
secret:

```bash
# 1. Create the Node-only env file with the SAME value (do not regenerate it).
install -d -m 0750 -o eduardoneville -g docker ~/.config/openoid-secret
umask 027
grep '^OPENOID_SECRET=' ~/.config/openoid-shared/env > ~/.config/openoid-secret/env
chown eduardoneville:docker ~/.config/openoid-secret/env
chmod 0640 ~/.config/openoid-secret/env
test -s ~/.config/openoid-secret/env   # must be non-empty before removing the line

# 2. Remove OPENOID_SECRET from the shared env.
sed -i '/^OPENOID_SECRET=/d' ~/.config/openoid-shared/env

# 3. Recreate the containers (compose does not detect env_file content edits).
docker compose -f deploy/docker-compose.yml up -d --force-recreate --wait --wait-timeout 180
# recreate the gateway container with its compose project the same way

# 4. Verify: gateway must print nothing, Node must have the value.
docker exec openoid-gateway-gateway-1 env | grep OPENOID_SECRET || echo "gateway: absent (ok)"
docker exec openoid env | grep '^OPENOID_SECRET=' >/dev/null && echo "node: present (ok)"
```

Existing sealed provider keys stay readable only if the moved value is
byte-for-byte the old `OPENOID_SECRET`.

`deploy/docker-compose.yml` also sets `OPENOID_GATEWAY_URL: http://gateway:8892`
over `proxy-net` and takes `OPENOID_GATEWAY_PUBLIC_ORIGIN` from the env file or
the compose default `https://gateway.openoid.dev`. The gateway's own compose
publishes `127.0.0.1:8892:8892` on the host loopback only (for host curl) while
Traefik routes `gateway.openoid.dev` on `proxy-net`. `OPENOID_PUBLIC_ORIGIN`
(compose default `https://openoid.dev`) is never derived from the request's
`Host` header, which would print the proxy's own address to visitors.

## Docs build

Docs, blog and changelog are a static Zudoku build from `pages/`, `blog/` and
`changelog/` (the `docs:build` script, with `openapi.json` generated from
`tools/openapi.mjs` pre-build for the site control plane; the gateway publishes
its own `/openapi.json` for the tool routes).

CI (`.github/workflows/ci.yml`) has two related jobs:

- `docs` (Node `22.22.0`): `npm ci`, `npm run docs:build`, verifies the
  expected output files and absence of `*.map`, copies `dist` to `docs-site`
  and uploads it as the `docs-site` artifact (1 day retention).
- `image` (`needs: docs`): downloads the `docs-site` artifact, builds
  `openoid:ci`, runs it on `127.0.0.1:8894` and proves it serves: `/health`,
  non-root uid, app shell, docs at `/app/docs-site/docs/quickstart.html`, and
  no `/app/node_modules`.

The deploy workflow does **not** build docs on the host or depend on the CI
artifact: a plain `docker build` (as `deploy.yml` runs) executes the
`Dockerfile`'s own Node docs stage and copies only `docs-site` into the runtime
stage, so the runtime image keeps no `node_modules`.

The Node process serves `/docs`, `/blog` and `/changelog` from
`/app/docs-site`. The tool plane has moved to the gateway: Node answers `404` on
`/v1/discover`, `/v1/inspect`, `/v1/run`, `/SKILL.md`, `/llms.txt`,
`/llms-full.txt`, `/openapi.json` and `/.well-known/*`; those live at
`https://gateway.openoid.dev`.

## Boot

`deploy/entrypoint.sh` copies the image's seed files from `/app/seed` into
`/app/data` on every boot — `catalog.json`, `catalog.local.json`,
`providers.curation.json`, `catalog.native.json`, plus `catalog.keywords.json`
from the keyword enrichment — then runs `node src/ingest.mjs` on every boot and
starts `node src/server.mjs`; the gateway registry sync then adds hosted rows on
the live network. The ingest is idempotent, tombstones stale rows and never
touches the native endpoints, so a new image's retirements, prices, keywords
and curated hosts reach an existing volume instead of only a fresh one. If the
ingest fails the site still starts on the catalog the volume already holds; a
failed ingest on an empty database exits non-zero. The server seeds the native
endpoints itself.

The database is gitignored and lives on the `openoid-data` volume at
`/app/data/openoid.db` (with its WAL files), not in the image. To inspect it:

```bash
docker exec openoid sh -c 'ls -la /app/data'
```

## Backup and restore

Snapshots are produced by `tools/backup.mjs` through `npm run backup`:

- **Container mode (default):** runs against the live `openoid` container and
  `openoid-data` volume, making a consistent SQLite copy with `VACUUM INTO`
  (never a raw copy of a WAL-active DB) and copying both env files.
- **Local mode:** set `OPENOID_BACKUP_MODE=local` (and optionally
  `OPENOID_DB=/path/to/openoid.db`) to snapshot a local checkout database for
  testing.

```bash
npm run backup    # owner action: run once on the host after item 1 lands
```

Each run writes `~/openoid-backups/<YYYY-MM-DD>/` containing `openoid.db` (a
consistent SQLite copy made with `VACUUM INTO`), `openoid-shared.env`, and
`openoid-secret.env` when present — files at `0600` inside a `0700` directory.
It refuses to overwrite an existing snapshot. After a successful snapshot it
keeps the newest `OPENOID_BACKUP_KEEP` dated directories (default 14) and prunes
older `YYYY-MM-DD` directories; it never prunes the snapshot just written.

Overrides and the optional daily cron owner action:

| Variable | Default | Purpose |
| `OPENOID_BACKUP_MODE` | `container` | `container` (live Docker) or `local` (`OPENOID_DB`) |
| `OPENOID_BACKUP_DIR` | `~/openoid-backups` | parent directory for dated snapshot dirs |
| `OPENOID_BACKUP_KEEP` | `14` | dated snapshots kept after a successful snapshot |
| `OPENOID_DB` | `data/openoid.db` | local-mode SQLite file |

```cron
17 3 * * * cd /home/eduardoneville/projects/openoid && npm run backup >> /home/eduardoneville/.local/state/openoid-backup.log 2>&1
```

### Restore

The database and `OPENOID_SECRET` must come from the same point in time.
Restoring an old database with a different secret leaves every stored provider
key undecryptable; losing or rotating `OPENOID_SECRET` breaks existing provider
keys even if the database is intact.

1. Stop and remove the container, **keeping** the `openoid-data` volume:

   ```bash
   OPENOID_TAG=sha-<running-commit> docker compose -f deploy/docker-compose.yml down
   ```

2. Put the snapshot's SQLite file into the volume as `/app/data/openoid.db`,
   remove the old `-wal`/`-shm` files so SQLite cannot replay a stale WAL, and
   keep the file owned by `node` (uid `1000`):

   ```bash
   SNAPSHOT=~/openoid-backups/<YYYY-MM-DD>
   ls -la "$SNAPSHOT"
   docker run --rm -v openoid-data:/data -v "$SNAPSHOT":/snapshot:ro \
     node:24-bookworm-slim \
     sh -c 'cp /snapshot/openoid.db /data/openoid.db && rm -f /data/openoid.db-wal /data/openoid.db-shm && chown 1000:1000 /data/openoid.db'
   ```


3. Restore both env files from the snapshot copies to their host paths
   (`0640 eduardoneville:docker`, parent dirs `0750`):

   ```bash
   install -m 0640 -o eduardoneville -g docker "$SNAPSHOT/openoid-shared.env" ~/.config/openoid-shared/env
   install -m 0640 -o eduardoneville -g docker "$SNAPSHOT/openoid-secret.env" ~/.config/openoid-secret/env
   ```

   Verify the shared file has no `OPENOID_SECRET` and the secret file has the
   matching value. If restoring a pre-split snapshot, `openoid-shared.env` still
   carries `OPENOID_SECRET`; split it into the two files after restoring.

4. Recreate the container with the local tag that was running, then verify:

   ```bash
   OPENOID_TAG=sha-<running-commit> docker compose -f deploy/docker-compose.yml up -d --wait --wait-timeout 180
   curl -fsS https://openoid.dev/health
   curl -fsS https://openoid.dev/public/v1/stats
   ```

## Retention policies

### Run log and idempotency keys

The retention job runs in-process on boot and on an interval (unref'd timer),
is idempotent and does not block requests:

| Variable | Default | Behavior |
| --- | --- | --- |
| `OPENOID_IDEM_TTL_DAYS` | `7` | Idempotency keys older than the TTL are set to `null`; run rows are kept, and a replay after expiry executes fresh with a new `run_id` |
| `OPENOID_RUN_RETENTION_DAYS` | `0` | `0` keeps all run history; a positive value prunes run rows older than N days |
| `OPENOID_RETENTION_INTERVAL_MINUTES` | `60` | How often the job runs after boot |

`ledger` has no foreign key to `runs` but stores `run_id` references, so
pruning old runs leaves ledger rows pointing at removed run ids.

### Images

After a successful deploy (not before the rollback window), the deploy job
runs `deploy/prune-images.sh`. It keeps the newest `OPENOID_KEEP_IMAGES` local
`sha-*` tags (job env, default `5`, integer `>= 2`), always protects the
current `OPENOID_TAG`, the previous image recorded from `docker inspect`
before the swap, and `:latest` if present, then removes older `ghcr.io/eduardoneville/openoid:sha-*`
tags with best-effort `docker rmi` and prunes dangling images with
`docker image prune -f` (never `-a`). PR build tags and the CI image job's
`openoid:ci-<run_id>` image are cleaned up separately (the CI cleanup also
best-effort removes the legacy shared `openoid:ci` tag). Manual cleanup one-liner (keeps the
newest six local `sha-*` images; verify the current tag is among them and the
previous tag remains):

```bash
docker images --filter=reference='ghcr.io/eduardoneville/openoid:sha-*' \
  --format '{{.CreatedAt}} {{.Tag}}' | sort -r | tail -n +7 |
  awk '{print $NF}' | xargs -r -I{} docker rmi "ghcr.io/eduardoneville/openoid:{}"
for img in openoid:ci openoid:pr17; do docker rmi "$img" 2>/dev/null || true; done
docker image prune -f
```

### Backups

One dated directory per day under `~/openoid-backups/<YYYY-MM-DD>/`; existing
snapshots are never overwritten. The backup tool keeps the newest
`OPENOID_BACKUP_KEEP` dated directories (default 14) and prunes older
`YYYY-MM-DD` directories after a successful snapshot; you can also prune old
dated directories manually.

## Tunnel, DNS and domains

### Tunnel management

The `01627bec-9f81-4672-9452-5e748bbdd4c2` tunnel (`deepblue-tunnel`) is
managed from the Cloudflare dashboard, not from the local `config.yml`. Ingress
hostnames live under **deepblue-tunnel → Public Hostname → `http://traefik:80`**;
`openoid.dev` was added on 2026-12-11. The live ingress is the remote
configuration; `/home/eduardoneville/deepblue-flux/cloudflared/config.yml` is a
fallback ignored while remote management is enabled.

Do **not** edit the local `config.yml` or restart `cloudflared` as part of a
deploy. The deploy workflow only creates the DNS route
(`cloudflared tunnel route dns`, idempotent); Traefik discovers the container
from its labels on `proxy-net`. If the tunnel is ever switched back to a local
configuration, `deploy/cloudflare-ingress.sh` provides the matching entry:

```bash
docker run --rm -u 0:0 -v /home/eduardoneville/deepblue-flux:/work \
  -v "$PWD/deploy:/scripts:ro" alpine:3.21 \
  sh /scripts/cloudflare-ingress.sh openoid.dev
```

### Old domain cleanup (owner action)

The repo code and docs contain no `openoid.eduardoneville.com` or
`gateway.eduardoneville.com` references any more (verified; the remaining
`eduardoneville.com` strings are an unrelated provider host). Remove the old
public hostnames and DNS records in the Cloudflare dashboard:

1. **deepblue-tunnel → Public Hostnames:** delete `openoid.eduardoneville.com`
   and `gateway.eduardoneville.com`.
2. **DNS → Records:** delete their CNAME records. (`cloudflared tunnel route dns`
   creates records but does not delete them.)

See the plan `DOMAIN-OPENOID-DEV.md` for the migration history.

## Legacy tailnet unit (cleanup)

The old tailnet path is legacy/optional, not the serving site. On the host as
of 2026-12-16:

- `~/.config/systemd/user/openoid.service` (installed from
  `deploy/openoid.service`, `ExecStart` names an nvm node by absolute path) is
  **enabled and active** on `127.0.0.1:8890`, with its own database at
  `~/projects/openoid/data/openoid.db`, its own env `~/.config/openoid/env`
  (mode 600, still contains `OPENOID_SECRET`), and log
  `~/.local/state/openoid.log`.
- `tailscale serve` no longer exposes `:8890` (no `:8890` entry in
  `tailscale serve status` as of 2026-12-16).

The container publishes no host ports, so the unit does not conflict with it,
but it should be cleanly disabled. Owner cleanup:

```bash
systemctl --user disable --now openoid
tailscale serve --https=8890 off   # only if the serve entry was re-enabled
```

The unit's `~/.config/openoid/env` still holds `OPENOID_SECRET`; its database is
separate from the `openoid-data` volume and is not part of the container
backup. Only remove the old DB or env after confirming you do not need them.

## Runner

The Actions runner `phalanx-EduardoNeville-openoid` is online. It was
started once as a detached process, so after a reboot it must be started again
or installed as a service. `svc.sh` requires root and its `install` command
takes the run-as user as the second argument (verified in `svc.sh`):

```bash
cd /opt/actions-runner/EduardoNeville-openoid && sudo ./svc.sh install ghrunner && sudo ./svc.sh start
```

Check it with `sudo ./svc.sh status`. The site does not depend on the runner;
the runner is needed only to build and deploy future changes.

## Security notes

- The container is not privileged, mounts no Docker socket, publishes no
  ports, drops all capabilities, and runs as the unprivileged `node` user.
- No secrets are baked into the image: `.dockerignore` excludes the DB and the
  harvest/evidence data. `GITHUB_TOKEN` comes from Actions.
- A public instance exposes free key minting (`POST /v1/keys`). Add
  `OPENOID_ALLOW_SIGNUP: "0"` to the service environment if you do not want
  anonymous keys; publisher accounts (`POST /v1/accounts`) are part of the site.
