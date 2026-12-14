---
title: MCP server
description: The stdio MCP server, its JSON config block for Claude Code and Cursor, and the four tools it exposes.
order: 3
---

The repository ships a stdio MCP server at `src/mcp.mjs`. It is a thin client of the hosted API:
each tool is one HTTP call to `https://openoid.eduardoneville.com`, so a key minted at the origin
is all the setup it needs, and no tool does anything the REST surface cannot.

## Install and configure

```bash
git clone https://github.com/EduardoNeville/openoid
```

Mint a key if you do not have one, and copy the `api_key` it returns:

```bash
curl -s -X POST https://openoid.eduardoneville.com/v1/keys \
  -H 'content-type: application/json' -d '{}'
```

Then point the harness at the file. For Claude Code this goes in `.mcp.json` at the project root;
for Cursor, in `~/.cursor/mcp.json`.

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

`args` is the path to the clone from the step above, and the harness starts it with its own
working directory, so give it the absolute path.

## Environment

| variable | rule |
|---|---|
| `OPENOID_API_KEY` | required: the key the server sends as a bearer token. Without it the process exits and tells you where to mint one |
| `OPENOID_ORIGIN` | optional: the API origin, defaulting to `https://openoid.eduardoneville.com` |

Set `OPENOID_ORIGIN` only to talk to another instance, such as one you run yourself.

## Tools

| tool | arguments | answers |
|---|---|---|
| `discover` | `query` (required), `limit` (1 to 50, default 10) | ranked catalog entries with provider, tags and the provider's price |
| `inspect` | `endpoint` (required) | one endpoint with its authoritative input JSON Schema |
| `run` | `endpoint` (required), `input`, `idempotency_key` | the run id, the output and `elapsed_ms` |
| `runs` | `limit` (1 to 100, default 10) | the recent runs recorded for this key, newest first |

Call `inspect` before `run`: the schema it returns is what the input is checked against. Pass
`idempotency_key` on a retry so the call returns the recorded run instead of executing twice.

These map onto the REST routes one to one: `POST /v1/discover`, `POST /v1/inspect`,
`POST /v1/run` and `GET /v1/runs`. A failed call comes back as a tool error carrying the API's
`code`, `message` and `details`, with a hint for the common ones: a rejected key, a tool failure
(`422`, nothing charged) and rate limiting (`429`).

The transport is stdio only. There is no remote MCP endpoint to add by URL: clone the repository
and run the file.
