---
title: Documentation
description: "Quickstart, REST API, MCP server, publishing and self-hosting for Openoid: 4,388 endpoints from 151 providers in 74 subjects."
---

Openoid is an open-source marketplace for MCP servers: 4,388 endpoints, 151 providers, 74 subjects in
10 groups. The site is the catalog and control plane; tool execution and MCP live at the gateway
(`https://gateway.openoid.dev`). Browsing needs no key, a key is free and anonymous, and
the $0 endpoints run without one.

## Start with one call

[Mint a free key and run a tool](/docs/quickstart) in three calls: discover, inspect, run.

## Install in your client

- **Claude** — [Add Openoid as a custom connector](https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Openoid&connectorUrl=https%3A%2F%2Fgateway.openoid.dev%2Fmcp), or in Claude Code: `claude mcp add --transport http openoid https://gateway.openoid.dev/mcp`
- **Cursor** — [Install in Cursor](cursor://anysphere.cursor-deeplink/mcp/install?name=openoid&config=eyJ1cmwiOiJodHRwczovL2dhdGV3YXkub3Blbm9pZC5kZXYvbWNwIn0%3D); manual fallback is `{"mcpServers":{"openoid":{"url":"https://gateway.openoid.dev/mcp"}}}` in `~/.cursor/mcp.json`
- **VS Code** — `code --add-mcp '{"name":"openoid","type":"http","url":"https://gateway.openoid.dev/mcp"}'`, or add the portable `mcpServers` entry below to `~/.copilot/mcp-config.json` or `.mcp.json`
- **Any MCP client** — add this to its config:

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

Full details and key auth on [MCP server](/docs/mcp).

## The five pages

| page | what it answers |
|---|---|
| [Quickstart](/docs/quickstart) | mint a key, discover, inspect and run; status codes |
| [API](/docs/api) | the site control-plane routes and the gateway's tool routes |
| [MCP server](/docs/mcp) | the remote MCP endpoint, its connection command and the three tools |
| [Publishing](/docs/publishing) | the six fields, review, and what we host and do not |
| [Self-hosting](/docs/self-hosting) | environment variables, seed and ingest, one SQLite file, limits |

The interactive reference for the site control plane is at [API reference](/docs/api-reference); the
gateway's raw schema is [openapi.json](https://gateway.openoid.dev/openapi.json).

## Machine-readable

- [llms.txt](/docs/llms.txt): this documentation as one index for agents
- [llms.txt](https://gateway.openoid.dev/llms.txt): the whole catalog's agent entry point
- [SKILL.md](https://gateway.openoid.dev/SKILL.md): the setup file an agent reads first
- [Blog](/blog) and [Changelog](/changelog), with RSS at `/blog/rss.xml` and `/changelog/rss.xml`
