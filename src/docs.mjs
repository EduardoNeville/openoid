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
      securitySchemes: {
        bearer: { type: 'http', scheme: 'bearer' },
        session: { type: 'apiKey', in: 'cookie', name: 'openoid_session' },
      },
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
      '/v1/keys': { post: { summary: 'Mint a free anonymous key', requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { email: { type: 'string' } } } } } }, responses: { 201: { description: 'account_id, api_key, note' } } } },
      '/v1/accounts': { post: { summary: 'Register a publishing account (session cookie in the response)', requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string' }, password: { type: 'string', minLength: 10, maxLength: 200 } } } } } }, responses: { 201: { description: 'account_id, email, api_key plus the session cookie' }, 400: { description: 'invalid_email or invalid_password' }, 409: { description: 'email_taken' }, 429: { description: 'rate limited' } } } },
      '/v1/sessions': {
        post: { summary: 'Sign in', requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string' }, password: { type: 'string' } } } } } }, responses: { 200: { description: 'account_id, email plus the session cookie' }, 401: { description: 'bad_credentials' }, 429: { description: 'rate limited' } } },
        delete: { summary: 'Sign out and revoke the session', responses: { 204: { description: 'session deleted, cookie cleared' } } },
      },
      '/v1/me': {
        get: { summary: 'The signed-in account and its submissions', security: [{ session: [] }], responses: { 200: { description: 'account_id, email, key_prefix, created_at, publisher_name, submissions' }, 401: { description: 'unauthorized' } } },
        patch: { summary: 'Set the publisher name', security: [{ session: [] }], requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['publisher_name'], properties: { publisher_name: { type: 'string', maxLength: 80 } } } } } }, responses: { 200: { description: 'account_id, email, publisher_name' }, 400: { description: 'invalid_publisher_name' }, 401: { description: 'unauthorized' } } },
      },
      '/v1/me/submissions': { get: { summary: 'Submissions for the signed-in account, newest first', security: [{ session: [] }], responses: { 200: { description: 'items' }, 401: { description: 'unauthorized' } } } },
      '/v1/publish': { post: { summary: 'Submit one MCP server for review', security: [{ session: [] }], requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['name', 'repo_url', 'transport', 'tools', 'needs_provider_key', 'license'], properties: { name: { type: 'string', maxLength: 80 }, repo_url: { type: 'string' }, homepage_url: { type: 'string' }, transport: { type: 'string', enum: ['stdio', 'http'] }, tools: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 20 }, needs_provider_key: { type: 'boolean' }, license: { type: 'string', maxLength: 40 }, notes: { type: 'string', maxLength: 2000 } } } } } }, responses: { 201: { description: 'submission_id, status pending' }, 400: { description: 'invalid_submission' }, 401: { description: 'unauthorized' }, 409: { description: 'already_pending' } } } },
      '/v1/discover': { post: { summary: 'Search the catalog', security: [{ bearer: [] }], requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { query: { type: 'string' }, category: { type: 'string' }, limit: { type: 'integer' } } } } } }, responses: { 200: { description: 'ranked endpoint cards' } } } },
      '/v1/inspect': { post: { summary: 'Endpoint schema, price and provider', security: [{ bearer: [] }], requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['endpoint'], properties: { endpoint: { type: 'string' } } } } } }, responses: { 200: { description: 'endpoint detail' }, 404: { description: 'unknown endpoint' } } } },
      '/v1/run': { post: { summary: 'Run an endpoint (free; the catalog price is the provider\'s)', security: [{ bearer: [] }], requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['endpoint'], properties: { endpoint: { type: 'string' }, input: { type: 'object' }, idempotency_key: { type: 'string' } } } } } }, responses: { 200: { description: 'run result, cost_micros 0' }, 422: { description: 'tool execution failed' } } } },
      '/v1/runs/{runId}': { get: { summary: 'Get one run', security: [{ bearer: [] }], parameters: [{ name: 'runId', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'run' } } } },
      '/public/v1/endpoints': { get: { summary: 'Browse the catalog without a key', parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }, { name: 'category', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'endpoint list' } } } },
      '/public/v1/endpoints/{id}': { get: { summary: 'One endpoint by id, without a key', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'endpoint detail' }, 404: { description: 'unknown endpoint' } } } },
      '/public/v1/providers': { get: { summary: 'Providers, their endpoint counts and credential state', responses: { 200: { description: 'provider list' } } } },
      '/public/v1/categories': { get: { summary: 'Categories with endpoint counts', responses: { 200: { description: 'category list' } } } },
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
    `> An open-source marketplace for MCP servers: ${rows.length} endpoints from ${stats.provider_count} providers, hosted for you and free to use. Browsing and MCP need no login, and a key is free and anonymous.`,
    '',
    '## What this is',
    'Openoid is an open-source marketplace for MCP servers. Publishers submit a server, we review it and host it, and people and agents reach every hosted tool through this one origin: discover, inspect, run, with an audit trail per call.',
    `Free means free: no subscription, no seat, no card, no invoice, no markup from us. Where a tool needs the provider's own account you bring your own key and pay that provider directly. Code is MIT licensed at https://github.com/EduardoNeville/openoid. MCP-native: works with Claude Code, Cursor and any MCP harness.`,
    '',
    '## When to use it',
    'Use Openoid instead of writing your own scraper, maintaining one integration per vendor, or signing up for each provider separately. Reach for it when you need:',
    '- web: page metadata, readable text, tech fingerprint, headers, redirects, robots, sitemap, feeds, DNS',
    '- search and SEO: SERPs, keyword and domain data, domain rank',
    '- social: public posts and profiles across TikTok, X, Reddit, YouTube and peers',
    '- finance: SEC filings and ownership, crypto and DeFi, market prices',
    '- people and company enrichment',
    '- gen-AI and media generation',
    'The catalog is browsable without a key, free endpoints run without one, and a key is free and anonymous: no email, no password, no login. Both MCP (stdio, four tools) and REST (POST /v1/discover, /v1/inspect, /v1/run) are served from this origin. Publishing a server is the only thing that needs an account.',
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
    'Mint a key (free, no email needed), then discover and run anything:',
    '',
    '```bash',
    `KEY=$(curl -s -X POST ${origin}/v1/keys -H 'content-type: application/json' -d '{}' | jq -r .api_key)`,
    `curl -s -X POST ${origin}/v1/discover -H "Authorization: Bearer $KEY" -H 'content-type: application/json' -d '{"query":"page metadata"}'`,
    '```',
    '',
    'MCP over stdio with four tools (`discover`, `inspect`, `run`, `runs`):',
    '',
    'The stdio server talks to this origin with your key, so a key minted here works from any harness after a clone of https://github.com/EduardoNeville/openoid.',
    '',
    '```json',
    '{ "mcpServers": { "openoid": {',
    '  "command": "node", "args": ["<openoid-repo>/src/mcp.mjs"],',
    '  "env": { "OPENOID_API_KEY": "ok_...", "OPENOID_ORIGIN": "' + origin + '" } } } }',
    '```',
    '',
    'OPENOID_API_KEY is required; OPENOID_ORIGIN is optional and defaults to this origin.',
    '',
    '## Catalog',
    `- ${stats.endpoint_count} endpoints, ${stats.provider_count} providers, ${stats.category_count} categories, ${stats.free_endpoints} free to run.`,
    `- Browse: ${origin}/public/v1/endpoints   Search: ?q=<term>   One entry: /public/v1/endpoints/<id>`,
    `- Counts: ${origin}/public/v1/stats`,
    '',
    '## Publish',
    'Publishing needs an account: register with an email and password at ' + origin + '/publish and submit one entry per server. Review is manual and hosting is free.',
    '',
    '## Links',
    '- GitHub (MIT): https://github.com/EduardoNeville/openoid',
    `- Catalog and UI: ${origin}/agents`,
    `- Docs: ${origin}/docs`,
    `- OpenAPI: ${origin}/openapi.json`,
    `- Skill for agents: ${origin}/SKILL.md`,
    `- Everything in one file: ${origin}/llms-full.txt`,
    '- Publish your MCP server: ' + origin + '/publish',
    '',
    '## Limits',
    '- Runs are synchronous and bounded by the provider timeout (20 s default): no streaming, no async jobs.',
    '- Rate limits: 120 req/min per IP (240 on /public/*). Abuse quotas reset every five hours: 300 anonymous runs, 30 keys, 20 accounts and 40 sign-ins per IP.',
    '- Endpoints whose provider needs an account stay listed and answer `provider_not_configured` until your key is stored.',
    '- URL-fetching endpoints refuse loopback, private, link-local and cloud-metadata addresses.',
    '- MCP is stdio: clone the repository and set OPENOID_API_KEY and OPENOID_ORIGIN. There is no remote MCP transport yet.',
    '- Publishing needs an account (email and password). Browsing, keys and MCP never do.',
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
one key when an endpoint needs one, discover, inspect, run, and an audit trail per
call. MCP-native: works with Claude Code, Cursor and any MCP harness. MIT licensed.

