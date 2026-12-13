# Hero

## The open-source marketplace for MCP servers

Publishers submit a server. We host it. Every tool in the catalog is one key
away — free to use, bring your own key only where a provider needs one.

4,501 endpoints · 152 providers · 305 free to run · MIT licensed ·
[GitHub](https://github.com/EduardoNeville/openoid)

Primary CTA: **Browse the catalog** · Secondary: **Publish your MCP server**

---

# How it works

### 1. Discover

Search the hosted catalog by need — web, search, social, finance, jobs, gen-AI.

```bash
curl -X POST https://openoid.eduardoneville.com/v1/discover \
  -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" \
  -d '{"query": "page metadata"}'
```

### 2. Inspect

Read the authoritative input schema for one endpoint before you call it.

```bash
curl -X POST https://openoid.eduardoneville.com/v1/inspect \
  -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" \
  -d '{"endpoint": "jina--reader"}'
```

### 3. Run

Execute the endpoint and get typed JSON back. Nothing is charged and a failure
costs nothing; `Idempotency-Key` prevents a duplicate run.

```bash
curl -X POST https://openoid.eduardoneville.com/v1/run \
  -H "Authorization: Bearer $KEY" \
  -H "Idempotency-Key: demo-1" \
  -H "Content-Type: application/json" \
  -d '{"endpoint": "jina--reader", "input": {"url": "https://example.com"}}'
```

---

# Free to use

Openoid is free. No subscription, no seat, no card, no markup from us.

- **Free to browse.** The public catalog answers without a key:
  `GET /public/v1/endpoints`.
- **305 endpoints free to run.** Page metadata, readable text, tech fingerprint,
  headers, redirects, robots/sitemap/feeds, DNS, SEC facts, jobs, domain rank —
  no provider account needed, callable anonymously under a per-IP limit.
- **Bring your own key where the provider asks.** Some tools need the provider's
  own account. You add that key, you pay that provider directly, and you pay us
  nothing. Each row says `credential_required` before you commit.

The provider's price is the provider's; the marketplace adds nothing to it.

---

# For agents

Attach the MCP server in this repository — five tools over stdio:

```json
{
  "mcpServers": {
    "openoid": {
      "command": "node",
      "args": ["/path/to/openoid/src/mcp.mjs"],
      "env": { "OPENOID_API_KEY": "ok_..." }
    }
  }
}
```

`discover` · `inspect` · `run` · `wallet` · `runs`. Or call REST directly:
`POST /v1/discover`, `POST /v1/inspect`, `POST /v1/run` — no SDK. Machine-readable
surface: `/llms.txt`, `/llms-full.txt`, `/SKILL.md`, `/openapi.json`.

---

# Publish your MCP server

The catalog grows because publishers add to it. Add a small entry to
`data/mcp-servers.json` — id, name, description, transport, command or remote URL,
tools — and open a pull request. Issue form if you prefer:
[publish an MCP server](https://github.com/EduardoNeville/openoid/issues/new?template=publish-mcp-server.yml).

We review for a working tool list and an accurate description, then host it for
free: same origin, same key, same audit trail. You keep the server; delisting is a
one-line PR.

---

# Who it is for

**Agent builders** — one MCP server that unlocks the whole catalog instead of a
hundred vendor integrations.

**Analysts and data engineers** — pull web, search, social, SEC and crypto data
from one origin, and audit every run.

**Publishers** — ship an MCP server and have it hosted, listed and callable
without building a gateway first.

---

# FAQ

**What is Openoid?**
An open-source marketplace for MCP servers. Publishers submit servers, we host
them, and anyone can call the hosted tools over MCP or REST from one origin.

**Is it free?**
Yes. No subscription, no seat, no card, no markup. Where a provider requires its
own account, you bring your own key and pay that provider directly.

**How do I publish my MCP server?**
Add an entry to `data/mcp-servers.json` and open a PR, or use the issue form. See
[`docs/publish.md`](../publish.md). Review is manual and hosting is free.

**Is it open source?**
MIT licensed: https://github.com/EduardoNeville/openoid.

**How is it different from calling providers directly?**
One origin, one key, unified input schemas, an audit trail, and an MCP server —
instead of one integration per vendor.

**What happens if a run fails?**
It costs nothing. The run is recorded, and `Idempotency-Key` returns the
original result instead of charging twice.

**Where do my keys go?**
API keys are stored as SHA-256 and compared in constant time. Provider keys are
sealed at rest, never logged and never returned.

**Can I run it myself?**
Yes — the repository is the same code. Node 22.5+, no dependencies, SQLite file;
`README.md` has the three commands.

---

# Footer line

Openoid — the open-source marketplace for MCP servers. Free to use. MIT licensed.
GitHub → https://github.com/EduardoNeville/openoid
