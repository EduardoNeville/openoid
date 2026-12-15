// Build public/palette-index.json from the three catalog sources for the
// Command+K palette. Run: node tools/build-palette-index.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { PROVIDER_CONFIG } from '../src/providers.config.mjs';

const CATALOG_PATH = fileURLToPath(new URL('../data/catalog.json', import.meta.url));
const NATIVE_PATH = fileURLToPath(new URL('../data/catalog.native.json', import.meta.url));
const LOCAL_PATH = fileURLToPath(new URL('../data/catalog.local.json', import.meta.url));
const CURATION_PATH = fileURLToPath(new URL('../data/providers.curation.json', import.meta.url));
export const INDEX_PATH = fileURLToPath(new URL('../public/palette-index.json', import.meta.url));

const MIN_ROWS = 4000;

// Mirrors src/ingest.mjs so palette ids are the ids /public/v1/endpoints/:id serves.
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);

function rewritePath(path, cfg) {
  let p = path || '';
  const rw = cfg?.path_rewrite;
  if (!rw) return p;
  if (rw.strip_prefix && p.startsWith(rw.strip_prefix)) p = p.slice(rw.strip_prefix.length) || '/';
  if (rw.add_prefix) p = rw.add_prefix.replace(/\/$/, '') + (p.startsWith('/') ? p : `/${p}`);
  return p;
}

function curate(curation, providerId, path) {
  const cur = curation[providerId];
  if (!cur) return null;
  for (const host of cur.hosts || []) {
    if (path !== host.strip && !path.startsWith(`${host.strip}/`)) continue;
    const rest = path.slice(host.strip.length) || '/';
    if (host.paths.includes(rest)) return { base_url: host.base_url, path: rest };
  }
  return { retired: true };
}

function readJson(path, label) {
  if (!existsSync(path)) throw new Error(`missing palette source: ${label} (${path})`);
  return JSON.parse(readFileSync(path, 'utf8'));
}

function serialized(index) {
  const lines = index.rows.map((row) => JSON.stringify(row));
  return `{\n"built_at":${JSON.stringify(index.built_at)},\n"count":${index.count},\n"rows":[\n${lines.join(
    ',\n'
  )}\n]\n}\n`;
}

export function build(outPath = null) {
  const catalog = readJson(CATALOG_PATH, 'data/catalog.json');
  const local = readJson(LOCAL_PATH, 'data/catalog.local.json');
  const native = readJson(NATIVE_PATH, 'data/catalog.native.json');
  if (!Array.isArray(catalog.endpoints) || !catalog.endpoints.length) {
    throw new Error('data/catalog.json contains no endpoints');
  }
  if (!Array.isArray(local.endpoints) || !local.endpoints.length) {
    throw new Error('data/catalog.local.json contains no endpoints');
  }
  const NATIVE_ENDPOINTS = native.endpoints || [];
  const NATIVE_PROVIDERS = native.providers || [];
  if (!Array.isArray(NATIVE_ENDPOINTS) || !NATIVE_ENDPOINTS.length) {
    throw new Error('data/catalog.native.json contains no endpoints');
  }

  let curation = {};
  if (existsSync(CURATION_PATH)) {
    curation = JSON.parse(readFileSync(CURATION_PATH, 'utf8')).providers || {};
  }

  const catalogProviders = new Map((catalog.providers || []).map((p) => [p.id, p.name]));
  const localProviders = new Map((local.providers || []).map((p) => [p.id, p.name]));
  const nativeProviders = new Map(NATIVE_PROVIDERS.map((p) => [p.id, p.name]));

  const seen = new Set();
  const rows = [];
  const add = (raw) => {
    const id = String(raw.id ?? '').trim();
    if (!id || seen.has(id)) return;
    seen.add(id);
    rows.push({
      id,
      name: String(raw.name ?? '').trim() || id,
      provider: String(raw.provider ?? '').trim(),
      category: String(raw.category ?? '').trim() || 'uncategorized',
      tags: (Array.isArray(raw.tags) ? raw.tags : [])
        .map((tag) => String(tag).trim())
        .filter(Boolean)
        .slice(0, 5),
    });
  };

  const derived = new Set();
  for (const e of catalog.endpoints) {
    const cfg = PROVIDER_CONFIG[e.provider_id] || null;
    const rawPath = e.path || null;
    const curated = rawPath ? curate(curation, e.provider_id, rawPath) : null;
    const path = curated && !curated.retired ? curated.path : rawPath ? rewritePath(rawPath, cfg) : null;
    const base = path || e.name || e.upstream_id;
    let id = `${slug(e.provider_id)}--${slug(base)}`;
    if (derived.has(id)) {
      let n = 2;
      while (derived.has(`${id}_${n}`)) n += 1;
      id = `${id}_${n}`;
    }
    derived.add(id);
    add({
      id,
      name: e.name,
      provider: catalogProviders.get(e.provider_id) || e.provider_id,
      category: e.category,
      tags: e.tags,
    });
  }

  for (const e of local.endpoints) {
    add({
      id: e.id || `${slug(e.provider_id)}--${slug(e.path)}`,
      name: e.name,
      provider: localProviders.get(e.provider_id) || e.provider_id,
      category: e.category,
      tags: e.tags,
    });
  }

  for (const e of NATIVE_ENDPOINTS) {
    add({
      id: e.id,
      name: e.name,
      provider: nativeProviders.get(e.provider) || e.provider,
      category: e.category,
      tags: e.tags,
    });
  }

  if (rows.length < MIN_ROWS) {
    throw new Error(`palette index has only ${rows.length} rows (expected at least ${MIN_ROWS})`);
  }

  rows.sort(
    (a, b) =>
      cmpString(a.category, b.category) ||
      cmpString(a.name, b.name) ||
      cmpString(a.provider, b.provider) ||
      cmpString(a.id, b.id)
  );

  const index = { built_at: new Date().toISOString(), count: rows.length, rows };
  if (outPath) writeFileSync(outPath, serialized(index));
  return index;
}

function cmpString(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const index = build(INDEX_PATH);
    const raw = readFileSync(INDEX_PATH, 'utf8');
    const gzipBytes = gzipSync(raw, { level: 9 }).length;
    console.log(
      `palette index: ${index.count} rows, ${Buffer.byteLength(raw)} bytes (${gzipBytes} gzip) -> public/palette-index.json`
    );
  } catch (err) {
    console.error(`build-palette-index: ${err.message}`);
    process.exit(1);
  }
}
