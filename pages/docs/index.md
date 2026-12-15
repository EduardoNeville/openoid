---
title: Documentation
description: "Quickstart, REST API, MCP server, publishing and self-hosting for Openoid: 4,501 endpoints from 152 providers in 74 subjects."
---

Openoid is an open-source marketplace for MCP servers: 4,501 endpoints, 152 providers, 74 subjects in
10 groups, reachable from one origin. Browsing needs no key, a key is free and anonymous, and the $0
endpoints run without one.

## Start with one call

[Mint a free key and run a tool](/docs/quickstart) in three calls: discover, inspect, run.

## The five pages

| page | what it answers |
|---|---|
| [Quickstart](/docs/quickstart) | mint a key, discover, inspect and run; status codes |
| [API](/docs/api) | the three POST routes, idempotency, input validation, the read-only catalog |
| [MCP server](/docs/mcp) | the stdio server, its config block and the four tools |
| [Publishing](/docs/publishing) | the six fields, review, and what we host and do not |
| [Self-hosting](/docs/self-hosting) | environment variables, seed and ingest, one SQLite file, limits |

The interactive reference for every route is at [API reference](/docs/api-reference); the raw
schema is [openapi.json](https://openoid.eduardoneville.com/openapi.json).

## Machine-readable

- [llms.txt](/docs/llms.txt): this documentation as one index for agents
- [llms.txt](/llms.txt): the whole catalog's agent entry point
- [SKILL.md](/SKILL.md): the setup file an agent reads first
- [Blog](/blog) and [Changelog](/changelog), with RSS at `/blog/rss.xml` and `/changelog/rss.xml`
