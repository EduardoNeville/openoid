# Deploying Openoid

## Serving on the tailnet (this host)

The host runs the same server as a systemd **user** unit on loopback, with `tailscale serve`
terminating TLS in front of it. No published port, no tunnel, valid certificate, tailnet only.

| | |
| unit | `~/.config/systemd/user/openoid.service` (installed from `deploy/openoid.service`) |
| env | `~/.config/openoid/env`, mode 600: `PORT`, `HOST`, `OPENOID_PUBLIC_ORIGIN`, `OPENOID_GATEWAY_PUBLIC_ORIGIN`, `OPENOID_SECRET` |
| log | `~/.local/state/openoid.log` |
| URL | `https://phalanx.tail281a7a.ts.net:8890/` |
| expose | `sudo tailscale serve --bg --https=8890 http://127.0.0.1:8890` |
| restart | `systemctl --user restart openoid` · status: `systemctl --user status openoid` |

`OPENOID_PUBLIC_ORIGIN` must equal the served URL: it is what the `rel=canonical` link,
sitemap and shell placeholders report. `OPENOID_GATEWAY_PUBLIC_ORIGIN` is the gateway origin
substituted into `{{GATEWAY}}` (the site's `openoid-gateway` meta tag and copy). Linger is enabled, so the unit starts at boot without a login, and the
serve config is persisted by tailscaled. The unit's `ExecStart` names an nvm node by absolute path —
if that version is removed, point it at the current one.

## The container path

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

## Files

| File | Purpose |
| --- | --- |
| `Dockerfile` | Multi-stage `node:24-bookworm-slim`: a Node stage builds the Zudoku docs into `docs-site`, the runtime stage copies only `docs-site` (no `node_modules`) and runs as `node`, healthcheck on `/` |
| `deploy/entrypoint.sh` | Refreshes `/app/data` from `/app/seed` (including `catalog.native.json`) and ingests the catalog on every boot, then `exec`s the server |
| `deploy/docker-compose.yml` | `openoid` service, `openoid-data` volume, Traefik labels, `proxy-net`, no published ports; reads the shared and Node-only secret env files below |
| `deploy/cloudflare-ingress.sh` | Idempotently inserts the one hostname before the `http_status:404` catch-all |
| `.github/workflows/deploy.yml` | Builds on every PR/main push, deploys only on main push or manual dispatch |

## Docs build

Docs, blog and changelog are a static Zudoku build from `pages/`, `blog/` and
`changelog/` (the `docs:build` script, with `openapi.json` generated from
`tools/openapi.mjs` pre-build for the site control plane; the gateway publishes its
own `/openapi.json` for the tool routes). CI runs `npm ci && npm run docs:build` in the `docs`
job, verifies the routes and copies `dist` to `docs-site`; the `image` job
downloads that `docs-site` before `docker build`. The `Dockerfile` also builds
the docs in its own Node stage and copies only `docs-site` into the runtime
stage, so a plain `docker build` (as the deploy workflow does) needs no
host build step and the runtime image keeps no `node_modules`.

The existing Node process serves `/docs`, `/blog` and `/changelog` from
`/app/docs-site`. The tool plane has moved to the gateway: Node answers `404` on
`/v1/discover`, `/v1/inspect`, `/v1/run`, `/SKILL.md`, `/llms.txt`,
`/llms-full.txt`, `/openapi.json` and `/.well-known/*`; those live at
`https://gateway.openoid.dev`.

## Env files and gateway origin

There are two env files on the host, both outside the image and the repository:

| File | Permissions | Read by | Holds |
| --- | --- | --- | --- |
| `/home/eduardoneville/.config/openoid-shared/env` | `0640 eduardoneville:docker` | Node (`openoid`) and the gateway compose project | `OPENOID_INTERNAL_TOKEN` and provider credentials; must **not** hold `OPENOID_SECRET` |
| `/home/eduardoneville/.config/openoid-secret/env` | `0640 eduardoneville:docker`, parent dir `0750` | Node (`openoid`) only, as the second `env_file` | `OPENOID_SECRET`, the BYOK sealing key |

The gateway never needs `OPENOID_SECRET`: it fetches stored provider keys
through the token-gated `POST /internal/provider-key`. The Node-only file must
carry the **same** `OPENOID_SECRET` value that previously lived in the shared
file — do not rotate it, or every sealed provider key in the database becomes
unreadable. Rotating `OPENOID_SECRET` invalidates all stored BYOK keys.

Editing either env file requires recreating the affected containers
(`docker compose -f deploy/docker-compose.yml up -d --force-recreate --wait`
for Openoid, and the same for the gateway compose project); compose does not
reload env-file content into a running container on its own.

`deploy/docker-compose.yml` also sets `OPENOID_GATEWAY_URL: http://gateway:8892`
over `proxy-net` and takes `OPENOID_GATEWAY_PUBLIC_ORIGIN` from the env file or the
compose default `https://gateway.openoid.dev`. The gateway's own
compose publishes `127.0.0.1:8892:8892` on the host loopback only (for host curl
and tailscale serve) while Traefik routes `gateway.openoid.dev` on
`proxy-net`. `OPENOID_PUBLIC_ORIGIN` (compose default
`https://openoid.dev`) is never derived from the request's `Host`
header, which would print the proxy's own address to visitors.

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

## Tunnel management

The `01627bec-9f81-4672-9452-5e748bbdd4c2` tunnel is managed from the
Cloudflare dashboard, not from the local `config.yml`. The live ingress is the
remote configuration; `deepblue-flux/cloudflared/config.yml` is a fallback that
is ignored while remote management is enabled. The Openoid hostname was added
to the remote ingress on 2026-12-11. If the tunnel is ever switched back to a
local configuration, `deploy/cloudflare-ingress.sh` provides the matching
entry.

## Deploy

- A pull request builds the image but never pushes or deploys. Fork PRs keep
  their read-only token and do not touch `:latest`.
- A push to `main` builds and pushes `ghcr.io/eduardoneville/openoid:latest`
  and `:sha-<commit>`, then deploys the exact SHA image.
- `workflow_dispatch` does the same for the selected ref.
- The deploy job pulls the SHA image, runs `docker compose -f deploy/docker-compose.yml up -d --wait --wait-timeout 180`
  with `OPENOID_TAG=sha-<commit>`, edits only the local fallback ingress block,
  validates it when cloudflared supports `tunnel ingress validate`, restarts
  cloudflared only if that file changed, creates the DNS route, and curls the
  public URL through Cloudflare DoH until the Openoid HTML appears.
- If the new container never reports healthy, that `up --wait` step fails and
  the workflow redeploys the image that was running before the swap, so a
  broken image does not stay live. `--wait-timeout 180` bounds the wait.
  Expect up to 180 s of 5xx/connection errors during a failed deploy: the new
  container replaces the old one before `--wait` gives up on it.

After a deploy, confirm the container before trusting the site:

```bash
docker inspect -f '{{.State.Health.Status}}' openoid   # want: healthy
docker logs openoid --tail=100
```

To roll back by hand to the image of an earlier commit (any `sha-<commit>` tag
still in GHCR), read the tag the container is running, then replace it with
that tag and the same health wait:

```bash
docker inspect -f '{{.Config.Image}}' openoid   # ghcr.io/eduardoneville/openoid:sha-<commit>
OPENOID_TAG=sha-<previous-commit> docker compose -f deploy/docker-compose.yml up -d --wait --wait-timeout 180
```

## Image retention on the deploy host

`.github/workflows/deploy.yml` builds `ghcr.io/eduardoneville/openoid:sha-<commit>`
locally and never pushes to GHCR. After the public site verify step succeeds, the deploy
job runs `deploy/prune-images.sh`; a failed deploy never reaches it, so the image the
rollback step needs is still present.

The prune script:

- Keeps the newest `OPENOID_KEEP_IMAGES` local `sha-*` tags (job env, default `5`, must
  be an integer `>= 2`) and always protects the current `OPENOID_TAG`, the previous image
  recorded from `docker inspect openoid` before the swap, and `:latest` if present. The
  previous tag therefore stays on the host for the automatic and manual rollback paths.
- Removes older `sha-*` tags with best-effort `docker rmi` (an in-use tag or shared
  layers do not fail the job), then runs `docker image prune -f` for dangling layers
  only (never `-a`, so unrelated host images are untouched).
- Leaves `ghcr.io/eduardoneville/openoid:pr-<n>` PR build images alone; prune obsolete
  ones by hand if needed.

The CI `image` job tags its image `openoid:ci-<run_id>`, removes that image and its
container in the `always()` cleanup step, and best-effort removes the legacy shared
`openoid:ci` tag. Container logs are still printed before cleanup.

Manual cleanup on the host is an owner action (the repository never runs it on the
live host). Check the running image first; the snippet protects it while removing old
`sha-*` tags beyond the five newest, plus the legacy ad-hoc images:

```bash
current="$(docker inspect -f '{{.Config.Image}}' openoid)"

docker image ls --format '{{.CreatedAt}}|{{.Repository}}:{{.Tag}}' \
  --filter 'reference=ghcr.io/eduardoneville/openoid:sha-*' \
  | sort -r | cut -d'|' -f2- | tail -n +6 | grep -vxF "$current" \
  | xargs -r -n1 docker rmi

for img in openoid:ci openoid:pr17; do docker rmi "$img" 2>/dev/null || true; done
docker image prune -f
```

On 2026-12-16 the host held 33 `sha-*` tags plus `:pr-24` and the non-GHCR
`openoid:ci` / `openoid:pr17`. The first successful deploy after this workflow change
prunes the old `sha-*` tags automatically; the legacy ad-hoc tags are removed by hand.
Do not run `docker image prune -a` and do not remove the running or previous rollback
tag.

## Boot

`deploy/entrypoint.sh` copies the image's `catalog.json`, `catalog.local.json`,
`providers.curation.json`, `catalog.native.json` and `catalog.keywords.json` from
`/app/seed` into `/app/data` on every boot, runs `node src/ingest.mjs` (4,501
catalog rows, retired rows tombstoned), then starts `node src/server.mjs`; the
gateway registry sync then adds hosted rows on the live network. The ingest is
idempotent and never touches the native endpoints, so a new image's retirements,
prices and curated hosts reach an existing volume instead of only a fresh one.
`src/internal.mjs` reads the copied `catalog.keywords.json` for the curated
`keywords`/`aliases` on `/internal/catalog`, falling back to a deterministic
heuristic if the file is missing. If the ingest fails the site still starts on
the catalog the volume already holds; a failed ingest on an empty database exits
non-zero. The server seeds the native endpoints itself. The database and its WAL
files live on the `openoid-data` volume, not in the image.

## Backups and restore

`npm run backup` takes a dated snapshot into `~/openoid-backups/<YYYY-MM-DD>/`
(directory mode `0700`). It never overwrites an existing snapshot for that date:
a second run on the same day exits non-zero and leaves the existing directory
untouched. By default it backs up the live container: `docker exec` runs
`VACUUM INTO` inside `openoid` to a temp file, `docker cp` copies it out, and
the temp file is removed. A consistent SQLite copy is never made with a raw
`cp` of a WAL-active database.

Snapshot contents (env files `0600`; values are never printed):

| file | source |
| --- | --- |
| `openoid.db` | `/app/data/openoid.db` in the `openoid-data` volume via `VACUUM INTO` (no `-wal`/`-shm` sidecars) |
| `openoid-shared.env` | `~/.config/openoid-shared/env` |
| `openoid-secret.env` | `~/.config/openoid-secret/env`, when present (after the secret split) |

If `~/.config/openoid-secret/env` is missing the backup still succeeds and warns.
Before the secret split `OPENOID_SECRET` is still in the shared env, so it is
captured in `openoid-shared.env`; after the split, keep both env files in the
snapshot as one unit. A snapshot for local development uses
`OPENOID_BACKUP_MODE=local` against `OPENOID_DB` (default `data/openoid.db`).

Overrides:

| variable | default | purpose |
| --- | --- | --- |
| `OPENOID_BACKUP_MODE` | `container` | `container` (live Docker) or `local` (`OPENOID_DB` file) |
| `OPENOID_BACKUP_DIR` | `~/openoid-backups` | parent directory for the dated snapshot dirs |
| `OPENOID_BACKUP_KEEP` | `14` | dated snapshots kept after a successful snapshot; oldest pruned, never the new one |
| `OPENOID_DB` | `data/openoid.db` | local-mode SQLite file |
| `OPENOID_BACKUP_CONTAINER` | `openoid` | container queried in container mode |
| `OPENOID_BACKUP_CONTAINER_DB` | `/app/data/openoid.db` | DB path inside the container |
| `OPENOID_BACKUP_SHARED_ENV` | `~/.config/openoid-shared/env` | shared env file to copy |
| `OPENOID_BACKUP_SECRET_ENV` | `~/.config/openoid-secret/env` | Node-only secret env file to copy |
| `OPENOID_BACKUP_DOCKER` | `docker` | docker binary (test seam) |

Pruning only considers directories named `YYYY-MM-DD` under the backup root and
runs after the new snapshot succeeds; other entries are left alone. A daily cron
entry is an owner action (not installed by this repo or the deploy workflow), for
example:

```cron
17 3 * * * cd /home/eduardoneville/projects/openoid && npm run backup >> /home/eduardoneville/.local/state/openoid-backup.log 2>&1
```

### Restore runbook

The backup and a file-level restore are covered offline by
`node test/backup.test.mjs`; running the restore against the live volume is an
owner action. Restore the DB and env files from the **same** dated snapshot.
The SQLite file and `OPENOID_SECRET` must match: losing or rotating
`OPENOID_SECRET` makes all existing sealed BYOK provider keys undecryptable
(they can only be re-entered). `OPENOID_INTERNAL_TOKEN` must also still match
the gateway or `/internal/*` answers `403`.

1. Stop `openoid` (single SQLite writer):

   ```bash
   docker stop openoid
   ```

2. Replace `/app/data/openoid.db` in the `openoid-data` volume and remove stale
   `-wal`/`-shm` files so old WAL frames cannot replay into the restored DB:

   ```bash
   SNAP="$HOME/openoid-backups/2026-12-16"   # the snapshot to restore
   docker run --rm \
     -v openoid-data:/data \
     -v "$SNAP:/backup:ro" \
     node:24-bookworm-slim \
     sh -c 'cp /backup/openoid.db /data/openoid.db && chown 1000:1000 /data/openoid.db && chmod 0600 /data/openoid.db && rm -f /data/openoid.db-wal /data/openoid.db-shm'
   ```

   `1000:1000` is the image's `node` user. The `VACUUM INTO` snapshot has no
   sidecars; any stale live sidecars must be deleted.

3. Restore the env files from the same snapshot (`0640` `eduardoneville:docker`
   for compose `env_file`):

   ```bash
   install -m 0640 -g docker "$SNAP/openoid-shared.env" "$HOME/.config/openoid-shared/env"
   if [ -f "$SNAP/openoid-secret.env" ]; then
     install -d -m 0750 "$HOME/.config/openoid-secret"
     install -m 0640 -g docker "$SNAP/openoid-secret.env" "$HOME/.config/openoid-secret/env"
   fi
   ```

   A snapshot taken before the secret split has `OPENOID_SECRET` inside
   `openoid-shared.env`; restore that file and keep the existing secret env.

4. Recreate the container (env-file changes require a recreate) with the image
   it was running:

   ```bash
   TAG=$(docker inspect -f '{{.Config.Image}}' openoid | sed 's|^.*:||')
   OPENOID_TAG="$TAG" docker compose -f deploy/docker-compose.yml up -d --force-recreate --wait --wait-timeout 180
   ```

5. Verify the container and the public endpoints:

   ```bash
   docker inspect -f '{{.State.Health.Status}}' openoid   # want: healthy
   curl -fsS https://openoid.dev/health
   curl -fsS https://openoid.dev/public/v1/stats
   ```

## Manual fallback

Use this if the runner cannot be started. Run as a user with Docker access,
from a checkout of `main` after merge:

```bash
cd ~/projects/openoid
git pull

# Image built by Actions (needs a GHCR token with read:packages):
docker login ghcr.io
OPENOID_TAG=sha-<commit> docker compose -f deploy/docker-compose.yml up -d --wait --wait-timeout 180

# Or build the image locally instead:
# docker build -t ghcr.io/eduardoneville/openoid:manual .
# OPENOID_TAG=manual docker compose -f deploy/docker-compose.yml up -d --wait --wait-timeout 180
```

Then add this two-line block to
`/home/eduardoneville/deepblue-flux/cloudflared/config.yml`, immediately
before the final `- service: http_status:404` entry:

```yaml
  - hostname: openoid.dev
    service: http://traefik:80
```

```bash
docker restart cloudflare
docker exec cloudflare cloudflared tunnel route dns \
  01627bec-9f81-4672-9452-5e748bbdd4c2 openoid.dev
# "record already exists" is fine on a rerun.
curl -fsS https://openoid.dev/ | grep -q Openoid && echo live
```

Traefik discovers the container from its labels, so no Traefik restart is
needed.

## Rollback

```bash
# Stop and remove the container. The openoid-data volume is kept.
OPENOID_TAG=sha-<commit> docker compose -f deploy/docker-compose.yml down
```

1. Remove the `# Openoid` block from
   `/home/eduardoneville/deepblue-flux/cloudflared/config.yml` (or restore
   `config.yml.bak` if it is the pre-deploy copy) and run `docker restart cloudflare`.
2. Delete the `openoid` CNAME in the Cloudflare dashboard (DNS → Records).
   `cloudflared tunnel route dns` creates records but does not delete them.
3. Optional, destructive: `docker volume rm openoid-data` removes accounts,
   sessions, submissions and the run log.

## Existing tailnet service

The user systemd unit from `deploy/openoid.service` can stay. It binds the
tailnet address on port 8890, while the container publishes no host ports, so
the two do not conflict. Stop it with `systemctl --user disable --now openoid`
if you want only the container. The unit and the container keep separate
databases (`~/projects/openoid/data/openoid.db` vs the `openoid-data` volume).

## Security notes

- The container is not privileged, mounts no Docker socket, publishes no
  ports, drops all capabilities, and runs as the unprivileged `node` user.
- No secrets are baked into the image: `.dockerignore` excludes the DB and the
  harvest/evidence data. `GITHUB_TOKEN` comes from Actions.
- A public instance exposes free key minting (`POST /v1/keys`). Add
  `OPENOID_ALLOW_SIGNUP: "0"` to the service environment if you do not want
  anonymous keys; publisher accounts (`POST /v1/accounts`) are part of the site.
