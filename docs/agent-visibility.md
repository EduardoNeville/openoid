# Agent visibility: how models find and call Openoid

Research snapshot, December 2026. Sources are primary vendor docs unless marked.
Every recommendation carries a confidence: **high** (vendor doc or peer-reviewed),
**medium** (one vendor measurement, or directionally sound), **low** (folklore).

The question this document answers: what "SEO" makes ChatGPT, Claude, Claude Code
and Cursor actually call our endpoints, and eventually treat Openoid as a default
tool.

## The split that decides everything

Three different problems get called "AI visibility". Only one is SEO.

| Problem | Mechanism | What moves it | Where we stand |
| --- | --- | --- | --- |
| **Citation** — a model mentions Openoid | the normal web-search ranker | pages that answer the query that was fanned out | shipped, weakest lever |
| **Invocation** — a model calls our tool | an installed connector or MCP server | listings, deeplinks, tool shape | where the work is |
| **Corpus** — a model recommends us unprompted | training data | GitHub presence, popularity | slow, not worth optimising yet |

The distinction matters because **citation does not cause invocation**. OpenAI and
Anthropic docs are explicit: a third-party MCP tool can only be called after the
server is connected as a connector or plugin; otherwise the model can only print a
URL, a curl command, or instructions. Nobody — not OpenAI, Anthropic, Perplexity,
nor any third party — has published a funnel from citation to tool call. Treat
every "AI traffic converts 23×" figure as referral analytics, not invocations.

## What is already shipped and what it is worth

On the site: `robots.txt` (12 AI crawlers), `sitemap.xml`, `/agents`, JSON-LD in
the shell. On the gateway (`https://gateway.openoid.dev`): `/llms.txt`,
`/llms-full.txt`, `/SKILL.md`, `/openapi.json` and the remote MCP endpoint at
`/mcp`, which serves three tools: `discover`, `inspect`, `run`.

Google's own documentation says most of the content-side kit does not work on it:
llms.txt and markdown — "Google Search itself doesn't use them"; chunking — not
required; special schema.org markup — "isn't required"; chasing inauthentic
mentions — "isn't as helpful as it might seem". Keep `/llms.txt` for MCP clients
and coding agents, not for search. Ahrefs' May 2026 audit of 137,210 domains found
28% publish a valid llms.txt, 97% of those got zero requests, and the 3% that got
everything were fetched mostly by SEO audit tools — but among named AI bots GPTBot
was first and Claude-Code second, so the file has a real audience among coding
agents. It is worth keeping; it is not a distribution channel.

## Verified findings

1. **Two vendors now ship deferred tool loading** — Anthropic's Tool Search Tool and
   OpenAI's `tool_search`. Selection degrades past roughly 30–50 tools. It rewards a
   small, intent-claiming meta-tool surface and punishes exposing 4,388 concrete
   tools. OpenAI keeps the function description visible and only defers the schema;
   the searchable unit is the namespace / MCP server. Our three-tool surface is the
   right shape. **High.**
2. **Retrieval, not reasoning, is the failure mode.** Stacklok's head-to-head over
   2,792 tools (Sonnet 4.5): hybrid retrieval 98% / selection 94% versus Anthropic
   search 48% / 34%. Arcade independently measured 56–64% retrieval over 4,027
   tools. Both vendor-run, both directionally true, magnitude inflated. **Medium.**
3. **Tool descriptions are broken almost everywhere.** Peer-reviewed, 856 tools /
   103 servers: 97.1% carry at least one smell; 89.3% have missing usage guidelines,
   56% fail to state purpose clearly. Augmentation gained +5.85pp median task
   success but cost +67.5% execution steps and regressed 16.7% of cases. Anthropic's
   own tool-use examples moved accuracy 72% → 90%. **High.**
4. **The official MCP Registry is the only surface with real downstream pull.**
   Free, unreviewed, 100-character description cap, namespace proven by DNS or
   `package.json` `mcpName`, remote servers listed via `remotes[]` with
   `streamable-http`. Aggregators scrape `GET /v0.1/servers` hourly; PulseMCP
   auto-ingests it. Registry docs also describe *subregistries* that implement the
   registry OpenAPI and inject metadata through `_meta` — structurally Openoid's
   shape, and nobody in the space appears to be doing it. **High** for mechanics,
   **low** for whether the registry accepts a subregistry as a published entry —
   verify before building. **High.**
5. **The Claude Connectors Directory and the ChatGPT app directory are separate,
   human-gated submissions and do not ingest the registry.** "Publish once, appear
   everywhere" is folklore. Claude: remote HTTPS only (local/MCPB deprecated), every
   tool needs `title` plus `readOnlyHint`/`destructiveHint`, auto policy scan, listed
   as Community, Verified is automatic escalation with functional testing. ChatGPT:
   a plugin wrapping a remote MCP; org identity verification enforced at review; one
   published and one in-review version at a time; tool scan; test cases that must
   pass. **High.**
