// The MCP directory is a hand-curated seed file, not a harvested dataset: it
// lists MCP servers that exist on this host and the one public remote they can
// reach. Serving it needs no database migration; the file is validated at read
// time so a typo fails loudly instead of rendering an empty card.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(new URL('../data/mcp-servers.json', import.meta.url));
const TRANSPORTS = new Set(['stdio', 'http']);
const VISIBILITIES = new Set(['public', 'local']);

function validate(entry, index) {
  const where = `mcp-servers.json[${index}]`;
  for (const key of ['id', 'name', 'description', 'transport', 'auth', 'visibility']) {
    if (typeof entry?.[key] !== 'string' || !entry[key].trim()) throw new Error(`${where}: ${key} must be a non-empty string`);
  }
  if (!TRANSPORTS.has(entry.transport)) throw new Error(`${where}: unknown transport ${entry.transport}`);
  if (!VISIBILITIES.has(entry.visibility)) throw new Error(`${where}: unknown visibility ${entry.visibility}`);
  if (!entry.connect || typeof entry.connect !== 'object' || Array.isArray(entry.connect)) {
    throw new Error(`${where}: connect must be an object`);
  }
  if (!entry.connect.command && !entry.connect.url && !entry.connect.managed_by) {
    throw new Error(`${where}: connect needs a command, a url or managed_by`);
  }
  if (!Array.isArray(entry.tools) || !entry.tools.length) throw new Error(`${where}: tools must be a non-empty array`);
  for (const [i, tool] of entry.tools.entries()) {
    if (typeof tool?.name !== 'string' || !tool.name.trim()) throw new Error(`${where}: tools[${i}].name is empty`);
    if (typeof tool?.purpose !== 'string' || !tool.purpose.trim()) throw new Error(`${where}: tools[${i}].purpose is empty`);
  }
  for (const key of ['docs_url', 'source_repo']) {
    if (entry[key] !== null && entry[key] !== undefined && typeof entry[key] !== 'string') {
      throw new Error(`${where}: ${key} must be a string or null`);
    }
  }
  return entry;
}

export function loadMcpServers(path = FILE) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const servers = Array.isArray(data) ? data : data.servers;
  if (!Array.isArray(servers) || !servers.length) throw new Error(`${path} contains no MCP servers`);
  const seen = new Set();
  return servers.map((entry, i) => {
    validate(entry, i);
    if (seen.has(entry.id)) throw new Error(`${path}: duplicate id ${entry.id}`);
    seen.add(entry.id);
    return entry;
  });
}

export function listMcpServers({ visibility = null, q = '' } = {}, path = FILE) {
  const needle = String(q || '').trim().toLowerCase();
  return loadMcpServers(path).filter((entry) => {
    if (visibility && entry.visibility !== visibility) return false;
    if (!needle) return true;
    const haystack = [
      entry.id,
      entry.name,
      entry.description,
      ...entry.tools.flatMap((t) => [t.name, t.purpose]),
    ].join(' ').toLowerCase();
    return haystack.includes(needle);
  });
}

export function getMcpServer(id, path = FILE) {
  return loadMcpServers(path).find((entry) => entry.id === String(id)) || null;
}
