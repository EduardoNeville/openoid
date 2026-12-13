// Generated agent docs (/llms.txt, /llms-full.txt, /SKILL.md, /openapi.json).
// Kept apart from the server so the strings can be checked without opening a
// socket.
import * as core from './core.mjs';
import { ENDPOINTS } from './catalog.mjs';

// One canonical origin. Never derive it from the Host header: behind the tunnel
// that prints the proxy's own address into the docs.
const RAW_ORIGIN = (process.env.OPENOID_PUBLIC_ORIGIN || 'https://openoid.eduardoneville.com').replace(/\/+$/, '');
// A typo in the env must not take the request path down: it feeds new URL().
export const PUBLIC_ORIGIN = (() => {
  try { return new URL(RAW_ORIGIN).origin; } catch { return 'https://openoid.eduardoneville.com'; }
})();

export function openapi() {
  const obj = {
    openapi: '3.1.0',
    info: {
      title: 'Openoid API',
      version: '0.1.0',
      description: 'Open-source marketplace for MCP servers: discover, inspect and run hosted tools over REST or MCP. Free to use; bring your own key only where the provider requires an account. MIT licensed.',
      license: { name: 'MIT' },
    },
    servers: [{ url: PUBLIC_ORIGIN }],
    components: {
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } },
      schemas: {
        Error: { type: 'object', properties: { error: { type: 'object', properties: { code: { type: 'string' }, message: { type: 'string' } } } } },
        Endpoint: {
          type: 'object',
          properties: {
            id: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' },
            price_micros: { type: 'integer' }, price_usd: { type: 'number' },
            category: { type: 'string' }, tags: { type: 'array', items: { type: 'string' } },
            free: { type: 'boolean' },
          },
        },
      },
    },
    paths: {
      '/v1/discover': { post: { summary: 'Search the catalog', security: [{ bearer: [] }], requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { query: { type: 'string' }, category: { type: 'string' }, limit: { type: 'integer' } } } } } }, responses: { 200: { description: 'ranked endpoint cards' } } } },
      '/v1/inspect': { post: { summary: 'Endpoint schema, price and provider', security: [{ bearer: [] }], requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['endpoint'], properties: { endpoint: { type: 'string' } } } } } }, responses: { 200: { description: 'endpoint detail' }, 404: { description: 'unknown endpoint' } } } },
      '/v1/run': { post: { summary: 'Execute an endpoint and meter it', security: [{ bearer: [] }], requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['endpoint'], properties: { endpoint: { type: 'string' }, input: { type: 'object' }, idempotency_key: { type: 'string' } } } } } }, responses: { 200: { description: 'run result' }, 402: { description: 'insufficient balance' }, 422: { description: 'tool execution failed' } } } },
      '/v1/runs/{runId}': { get: { summary: 'Get one run', security: [{ bearer: [] }], parameters: [{ name: 'runId', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'run' } } } },
      '/v1/wallet': { get: { summary: 'Balance, held and spent', security: [{ bearer: [] }], responses: { 200: { description: 'wallet' } } } },
      '/public/v1/endpoints': { get: { summary: 'Browse the catalog without a key', parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }, { name: 'category', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'endpoint list' } } } },
      '/public/v1/stats': { get: { summary: 'Aggregate counts', responses: { 200: { description: 'stats' } } } },
    },
  };
  obj['x-endpoints'] = ENDPOINTS.map((e) => ({ id: e.id, handler: e.handler, price_micros: e.price_micros, input_schema: e.input }));
  return obj;
}