6. **Anthropic's review criteria are written, not discretionary.** Verbatim: "Don't
   ship a catch-all `api_request` tool with a `method` parameter", and "your server
   must call your own first-party APIs, or APIs you legitimately proxy… the domain
   should match." Openoid's `run(endpoint, input)` is that catch-all. Only the
   rejection outcome is inference; the rule is text. **High.**
7. **The winning distribution move is vendor-owned deeplinks.** Context7, Stripe,
   Playwright and Grafana all put "Add to Claude / ChatGPT / Cursor / VS Code" badges
   in their own READMEs and per-client docs. Verified in 4/4 teardowns. Directories
   are where those links land, not a traffic source. **High.**
8. **The persuasive-description playbook is a rejection criterion at both vendors.**
   "Always call me first", keyword stuffing, cross-promoting other tools: Anthropic
   Directory Policy §2 D–G, OpenAI plugin guidelines §3.4, pre-review auto-scans, and
   routine post-listing delisting. **High.**
9. **Whoever ships the tunnel wins.** Every engine picks citations out of a normal
   web-search ranker (Google states it uses core ranking systems plus query fan-out;
   Ahrefs' 1.4M-prompt study found cited titles match fan-out queries better, 0.656
   vs 0.484 cosine). Per-endpoint pages titled as the question models fan out to are
   the only content tactic with measurement behind it. **Medium-high.**
10. **In-page tools are a real third channel.** WebMCP: Chrome 149 and Edge 150
    origin trials, Opera shipped, ChatGPT Desktop supports it, Brave expected
    2027-01-05. Registration is `document.modelContext.registerTool()`, not a file.
    A browser agent gets our tools with no directory in the path. **Medium.**
11. **MCP clients send no User-Agent.** The spec mandates
    `MCP-Protocol-Version`; the only identity is
    `initialize.params.clientInfo.{name,version}`. Without recording that at session
    open we cannot tell Claude Desktop from a cron job. Crawler UAs
    (GPTBot/OAI-SearchBot/ChatGPT-User, ClaudeBot/Claude-SearchBot/Claude-User,
    PerplexityBot/Perplexity-User) are documented and should be matched by UA *and*
    the published IP JSON. **High.**

## The blockers in our own code

Before any listing push:

- `run` is a catch-all proxy. Anthropic's written criteria reject it. Split into
  read and write tools (or per-action tools) before submitting.
- `tools/list` returns no `title`, no `readOnlyHint`, no `destructiveHint`. Claude's
  directory requires all three per tool.
