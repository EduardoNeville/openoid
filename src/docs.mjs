// Generated agent docs (/llms.txt, /SKILL.md, /openapi.json). Kept apart from
// the server so the strings can be checked without opening a socket.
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
    info: { title: 'Openoid API', version: '0.1.0', description: 'Self-hosted tool marketplace and metered gateway.' },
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
  const lines = [
    '# Openoid: a self-hosted tool marketplace for agents.',
    '#',
    `# ${rows.length} endpoints from ${core.stats(db).provider_count} providers, one key, metered per call.`,
    `# Docs and catalog: ${origin}/llms.txt   OpenAPI: ${origin}/openapi.json`,
    '',
    '## Connect',
    `- REST: POST ${origin}/v1/run  with  Authorization: Bearer <key>`,
    `- MCP:  stdio, run \`node src/mcp.mjs\` (tools: discover, inspect, run, wallet, runs)`,
    `- Keys: POST ${origin}/v1/keys   {"email": "you@example.com"}`,
    '',
    '## Flow',
    '1. POST /v1/discover {"query": "..."}  -> ranked endpoint cards with prices',
    '2. POST /v1/inspect  {"endpoint": id}  -> input schema, price, provider',
    '3. POST /v1/run      {"endpoint": id, "input": {...}}  -> metered, typed JSON',
    '',
    '## Endpoints',
    ...rows.map((e) => `- ${e.id} ($${e.price_usd.toFixed(4)}): ${e.description}`),
    '',
    '## Notes',
    '- Runs are charged up front and refunded on failure; `Idempotency-Key` prevents double billing.',
    '- Inputs are validated against each endpoint\'s JSON Schema before execution.',
    '- URL-fetching endpoints refuse private, loopback and link-local addresses.',
  ];
  return lines.join('\n');
}

export function skillMd() {
  const origin = PUBLIC_ORIGIN;
  return `---
name: openoid
description: >-
  Self-hosted tool marketplace. Discover paid endpoints, inspect their schema
  and price, and run them on one key with per-call metering.
---

# Openoid

${origin}

## Setup

Ask the operator for an API key, or mint one:

\`\`\`bash
curl -s -X POST ${origin}/v1/keys -H 'content-type: application/json' -d '{"email":"you@example.com"}'
\`\`\`

## Use it

\`\`\`bash
KEY=<api key>
curl -s -X POST ${origin}/v1/discover -H "Authorization: Bearer $KEY" \\
  -H 'content-type: application/json' -d '{"query":"page metadata"}'

curl -s -X POST ${origin}/v1/run -H "Authorization: Bearer $KEY" \\
  -H 'content-type: application/json' \\
  -d '{"endpoint":"webgraph--page_meta","input":{"url":"https://example.com"}}'
\`\`\`

## Rules

- Always \`inspect\` before \`run\`: the input schema is authoritative.
- An empty or failed result is a failed run; it is refunded, not billed.
- Do not retry a paid run without an \`Idempotency-Key\`.
`;
}