Reach for it for web metadata and readable text, search and SEO, public social
data, SEC filings and crypto finance, jobs, people and company enrichment, and
gen-AI media. Where a provider needs its own account, bring your own key and pay
that provider directly, never us.

## Setup

This file sets Openoid up. Pick one way to connect and follow its steps.

### MCP: an MCP client (Claude Code, Cursor, any harness)

The stdio server ships in the repository as \`src/mcp.mjs\`. Add it to the client's MCP config:

\`\`\`json
{
  "mcpServers": {
    "openoid": {
      "command": "node",
      "args": ["/path/to/openoid/src/mcp.mjs"],
      "env": { "OPENOID_API_KEY": "ok_...", "OPENOID_ORIGIN": "${origin}" }
    }
  }
}
\`\`\`

It exposes four tools: \`discover\`, \`inspect\`, \`run\`, \`runs\`. Mint the key first: the
next section shows how, and it takes one call.

### REST: shell or HTTP

Mint a key (free and anonymous), or ask the operator for one:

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

Browsing and the MCP server never need a login, and a key is free and anonymous.
Publishing a server is the one step that needs an account: email and password.

## Rules

- \`discover\` first. Never guess an endpoint id: the catalog is thousands of rows and an id is
  not derivable from a tool's name.
- Always \`inspect\` before \`run\`: the input schema is authoritative, and the server validates
  your input against it before any network call.
- Send an \`Idempotency-Key\` on retries so one call is not recorded twice.
- A failed call costs nothing. Read \`error.code\` instead of retrying blind: \`422\` means the tool
  ran and its upstream refused, \`400\` is your input, \`401\` is the key, \`429\` means wait.
- One empty result from one endpoint does not mean the data does not exist. Try another endpoint
  that fits before reporting a value as missing.
- If the caller already holds a key for that provider, use theirs. Openoid adds no markup, so a
  provider price in the catalog is what that provider charges them, never a fee of ours.

## Links

- Docs: ${origin}/docs, and the agent index at ${origin}/docs/llms.txt
- Machine-readable: ${origin}/llms.txt, ${origin}/llms-full.txt, ${origin}/openapi.json
- Skill manifest: ${origin}/.well-known/agent-skills/index.json
- This file: ${origin}/SKILL.md. Content pages also answer with \`.md\` appended.
`;
}
export function llmsFullTxt(db) {
  const origin = PUBLIC_ORIGIN;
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
    `Publishing needs an account: register with an email and password at ${origin}/publish and submit one entry per server (name, repo, transport, tools, license). Review is manual and hosting is free. Browsing and the MCP server never need an account.`,
    '',
    '### Where is the source?',
    'https://github.com/EduardoNeville/openoid (MIT licensed, Node built-ins only, no build step).',
  ].join('\n');
}