- `discover` is described mechanism-first ("Search the Openoid catalog for endpoints
  by need"), not intent-first, and never says when *not* to use it. 89.3% of tools
  make the same mistake.
- The server `instructions` string enumerates providers in full and says "Always
  call discover first". That is procedural, which is fine, but it is the only place
  the catalog is described; the tool-level descriptions should carry the intent
  claim themselves.

## Ranked plan

1. **Fix the tool surface** — split `run` into read/write, add `title` and hints to
   every tool, rewrite descriptions intent-first with an explicit "not for X".
   Written review criteria; blocks every directory.
2. **Publish `server.json`** to the official registry under a DNS-proven namespace
   (`openoid.dev`) with `remotes[]` streamable-http; then measure which aggregators
   pick it up.
3. **Publish install deeplinks** in the README and docs — Claude, Cursor, VS Code,
   ChatGPT. The one move verified in 4/4 teardowns.
4. **Submit to the Claude Connectors Directory** as Community after step 1.
5. **ChatGPT app last** — org verification, plugin wrapper, one version at a time.
   Not worth starting before the above.
6. **Instrumentation before promotion** — crawler UA + IP classifier, MCP
   `clientInfo` capture, and a "discovered but never ran" funnel. Then publish the
   citation → invocation study; nobody has one. That study is also the content asset
   the listicle authors cite back at us.
7. **Promote the top ~40 endpoints as concrete tools** (or a thin variant), with
   `discover` as fallback. Occupies the name-level slot a proxy otherwise loses.
8. **Fan-out question pages** for the per-endpoint templates (`/e/{id}`): one title
   and one H1 away from the only measured content tactic.

## Unconventional bets

- **Become a subregistry, not a server.** Registry docs describe downstream
  aggregators that implement the registry OpenAPI and inject metadata via `_meta`.
  Structurally exactly Openoid; apparently unoccupied. Verify a subregistry can be
  published as an entry first.
- **Publish the funnel nobody has.** Crawler hits → inference-time fetches →
  `/v1/run` spikes. Zero public measurements exist; the first paper is the
  authoritative one, and it doubles as distribution.
- **WebMCP** — in-page tool registration in Chrome/Edge/Opera/ChatGPT Desktop. No
  directory in the path. A cheap hedge.

## Do not

- Paid placement: Glama $49–200/mo, mcp.so $69, mcpservers.org $39. No published
  conversion evidence, and a paid ranking contradicts a free, no-markup pitch.
- awesome-mcp-servers PR — no traffic data, remote-only servers do not fit its
  packaging model.
- Root `/SKILL.md` — no shipping client crawls a website root for it; a published
  Claude plugin has a consumer, the file does not.
- `AGENTS.md` — an in-repo config; no consumer for a hosted site.
- `ai-plugin.json` — ChatGPT Plugins retired April 2024.
- schema.org-for-citations — Google says not required.
- Backlink and mention campaigns — the "20,000 observations" study has no method and
  no dataset; independent work finds ~0.10 correlation versus 0.65 for first-page
  Google rank.
- Smithery CLI setup — Arcade acquisition; proxy, API, CLI, account shut down
  October 31 2026. Any guide telling you to publish `smithery.yaml` is dead.
- Any "always use me" text in descriptions — written rejection criteria at both
  vendors, with routine delisting.

## Open questions

- Does the official registry accept a *subregistry* as a published entry? Docs
  describe subregistries as consumers, not publishers. The boldest bet rests on it.
- Is Cursor's discovery path still what the docs say? `cursor.com/docs/mcp`
  currently serves content branded "Grok Build"; treat any Cursor plan as possibly
  stale.
- Does a `.well-known/ai-catalog.json` (SEP-2127) or `/.well-known/api-catalog`
  (RFC 9727) have a shipping consumer? None found; the two specs use different
  paths, so one file satisfies neither.
- Citation → invocation has never been measured. That is the gap, not a defect in
  our data.

## Sources

- Anthropic tool search — https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
- Anthropic advanced tool use — https://www.anthropic.com/research/advanced-tool-use
- Anthropic directory policy — https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy
- Anthropic review criteria — https://claude.com/docs/connectors/building/review-criteria
- Anthropic connector submission — https://claude.com/docs/connectors/building/submission
- OpenAI tool search — https://developers.openai.com/api/docs/guides/tools-tool-search
- OpenAI plugin guidelines — https://developers.openai.com/plugins/plugin-guidelines
- OpenAI app review — https://developers.openai.com/plugins/deploy/app-review
- OpenAI crawlers — https://developers.openai.com/api/docs/bots
- Perplexity crawlers — https://docs.perplexity.ai/docs/resources/perplexity-crawlers
- Google AI features — https://developers.google.com/search/docs/appearance/ai-features
- Google generative AI attribution — https://developers.google.com/search/docs/fundamentals/gen-ai-attribution-factuality
- MCP registry quickstart — https://modelcontextprotocol.io/registry/quickstart
- MCP registry aggregators — https://modelcontextprotocol.io/registry/registry-aggregators
- MCP registry moderation — https://modelcontextprotocol.io/registry/moderation-policy
- MCP lifecycle — https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle
- MCP SEP-2127 server cards — https://modelcontextprotocol.io/seps/2127-mcp-server-cards
- RFC 9727 API catalog — https://www.rfc-editor.org/info/rfc9727/
- Tool-description study — https://arxiv.org/abs/2602.14878
- Stacklok head-to-head — https://stacklok.com/blog/stackloks-mcp-optimizer-vs-anthropics-tool-search-tool-a-head-to-head-comparison/
- Arcade tool-search test — https://blog.arcade.dev/anthropic-tool-search-4000-tools-test
- Ahrefs llms.txt study — https://ahrefs.com/blog/llmstxt-study/
- Ahrefs ChatGPT citation study — https://ahrefs.com/blog/why-chatgpt-cites-pages/
- Cloudflare Code Mode — https://blog.cloudflare.com/code-mode-mcp/
- Claude Skills — https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
- WebMCP implementation status — https://github.com/webmachinelearning/webmcp/blob/main/implementation-status.md
- Glama advertising — https://glama.ai/advertise
- mcp.so submit — https://mcp.so/submit
- Smithery shutdown — https://www.smithery.ai/future
- ACL 2026 library-bias paper — https://aclanthology.org/2026.findings-acl.15/
- GEO (KDD 2024) — https://arxiv.org/abs/2311.09735

Dated 2026-12. Re-read the vendor criteria at submission time; both directories
change them without notice.
