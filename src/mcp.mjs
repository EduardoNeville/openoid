#!/usr/bin/env node
// stdio MCP server. A thin client of the hosted REST API, so a key minted at
// the origin works here. Point any harness at: node src/mcp.mjs
import { createInterface } from 'node:readline';

const DEFAULT_ORIGIN = 'https://openoid.eduardoneville.com';
const TIMEOUT_MS = 30_000;

const TOOLS = [
  {
    name: 'discover',
    description: 'Search the hosted Openoid catalog by need. Returns ranked entries with provider, tags and the price the provider sets. Openoid costs nothing; where a provider needs its own account you bring that key.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'What you need, e.g. "page metadata" or "dns records"' },
        limit: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
      },
      required: ['query'],
    },
  },
  {
    name: 'inspect',
    description: 'Get one endpoint from the hosted catalog: the authoritative input JSON Schema, the provider price and the provider. Call before run.',
    inputSchema: { type: 'object', properties: { endpoint: { type: 'string' } }, required: ['endpoint'] },
  },
  {
    name: 'run',
    description: 'Execute an endpoint through the hosted API. Openoid charges nothing; where a provider needs its own account you bring that key. Pass idempotency_key so a retry returns the recorded run instead of running twice.',
    inputSchema: {
      type: 'object',
      properties: {
        endpoint: { type: 'string' },
        input: { type: 'object' },
        idempotency_key: { type: 'string' },
      },
      required: ['endpoint'],
    },
  },
  {
    name: 'runs',
    description: 'Recent runs recorded for this key, newest first.',
    inputSchema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 100, default: 10 } } },
  },
];

export function createServer({
  fetchImpl = fetch,
  origin = (process.env.OPENOID_ORIGIN || DEFAULT_ORIGIN).replace(/\/+$/, ''),
  apiKey = process.env.OPENOID_API_KEY,
} = {}) {
  if (!apiKey) {
    throw new Error(`OPENOID_API_KEY is not set. Mint a free key with "curl -s -X POST ${origin}/v1/keys -H 'content-type: application/json' -d '{}'" and put it in the MCP server env.`);
  }

  function restError(status, data) {
    const api = data?.error || {};
    const message = api.message || `the API answered with HTTP ${status}`;
    let hint = '';
    if (status === 401) hint = `OPENOID_API_KEY was rejected; mint a free key at ${origin}/docs (POST ${origin}/v1/keys)`;
    else if (status === 422) hint = 'the tool call itself failed; nothing was charged';
    else if (status === 429) hint = 'too many calls; slow down and retry';
    return Object.assign(new Error(hint ? `${message} (${hint})` : message), { code: api.code || `http_${status}`, status, details: api.details });
  }

  async function request(method, path, body) {
    const url = `${origin}${path}`;
    const headers = { authorization: `Bearer ${apiKey}` };
    if (body !== undefined) headers['content-type'] = 'application/json';
    let res;
    try {
      res = await fetchImpl(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      if (err?.name === 'TimeoutError') throw Object.assign(new Error(`${method} ${url} timed out after 30 s`), { code: 'timeout' });
      throw Object.assign(new Error(`could not reach ${origin}: ${err.message}`), { code: 'network_error' });
    }
    const text = await res.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = null;
    }
    if (!res.ok) throw restError(res.status, data);
    if (data === null) throw Object.assign(new Error(`${url} answered with a non-JSON body (HTTP ${res.status})`), { code: 'bad_response' });
    return data;
  }

  async function callTool(name, args = {}) {
    switch (name) {
      case 'discover':
        return request('POST', '/v1/discover', { query: args.query || '', limit: args.limit || 10 });
      case 'inspect':
        return request('POST', '/v1/inspect', { endpoint: args.endpoint });
      case 'run': {
        const body = { endpoint: args.endpoint, input: args.input ?? {} };
        if (args.idempotency_key) body.idempotency_key = args.idempotency_key;
        return request('POST', '/v1/run', body);
      }
      case 'runs':
        return request('GET', `/v1/runs?limit=${args.limit || 10}`);
      default:
        throw Object.assign(new Error(`unknown tool ${name}`), { code: 'unknown_tool' });
    }
  }

  async function handle(msg) {
    const { id, method, params } = msg;
    if (method === 'initialize') {
      return {
        jsonrpc: '2.0', id,
        result: {
          protocolVersion: params?.protocolVersion || '2025-06-18',
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: 'openoid', version: '0.1.0' },
          instructions: `Openoid is a free, hosted catalog of tools for agents at ${origin}. Flow: discover then inspect then run. A call costs nothing; where a tool needs the provider own account, store your provider key first. Get a free anonymous key with POST /v1/keys, then export OPENOID_API_KEY.`,
        },
      };
    }
    if (method === 'notifications/initialized' || method === 'notifications/cancelled') return;
    if (method === 'ping') return { jsonrpc: '2.0', id, result: {} };
    if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
    if (method === 'tools/call') {
      try {
        const out = await callTool(params?.name, params?.arguments || {});
        return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] } };
      } catch (err) {
        return {
          jsonrpc: '2.0', id,
          result: { isError: true, content: [{ type: 'text', text: JSON.stringify({ error: { code: err.code || 'error', message: err.message, details: err.details } }, null, 2) }] },
        };
      }
    }
    if (id !== undefined) return { jsonrpc: '2.0', id, error: { code: -32601, message: `method not found: ${method}` } };
  }

  function start() {
    const write = (obj) => process.stdout.write(JSON.stringify(obj) + '\n');
    const rl = createInterface({ input: process.stdin });
    rl.on('line', async (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      let msg;
      try {
        msg = JSON.parse(trimmed);
      } catch {
        return write({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } });
      }
      try {
        const out = await handle(msg);
        if (out) write(out);
      } catch (err) {
        if (msg.id !== undefined) write({ jsonrpc: '2.0', id: msg.id, error: { code: -32603, message: String(err.message || err) } });
      }
    });
  }

  return { tools: TOOLS, callTool, handle, start };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    createServer().start();
  } catch (err) {
    process.stderr.write(`[openoid-mcp] ${err.message}\n`);
    process.exitCode = 1;
  }
}
