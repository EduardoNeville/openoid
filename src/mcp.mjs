#!/usr/bin/env node
// stdio MCP server. Point any harness at: node src/mcp.mjs
import { createInterface } from 'node:readline';
import { open } from './db.mjs';
import * as core from './core.mjs';
import { ingestLocal } from './ingest.mjs';

const db = open(process.env.OPENOID_DB || 'data/openoid.db');
core.seed(db);
ingestLocal(db);

function resolveAccount() {
  const acct = core.accountForKey(db, process.env.OPENOID_API_KEY);
  if (!acct) {
    process.stderr.write('[openoid-mcp] no usable API key: set OPENOID_API_KEY (POST https://openoid.eduardoneville.com/v1/keys mints one for free)\n');
    return { id: null, email: null };
  }
  return acct;
}

const account = resolveAccount();

const TOOLS = [
  {
    name: 'discover',
    description: 'Search the Openoid catalog by need. Returns ranked entries with provider, tags and price.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'What you need, e.g. "page metadata" or "dns records"' },
        category: { type: 'string' },
        provider: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
        offset: { type: 'integer', minimum: 0, default: 0 },
      },
      required: ['query'],
    },
  },
  {
    name: 'inspect',
    description: 'Get one endpoint: authoritative input JSON Schema, price, provider. Call before run.',
    inputSchema: { type: 'object', properties: { endpoint: { type: 'string' } }, required: ['endpoint'] },
  },
  {
    name: 'run',
    description: 'Execute an endpoint. Calls are free; pass idempotency_key so a retry returns the recorded run instead of running twice.',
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
    description: 'Recent runs for the configured account.',
    inputSchema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 100, default: 10 } } },
  },
];

async function callTool(name, args = {}) {
  if (name !== 'discover' && name !== 'inspect' && !account.id) {
    throw Object.assign(new Error('no API key configured for this MCP server'), { code: 'unauthorized' });
  }
  switch (name) {
    case 'discover': {
      const res = core.discover(db, {
        query: args.query || '', category: args.category || null, provider: args.provider || null,
        limit: args.limit || 10, offset: args.offset || 0,
      });
      return { total: res.total, count: res.items.length, offset: res.offset, items: res.items };
    }
    case 'inspect': {
      const e = core.inspect(db, args.endpoint);
      if (!e) throw Object.assign(new Error(`no endpoint ${args.endpoint}`), { code: 'endpoint_not_found' });
      return e;
    }
    case 'run':
      return core.run(db, { accountId: account.id, endpointId: args.endpoint, input: args.input ?? {}, idemKey: args.idempotency_key || null });
    case 'runs':
      return { items: core.runsFor(db, account.id, args.limit || 10) };
    default:
      throw Object.assign(new Error(`unknown tool ${name}`), { code: 'unknown_tool' });
  }
}

const write = (obj) => process.stdout.write(JSON.stringify(obj) + '\n');

async function handle(msg) {
  const { id, method, params } = msg;
  if (method === 'initialize') {
    return write({
      jsonrpc: '2.0', id,
      result: {
        protocolVersion: params?.protocolVersion || '2025-06-18',
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'openoid', version: '0.1.0' },
        instructions: 'Openoid is a free, hosted catalog of tools for agents. Flow: discover then inspect then run. A call costs nothing; where a tool needs the provider own account, store your provider key first. Get a free anonymous key with POST /v1/keys, then export OPENOID_API_KEY.',
      },
    });
  }
  if (method === 'notifications/initialized' || method === 'notifications/cancelled') return;
  if (method === 'ping') return write({ jsonrpc: '2.0', id, result: {} });
  if (method === 'tools/list') return write({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  if (method === 'tools/call') {
    try {
      const out = await callTool(params?.name, params?.arguments || {});
      return write({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] } });
    } catch (err) {
      if (err instanceof core.RunError) {
        return write({
          jsonrpc: '2.0', id,
          result: { isError: true, content: [{ type: 'text', text: JSON.stringify({ error: { code: err.code, message: err.message, details: err.details } }, null, 2) }] },
        });
      }
      return write({
        jsonrpc: '2.0', id,
        result: { isError: true, content: [{ type: 'text', text: JSON.stringify({ error: { code: err.code || 'error', message: err.message } }) }] },
      });
    }
  }
  if (id !== undefined) write({ jsonrpc: '2.0', id, error: { code: -32601, message: `method not found: ${method}` } });
}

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
    await handle(msg);
  } catch (err) {
    if (msg.id !== undefined) write({ jsonrpc: '2.0', id: msg.id, error: { code: -32603, message: String(err.message || err) } });
  }
});
