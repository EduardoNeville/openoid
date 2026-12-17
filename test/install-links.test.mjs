// Per-client install links in the README and docs: the Claude connector and Cursor
// deeplinks stay correctly encoded, the Cursor config base64 decodes to the gateway
// MCP URL, and VS Code plus the portable mcpServers JSON are present offline.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const GATEWAY_MCP = 'https://gateway.openoid.dev/mcp';

const CLAUDE_LINK =
  'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Openoid&connectorUrl=' +
  encodeURIComponent(GATEWAY_MCP);
const CURSOR_CONFIG = Buffer.from(JSON.stringify({ url: GATEWAY_MCP })).toString('base64');
const CURSOR_LINK =
  `cursor://anysphere.cursor-deeplink/mcp/install?name=openoid&config=${encodeURIComponent(CURSOR_CONFIG)}`;
const CLAUDE_COMMAND = `claude mcp add --transport http openoid ${GATEWAY_MCP}`;
const VSCODE_COMMAND = `code --add-mcp '{"name":"openoid","type":"http","url":"${GATEWAY_MCP}"}'`;

// The encoding is the contract: a raw or double-encoded parameter breaks the client.
assert.equal(new URL(CURSOR_LINK).searchParams.get('name'), 'openoid', 'Cursor link names the server openoid');
assert.equal(new URL(CURSOR_LINK).searchParams.get('config'), CURSOR_CONFIG, 'Cursor config param is URL-encoded base64');
assert.deepEqual(
  JSON.parse(Buffer.from(new URL(CURSOR_LINK).searchParams.get('config'), 'base64').toString('utf8')),
  { url: GATEWAY_MCP },
  'Cursor config base64 decodes to JSON with the gateway MCP url',
);
assert.equal(new URL(CLAUDE_LINK).searchParams.get('connectorUrl'), GATEWAY_MCP, 'Claude connectorUrl decodes to the gateway MCP url');
assert.equal(new URL(CLAUDE_LINK).searchParams.get('connectorName'), 'Openoid', 'Claude connectorName is Openoid');

for (const rel of ['README.md', 'pages/docs/index.md', 'pages/docs/mcp.md']) {
  const src = readFileSync(join(ROOT, rel), 'utf8');
  assert.ok(src.includes(`](${CLAUDE_LINK})`), `${rel} has the Claude connector deeplink as a markdown link`);
  assert.ok(src.includes(`](${CURSOR_LINK})`), `${rel} has the Cursor install deeplink as a markdown link`);
  assert.ok(src.includes(CLAUDE_COMMAND), `${rel} keeps the claude mcp add command`);
  assert.ok(src.includes(VSCODE_COMMAND), `${rel} has the VS Code code --add-mcp command`);
  assert.ok(src.includes('~/.cursor/mcp.json'), `${rel} has the Cursor config fallback path`);
  assert.ok(
    src.includes('~/.copilot/mcp-config.json') && src.includes('.mcp.json'),
    `${rel} has the portable VS Code/Copilot config fallback paths`,
  );
  assert.ok(!src.includes('&amp;'), `${rel} uses plain & in markdown links, not HTML-escaped &amp;`);
  const blocks = [...src.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1]));
  assert.ok(
    blocks.some((config) => config?.mcpServers?.openoid?.url === GATEWAY_MCP),
    `${rel} has a valid mcpServers JSON snippet pointing at the gateway MCP url`,
  );
}

const quickstart = readFileSync(join(ROOT, 'pages/docs/quickstart.md'), 'utf8');
assert.ok(quickstart.includes('[MCP server](/docs/mcp)'), 'quickstart points at the per-client install paths on /docs/mcp');

console.log('install links: README and docs carry Claude, Cursor, VS Code and portable MCP install paths');
