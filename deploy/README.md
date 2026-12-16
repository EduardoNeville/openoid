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

## Boot

`deploy/entrypoint.sh` copies the image's `catalog.json`, `catalog.local.json`,
`providers.curation.json` and `catalog.native.json` from `/app/seed` into
`/app/data` on every boot, runs `node src/ingest.mjs` (4,501 catalog rows, retired
rows tombstoned), then starts `node src/server.mjs`; the gateway registry sync then
adds hosted rows on the live network. The ingest is idempotent and never touches the
native endpoints, so a new image's retirements, prices and curated hosts reach an
existing volume instead of only a fresh one. If the ingest fails the site still
starts on the catalog the volume already holds; a failed ingest on an empty
database exits non-zero. The server seeds the native endpoints itself. The
database and its WAL files live on the `openoid-data` volume, not in the image.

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
