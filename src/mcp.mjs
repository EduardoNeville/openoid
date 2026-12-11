#!/usr/bin/env node
// stdio MCP server. Point any harness at: node src/mcp.mjs
import { createInterface } from 'node:readline';
import { readFileSync } from 'node:fs';
import { open } from './db.mjs';
import * as core from './core.mjs';
import { ingestLocal } from './ingest.mjs';

const db = open(process.env.OPENOID_DB || 'data/openoid.db');
core.seed(db);
ingestLocal(db);

function resolveAccount() {
  const presented = process.env.OPENOID_API_KEY
    || (() => { try { return readFileSync('data/demo-key.txt', 'utf8').trim(); } catch { return null; } })();
  const acct = core.accountForKey(db, presented);
  if (!acct) {
    process.stderr.write('[openoid-mcp] no usable API key: set OPENOID_API_KEY or run the HTTP server once to create the demo key\n');
    return { id: null, email: null };
  }
  return acct;
}

const account = resolveAccount();

const TOOLS = [
  {
    name: 'discover',
    description: 'Search the Openoid marketplace for endpoints by need. Returns ranked cards with price and tags.',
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
    description: 'Execute an endpoint and meter it. Pass idempotency_key to avoid double billing on retry.',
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
    name: 'wallet',
    description: 'Balance, held and spent for the configured account.',
    inputSchema: { type: 'object', properties: {} },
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
    case 'wallet':
      return core.wallet(db, account.id);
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
        instructions: 'Self-hosted tool marketplace. Flow: discover -> inspect -> run. Every run is metered; a failed run is refunded.',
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
