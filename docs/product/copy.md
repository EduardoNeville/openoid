# Hero

## The open-source marketplace for MCP servers

Publishers submit a server. We review it and host the listing. Every tool in the
catalog is one free key away, no account needed, bring your own key only where a
provider needs its own.

4,388 endpoints · 151 providers · 114 free to run · MIT licensed ·
[GitHub](https://github.com/EduardoNeville/openoid)

Primary CTA: **Browse the catalog** · Secondary: **Publish your tool**

---

# How it works

### 1. Discover

Search the hosted catalog by need: web, search, social, finance, jobs, gen-AI.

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

Execute the endpoint and get typed JSON back. A run costs nothing, a failure
costs nothing, and `Idempotency-Key` prevents a duplicate run.

```bash
curl -X POST https://openoid.eduardoneville.com/v1/run \
  -H "Authorization: Bearer $KEY" \
  -H "Idempotency-Key: idem-1" \
  -H "Content-Type: application/json" \
  -d '{"endpoint": "jina--reader", "input": {"url": "https://example.com"}}'
```

A key is free and anonymous: `POST /v1/keys` with `{}` returns one. There is no
signup form, no password and no email needed.

---

# Free to use

Openoid is free. No subscription, no seat, no card, no markup from us.

- **Free to browse.** The public catalog answers without a key:
  `GET /public/v1/endpoints`.
- **114 endpoints free to run.** Page metadata, readable text, tech fingerprint,
  headers, redirects, robots/sitemap/feeds, DNS, SEC facts, jobs, domain rank and
  DeFi analytics, no provider account needed, callable anonymously under a per-IP
  limit.
- **Bring your own key where the provider asks.** Some tools need the provider's
  own account. You add that key, you pay that provider directly, and you pay us
  nothing. Each row says `credential_required` before you commit.

The provider's price is the provider's; the marketplace adds nothing to it.

---

# For agents

Attach the MCP server in this repository, four tools over stdio:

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

`discover` · `inspect` · `run` · `runs`. Or call REST directly:
`POST /v1/discover`, `POST /v1/inspect`, `POST /v1/run`, no SDK. Machine-readable
surface: `/llms.txt`, `/llms-full.txt`, `/SKILL.md`, `/openapi.json`.

---

# Publish your tool

The catalog grows because publishers add to it. Open `/publish`, register with an
email and a password, and fill one form: name, repo, transport, the tool list,
whether a caller needs the provider's own key, and the license. We review it and
add it to the catalog: same origin, same key, same run log. You keep the server.

An issue form is the fallback for people who would rather not register:
[publish a tool](https://github.com/EduardoNeville/openoid/issues/new?template=publish-tool.yml).
An HTTP endpoint that is not an MCP server can also arrive as a pull request
against `data/catalog.local.json`. See [`docs/publish.md`](../publish.md).

Review is manual, so publishing is not instant. There is no email delivery yet:
the account page is the record, not your inbox.

---

# Who it is for

**Agent builders**, one MCP server that unlocks the whole catalog instead of a
hundred vendor integrations.

**Analysts and data engineers**, pull web, search, social, SEC and crypto data
from one origin, and keep a run log of every call.

**Publishers**, submit an MCP server and have it listed and callable without
building a gateway first.

---

# FAQ

**What is Openoid?**
An open-source marketplace for MCP servers. Publishers submit servers, we review
and host them, and anyone can call the hosted tools over MCP or REST from one
origin.

**Is it free?**
Yes. No subscription, no seat, no card, no markup. Where a provider requires its
own account, you bring your own key and pay that provider directly.

**Do I need an account?**
No, not to browse the catalog or to call the MCP server. A key is free and
anonymous. You need an account, an email and a password, only to publish a tool.

**How do agents call it?**
Attach the MCP server in this repository (`discover`, `inspect`, `run`, `runs`) or
call `POST /v1/discover`, `/v1/inspect`, `/v1/run` directly. Both use the same free
key.

---

# Security lines

Passwords are scrypt hashes; session tokens are stored only as SHA-256 digests.
API keys are stored as SHA-256 and compared in constant time. Provider keys are
sealed at rest, never logged and never returned. URL fetching refuses loopback,
private and cloud-metadata addresses.

---

# Footer line

Openoid: the open-source marketplace for MCP servers. Free to use. MIT licensed.
GitHub → https://github.com/EduardoNeville/openoid