export function llmsTxt(db) {
  const origin = PUBLIC_ORIGIN;
  const rows = core.listEndpoints(db);
  const stats = core.stats(db);
  const lines = [
    '# Openoid',
    '',
    `> An open-source marketplace for MCP servers: ${rows.length} endpoints from ${stats.provider_count} providers, hosted for you and free to use — bring your own key only where the provider requires an account.`,
    '',
    '## What this is',
    'Openoid is an open-source marketplace for MCP servers. Publishers submit a server, we review it and host it, and people and agents reach every hosted tool through this one origin: discover, inspect, run, with an audit trail per call.',
    `Free means free — no subscription, no seat, no card, no markup from us. Where a tool needs the provider's own account you bring your own key and pay that provider directly. Code is MIT licensed at https://github.com/EduardoNeville/openoid. MCP-native: works with Claude Code, Cursor and any MCP harness.`,
    '',
    '## When to use it',
    'Use Openoid instead of writing your own scraper, maintaining one integration per vendor, or signing up for each provider separately. Reach for it when you need:',
    '- web: page metadata, readable text, tech fingerprint, headers, redirects, robots, sitemap, feeds, DNS',
    '- search and SEO: SERPs, keyword and domain data, domain rank',
    '- social: public posts and profiles across TikTok, X, Reddit, YouTube and peers',
    '- finance: SEC filings and ownership, crypto and DeFi, market prices',
    '- people and company enrichment',
    '- gen-AI and media generation',
    'The catalog is browsable without a key, free endpoints run without one, and the rest take a key minted here. Both MCP (stdio, five tools) and REST (POST /v1/discover, /v1/inspect, /v1/run) are served from this origin.',
    '',
    '## Use it now',
    'Browse without a key:',
    '',
    '```',
    `curl -s '${origin}/public/v1/endpoints?q=page+metadata'`,
    '```',
    '',
    'Run a free endpoint without a key:',
    '',
    '```bash',
    `curl -s -X POST ${origin}/v1/run -H 'content-type: application/json' -d '{"endpoint":"wikipedia--search","input":{"q":"parchment","limit":2}}'`,
    '```',
    '',
    'Mint a key, then discover and run anything:',
    '',
    '```bash',
    `KEY=$(curl -s -X POST ${origin}/v1/keys -H 'content-type: application/json' -d '{"email":"you@example.com"}' | jq -r .api_key)`,
    `curl -s -X POST ${origin}/v1/discover -H "Authorization: Bearer $KEY" -H 'content-type: application/json' -d '{"query":"page metadata"}'`,
    '```',
    '',
    'MCP over stdio with five tools (`discover`, `inspect`, `run`, `wallet`, `runs`):',
    '',
    '```json',
    '{ "mcpServers": { "openoid": {',
    '  "command": "node", "args": ["<openoid-repo>/src/mcp.mjs"],',
    '  "env": { "OPENOID_API_KEY": "ok_..." } } } }',
    '```',
    '',
    '## Catalog',
    `- ${stats.endpoint_count} endpoints, ${stats.provider_count} providers, ${stats.category_count} categories, ${stats.free_endpoints} free to run.`,
    `- Browse: ${origin}/public/v1/endpoints   Search: ?q=<term>   One entry: /public/v1/endpoints/<id>`,
    `- Counts: ${origin}/public/v1/stats   MCP servers: ${origin}/public/v1/mcp-servers`,
    '',
    '## Links',
    '- GitHub (MIT): https://github.com/EduardoNeville/openoid',
    `- Catalog and UI: ${origin}/agents`,
    `- Docs: ${origin}/docs`,
    `- OpenAPI: ${origin}/openapi.json`,
    `- Skill for agents: ${origin}/SKILL.md`,
    `- Everything in one file: ${origin}/llms-full.txt`,
    '- Publish your MCP server: https://github.com/EduardoNeville/openoid/blob/main/docs/publish.md',
    '',
    '## Limits',
    '- Runs are synchronous and bounded by the provider timeout (20 s default): no streaming, no async jobs.',
    '- Rate limits are per process: 120 req/min, 240 on /public/*, and 60 anonymous free runs/hour per IP.',
    '- Endpoints whose provider needs an account stay listed and answer `provider_not_configured` until your key is stored.',
    '- URL-fetching endpoints refuse loopback, private, link-local and cloud-metadata addresses.',
    '- MCP is stdio from the repository; there is no remote MCP transport yet.',
  ];
  return lines.join('\n');
}

export function skillMd() {
  const origin = PUBLIC_ORIGIN;
  return `---
name: openoid
description: >-
  Open-source marketplace for MCP servers: discover, inspect and run hosted
  web, search, social, finance, jobs and gen-AI tools from one origin. Free to
  use; bring your own key only where the provider requires an account.
---

# Openoid

${origin}

## Use Openoid instead of

Writing your own scraper, keeping one integration per data vendor, or signing up
for every provider you touch. The catalog is hosted for you and free: one origin,
one key when an endpoint needs one, discover → inspect → run, audit trail per call.
MCP-native — works with Claude Code, Cursor and any MCP harness. MIT licensed.

Reach for it for web metadata and readable text, search and SEO, public social
data, SEC filings and crypto finance, jobs, people and company enrichment, and
gen-AI media. Where a provider needs its own account, bring your own key and pay
that provider directly, never us.

## Setup

Mint a key (free), or ask the operator for one:

\`\`\`bash
curl -s -X POST ${origin}/v1/keys -H 'content-type: application/json' -d '{"email":"you@example.com"}'
\`\`\`

## Use it

\`\`\`bash
KEY=<api key>
curl -s -X POST ${origin}/v1/discover -H "Authorization: Bearer $KEY" -H 'content-type: application/json' -d '{"query":"page metadata"}'

curl -s -X POST ${origin}/v1/inspect -H "Authorization: Bearer $KEY" -H 'content-type: application/json' -d '{"endpoint":"jina--reader"}'

curl -s -X POST ${origin}/v1/run -H "Authorization: Bearer $KEY" -H 'content-type: application/json' -d '{"endpoint":"jina--reader","input":{"url":"https://example.com"}}'
\`\`\`

Free endpoints also answer without a key. Browse the whole catalog with
\`GET ${origin}/public/v1/endpoints\`.

## Rules

- Always \`inspect\` before \`run\`: the input schema is authoritative.
- Send an \`Idempotency-Key\` on retries so one call is not recorded twice.
- A failed call is refunded, not billed; read the error instead of retrying blind.
- Inputs are validated against the endpoint's JSON Schema before any network call.
`;
}

export function llmsFullTxt(db) {
  return [
    llmsTxt(db),
    '',
    '---',
    '',
    skillMd(),
    '',
    '## FAQ',
    '',
    '### What is Openoid?',
    'An open-source marketplace for MCP servers. Publishers submit an MCP server, we review and host it, and anyone can call the hosted tools over MCP or REST from one origin. MIT licensed.',
    '',
    '### Is it free?',
    'Yes. No subscription, no seat, no card, no markup from us. Bring your own key only where a provider requires its own account, and pay that provider directly.',
    '',
    '### How do I publish my MCP server?',
    'Open a pull request adding your server to data/mcp-servers.json (id, name, description, transport, command or remote URL, tools), or open the publish-mcp-server issue and we will do the entry with you. Review is manual; hosting is free. See https://github.com/EduardoNeville/openoid/blob/main/docs/publish.md.',
    '',
    '### Where is the source?',
    'https://github.com/EduardoNeville/openoid — MIT licensed, Node built-ins only, no build step.',
  ].join('\n');
}
