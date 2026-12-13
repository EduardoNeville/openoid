# Getting Openoid found

A copy-paste checklist for distribution. The canonical positioning is one sentence:
**Openoid is the open-source marketplace for MCP servers: publish yours, we host it,
one key, free to use.** Keep every listing on that line: no headline about running it yourself, no
price tables, no gateway jargon.

Everything below uses the same block. If a form asks for fewer fields, drop fields;
do not rewrite them.

## The block

    Title:       Openoid
    Tagline:     The open-source marketplace for MCP servers
    Description: Openoid is the open-source marketplace for MCP servers. Publish your
                 MCP server and we host it. Every tool in the catalog is one key away,
                 free to use, MCP-native, works with Claude Code, Cursor, and any MCP
                 harness. BYOK where a tool needs the provider's own account; you pay
                 that provider directly. MIT licensed.
    Website:     https://openoid.eduardoneville.com/
    GitHub:      https://github.com/EduardoNeville/openoid
    Docs:        https://openoid.eduardoneville.com/docs
    For agents:  https://openoid.eduardoneville.com/llms.txt
    OpenAPI:     https://openoid.eduardoneville.com/openapi.json
    Sign-in:     Not required to browse the catalog or to call the MCP server; an
                 account is needed only to publish a tool.
    License:     MIT

One-line pitch for LLM-facing listings (directories that feed agent prompts):

    Openoid: the open-source marketplace for MCP servers. Publish yours, we host it; one key, free to use, no account.

## 1. GitHub repository

Status: **to do** (repo exists, description/topics still carry the old positioning).

- Description (Settings → Description, max 350 chars), paste:

      The open-source marketplace for MCP servers. Publish your server, we host it. One key for every tool in the catalog, free to use, MCP-native, works with Claude Code and Cursor. MIT.

- Website field: `https://openoid.eduardoneville.com/`
- Topics (paste one at a time; GitHub caps at 20):

      mcp
      model-context-protocol
      mcp-server
      mcp-servers
      mcp-client
      ai-agents
      llm-tools
      agent-tools
      tool-marketplace
      api-catalog
      openapi
      claude-code
      cursor
      developer-tools
      open-source
      mit-license
      nodejs
      json-schema

- Also tick: Issues on (publishers open an issue to submit a server), Discussions off.

## 2. Official MCP registry

Status: **to do**. The registry is the upstream list other directories read from, so do
this one first.

- Add a `server.json` for the stdio server (`node src/mcp.mjs`, run from the repo).
  Follow the current schema in the registry repository:
  <https://github.com/modelcontextprotocol/registry>, its README has the exact
  `server.json` fields and the publish command. Do not copy a stale example from a blog.
- Name/namespace: `com.openoid/openoid` (the registry requires a domain you control;
  `openoid.eduardoneville.com` qualifies).
- Description: the block above, trimmed to the field limit.
- Homepage: `https://openoid.eduardoneville.com/`
- Repository: `https://github.com/EduardoNeville/openoid`

## 3. Smithery

Status: **to do**.

- Go to <https://smithery.ai>, sign in with GitHub, "Add server".
- Server name: `Openoid`
- Description: the block above.
- Repository: `https://github.com/EduardoNeville/openoid`
- If it asks for a run command / config, the stdio server is:

      node src/mcp.mjs

  with `OPENOID_API_KEY` set to a free anonymous key from <https://openoid.eduardoneville.com/docs>.
- Category: Developer Tools / Search & Data.
- Tags: `mcp`, `marketplace`, `open-source`, `agents`, `openapi`.

## 4. mcp.so

Status: **to do**.

- Submit at <https://mcp.so/submit> (or the "Submit" button on the site).
- Name: `Openoid`
- URL: the GitHub repository.
- Short description: the one-line pitch above.
- Long description: the block above.
- Category: Developer Tools.

## 5. Glama

Status: **to do**.

- Submit at <https://glama.ai/mcp/servers> → "Add MCP server".
- Repository URL: `https://github.com/EduardoNeville/openoid`
- Glama indexes from the repo, so the README carries the positioning; it does now.
- Claim the listing once it appears and set the homepage to
  `https://openoid.eduardoneville.com/`.

## 6. awesome-mcp-servers

Status: **to do**.

- Fork <https://github.com/punkpeye/awesome-mcp-servers>, add one line to the most
  fitting section (Developer Tools or Aggregators), and open a PR:

      - [Openoid](https://github.com/EduardoNeville/openoid), the open-source marketplace for MCP servers. Publish your server, we host it; one key, free to use.

- Keep the line to that single sentence. Read the repo's contribution rules before the
  PR; it rejects marketing copy and dead links.

## 7. Search engines and AI crawlers

Status: **done** (in this change).

- `https://openoid.eduardoneville.com/robots.txt` allows everything and names GPTBot,
  OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-Web, anthropic-ai, PerplexityBot,
  Google-Extended, Applebot-Extended, CCBot, cohere-ai, meta-externalagent.
- `https://openoid.eduardoneville.com/sitemap.xml` lists `/`, `/docs`, `/publish`,
  `/about`, `/agents`, `/account`.
- The shell carries title/description/OG/Twitter/JSON-LD statically, so a crawler that
  never runs JS still sees the positioning.
- Verify after deploy:

      curl -s https://openoid.eduardoneville.com/robots.txt
      curl -s https://openoid.eduardoneville.com/sitemap.xml
      curl -s https://openoid.eduardoneville.com/ | grep -o 'open-source marketplace for MCP servers'

## Do not

- Do not list a price, a free tier, a credit, or a per-call rate. Openoid is free;
  where a tool needs the provider's own account, the user brings their own key.
- Never present Openoid as something the reader has to run themselves. We host it;
  that is the pitch.
- Do not submit to a directory whose rules require a paid listing, skip it instead.
