# Publishing an MCP server

Openoid is an open-source marketplace for MCP servers: publishers add a server,
we review it and host it, and anyone can then reach its tools through one origin,
one key, one audit trail. Hosting is free for publishers and free for callers.

## What an entry needs

An MCP server entry is one object in [`data/mcp-servers.json`](../data/mcp-servers.json):

| field | what it is |
|---|---|
| `id` | stable slug, lowercase, matches `/^[a-z0-9-]+$/` — e.g. `mobyrick` |
| `name` | the display name |
| `description` | one or two sentences: what data it gives, and to whom |
| `transport` | `stdio` or `http` |
| `connect.command` + `connect.args` | how to start a stdio server (and an optional `note`, e.g. the remote endpoint) |
| `connect.url` | for `transport: "http"`, the public HTTPS MCP endpoint |
| `tools[]` | one `{ "name", "purpose" }` per tool — the purpose is one line, not marketing |
| `auth` | `none`, or the provider whose account/key is required (`byok`) |
| `docs_url` | the server's own documentation |
| `source_repo` | the public repository (`null` if it is closed) |

Pricing needs no field: the tools are served through Openoid at no markup. If a
tool needs the provider's own account, say so in `auth` and in the description —
the caller then brings their own key and pays that provider directly.

Requirements: the tools must work when called by a stranger; a stdio server must
start from a clean checkout of the public repo it names; an HTTP server must be
publicly reachable over TLS. Loopback and host-only servers are excluded on
purpose, and a file that does not validate fails loudly instead of publishing an
empty card.

## How to submit

1. **Pull request** — add the entry to `data/mcp-servers.json`, run
   `node test/mcp-servers.test.mjs`, and open the PR. Small, reviewable diffs get
   merged fastest.
2. **Issue** — if a JSON file is not your thing, open the
   [publish an MCP server](https://github.com/EduardoNeville/openoid/issues/new?template=publish-mcp-server.yml)
   form with the same fields and we will write the entry with you.

Either way, keep the server's own repo and docs as the source of truth: the entry
points at them rather than restating them.

## Review

A maintainer checks three things in order: the server starts (or the remote URL
answers), the tool list matches what the server actually exposes, and the
description is accurate about what the data is and whether a key is needed. Expect
questions, not gatekeeping — the review exists so callers are not sent into a
broken tool.

## Hosting promise

Once merged, the entry is served from the same origin as the rest of the catalog:
listed at `/mcp` and `GET /public/v1/mcp-servers`, discoverable next to the HTTP
catalog. We keep the catalog process, the docs and the generated agent documents
up; you keep your server. If your server changes, open a PR that updates the entry
— the file is the deploy.

## Takedown and changes

Want the entry changed, delisted or marked unmaintained? Open an issue or a PR, or
email the maintainer from the address in the repository. A removal request from
the publisher is applied without argument. If an upstream server disappears, the
entry is retired rather than silently rewritten.
