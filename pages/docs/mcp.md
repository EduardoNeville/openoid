---
title: MCP server
description: "The remote MCP endpoint at the gateway, its connection command, and the three tools it exposes."
---

MCP lives at the gateway: `https://gateway.openoid.eduardoneville.com/mcp` (Streamable HTTP).
It exposes three tools — `discover`, `inspect` and `run` — from the same catalog the site
browses, so a key minted at `https://openoid.eduardoneville.com` works here unchanged.

## Connect

Add the remote server to your MCP harness. For Claude Code:

```bash
claude mcp add --transport http openoid https://gateway.openoid.eduardoneville.com/mcp
```

Pass a key if you call anything that needs one (free endpoints also run keyless); mint a
free anonymous key at the site:

```bash
curl -s -X POST https://openoid.eduardoneville.com/v1/keys \
  -H 'content-type: application/json' -d '{}'
```

Send it as `Authorization: Bearer <key>` in the MCP client config (or `x-api-key`).

## Tools

| tool | arguments | answers |
|---|---|---|
| `discover` | `query` (required), `limit` | ranked catalog entries with provider, tags and the provider's price |
| `inspect` | `endpoint` (required) | one endpoint with its authoritative input JSON Schema |
| `run` | `endpoint` (required), `input`, `idempotency_key` | the run id, the output and `elapsed_ms` |

Call `inspect` before `run`: the schema it returns is what the input is checked against. Pass
`idempotency_key` on a retry so the call returns the recorded run instead of executing twice.

These map onto the gateway's REST routes one to one: `POST /v1/discover`, `POST /v1/inspect`
and `POST /v1/run`. A failed call comes back as a tool error carrying the API's `code`,
`message` and `details`. Every run is reported back to the site's control plane for the audit
trail, which is why `GET /v1/runs` on the site shows it.

The gateway is stateless and keeps no per-caller run history; the site owns the run log.
