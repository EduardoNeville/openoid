// Load data/catalog.json (produced by tools/harvest-odp.mjs) into the database.
// Native endpoints are never touched: only rows with source 'monid-odp' are
// replaced, so a harvest can be re-run without losing hand-written handlers.
import { readFileSync } from 'node:fs';
import { open as openDb, tx } from './db.mjs';
import { normalizeInput, summarizeNotes } from './schema.mjs';
import { describeCatalog } from './describe.mjs';
import { PROVIDER_CONFIG } from './providers.config.mjs';

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);

// monid's catalog path is often monid's own route, not the provider's. A config
// entry may declare a mechanical rewrite; anything needing a body/query adapter
// stays unrewritten, so the endpoint fails honestly at the upstream instead of
// silently returning the wrong resource.
function rewritePath(path, cfg) {
  let p = path || '';
  const rw = cfg?.path_rewrite;
  if (!rw) return p;
  if (rw.strip_prefix && p.startsWith(rw.strip_prefix)) p = p.slice(rw.strip_prefix.length) || '/';
  if (rw.add_prefix) p = rw.add_prefix.replace(/\/$/, '') + (p.startsWith('/') ? p : `/${p}`);
  return p;
}

// A curated provider has been checked route by route against its upstream's own
// docs and live hosts: the catalog path names a path on the *paid* host, so a row
// runs only when a free host serves the same path once its group prefix is
// removed. Anything else cannot run without a key and is retired rather than
// advertised.
// Code-owned data, read at import so every ingest applies the same curation. The
// image ships it in /app/seed and the entrypoint refreshes it into the volume; a
// missing copy must not stop the server from booting (the ingest then runs
// uncurated rather than not at all).
const CURATION = (() => {
  try {
    return JSON.parse(readFileSync(new URL('../data/providers.curation.json', import.meta.url), 'utf8')).providers;
  } catch {
    return {};
  }
})();

function curate(providerId, path) {
  const cur = CURATION[providerId];
  if (!cur) return null;
  for (const host of cur.hosts) {
    if (path !== host.strip && !path.startsWith(`${host.strip}/`)) continue;
    const rest = path.slice(host.strip.length) || '/';
    if (host.paths.includes(rest)) return { base_url: host.base_url, path: rest };
  }
  return { retired: true };
}

export function ingestCatalog(db, { path = 'data/catalog.json', verbose = false } = {}) {
  const rawCatalog = JSON.parse(readFileSync(path, 'utf8'));
  const catalog = describeCatalog(rawCatalog);
  const endpoints = catalog.endpoints || [];
  if (!endpoints.length) throw new Error(`${path} contains no endpoints`);

  const notes = [];
  const seen = new Set();
  let skipped = 0;

  const insProvider = db.prepare('insert into providers (id, name, description, url, docs_url, base_url, auth) values (?,?,?,?,?,?,?) on conflict(id) do update set name=excluded.name, description=excluded.description, docs_url=coalesce(excluded.docs_url, providers.docs_url), base_url=coalesce(excluded.base_url, providers.base_url), auth=coalesce(excluded.auth, providers.auth)');
  const insCategory = db.prepare('insert into categories (id, name, description) values (?,?,?) on conflict(id) do update set name=excluded.name');
  const insEndpoint = db.prepare(`
    insert into endpoints (id, provider_id, name, description, price_micros, category, tags, input_schema, handler, kind, spec, source, upstream_id, retired, price_type)
    values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    on conflict(id) do update set
      provider_id=excluded.provider_id, name=excluded.name, description=excluded.description,
      price_micros=excluded.price_micros, category=excluded.category, tags=excluded.tags,
      input_schema=excluded.input_schema, kind=excluded.kind, spec=excluded.spec,
      source=excluded.source, upstream_id=excluded.upstream_id,
      retired=excluded.retired, price_type=excluded.price_type`);

  const stats = { providers: 0, categories: 0, inserted: 0, skipped: 0, retired: 0, complete: catalog.complete !== false };

  tx(db, () => {
    // Assume every harvested row is stale; each row this run inserts un-retires
    // itself. Nothing is ever deleted: a run may reference the row, and run
    // history is financial history.
    db.prepare("update endpoints set retired = 1 where source = 'monid-odp'").run();

    for (const p of catalog.providers || []) {
      const cfg = PROVIDER_CONFIG[p.id] || null;
      // A curated provider with no free host cannot run. The upsert keeps an
      // earlier base_url/auth on conflict, so clear them explicitly or a
      // redeploy would keep calling it configured.
      const unfree = CURATION[p.id] && !CURATION[p.id].hosts.length;
      insProvider.run(
        p.id,
        p.name || p.id,
        // The harvest describes the paid upstream; a curated provider says what
        // it actually serves, or the catalog blurb advertises a Pro API we do not call.
        (CURATION[p.id]?.description || p.description || '').slice(0, 2000),
        cfg?.base_url || null,
        cfg?.docs_url || null,
        unfree ? null : cfg?.base_url || null,
        unfree || !cfg?.auth ? null : JSON.stringify(cfg.auth)
      );
      if (unfree) db.prepare('update providers set base_url = null, auth = null where id = ?').run(p.id);
      stats.providers += 1;
    }

    for (const c of catalog.categories || []) {
      insCategory.run(c.id, c.name || c.id, c.description || null);
      stats.categories += 1;
    }

    for (const e of endpoints) {
      if (!e.provider_id) { skipped += 1; continue; }
      const cfg = PROVIDER_CONFIG[e.provider_id] || null;
      const rawPath = e.path || null;
      const curated = rawPath ? curate(e.provider_id, rawPath) : null;
      const path = curated && !curated.retired ? curated.path : rawPath ? rewritePath(rawPath, cfg) : null;
      const base = path || e.name || e.upstream_id;
      let id = `${slug(e.provider_id)}--${slug(base)}`;
      if (seen.has(id)) { let n = 2; while (seen.has(`${id}_${n}`)) n += 1; id = `${id}_${n}`; }
      seen.add(id);

      const { schema, placement, flat, notes: n } = normalizeInput(e.input);
      notes.push(n);

      const method = (e.method || 'POST').toUpperCase();
      const spec = {
        method,
        path: path || '',
        // Spec-pinned host: a curated provider's free hosts are separate origins.
        ...(curated?.base_url ? { base_url: curated.base_url } : {}),
        query: flat ? (method === 'GET' ? Object.keys(schema.properties) : []) : placement.query,
        body: flat ? (method === 'GET' ? [] : Object.keys(schema.properties)) : placement.body,
        pathParams: flat ? [] : placement.path,
        header: flat ? [] : placement.header,
      };

      insEndpoint.run(
        id,
        e.provider_id,
        (e.name || e.upstream_id || id).slice(0, 300),
        (e.description || '').slice(0, 4000),
        // A curated row runs free or is retired; neither advertises the paid upstream price.
        curated ? 0 : Number.isFinite(e.price_micros) ? e.price_micros : 0,
        e.category || 'uncategorized',
        JSON.stringify(Array.isArray(e.tags) ? e.tags.slice(0, 12) : []),
        JSON.stringify(schema),
        'http',
        'http',
        JSON.stringify(spec),
        'monid-odp',
        e.upstream_id || null,
        curated?.retired ? 1 : 0,
        curated && !curated.retired ? 'fixed' : e.price_type || null
      );
      stats.inserted += 1;
    }

    stats.retired = db.prepare("select count(*) c from endpoints where source = 'monid-odp' and retired = 1").get().c;
    db.prepare("insert into meta (k, v) values ('catalog_complete', ?) on conflict(k) do update set v = excluded.v")
      .run(catalog.complete === false ? 'false' : 'true');
    db.prepare("insert into meta (k, v) values ('harvested_at', ?) on conflict(k) do update set v = excluded.v")
      .run(catalog.harvested_at || '');
  });

  stats.skipped = skipped;
  stats.schema_coverage = summarizeNotes(notes);
  stats.harvested_at = catalog.harvested_at || null;
  if (verbose) {
    const total = db.prepare('select count(*) c from endpoints').get().c;
    const http = db.prepare("select count(*) c from endpoints where kind = 'http'").get().c;
    stats.catalog_total = total;
    stats.connector_total = http;
  }
  return stats;
}

// Curated endpoints that are not in the harvested catalog, e.g. MobyRick.
// They are inserted with source 'local', which the re-harvest never retires.
// The file uses the same grouped input shape as data/catalog.json, plus an
// optional `query_map` when the public parameter name differs from the upstream.
export function ingestLocal(db, { path = 'data/catalog.local.json', verbose = false } = {}) {
  const rawCatalog = JSON.parse(readFileSync(path, 'utf8'));
  const catalog = describeCatalog(rawCatalog);
  const endpoints = catalog.endpoints || [];
  if (!endpoints.length) throw new Error(`${path} contains no endpoints`);

  const notes = [];
  const seen = new Set();
  let inserted = 0;

  const insProvider = db.prepare('insert into providers (id, name, description, url, docs_url, base_url, auth) values (?,?,?,?,?,?,?) on conflict(id) do update set name=excluded.name, description=excluded.description, url=coalesce(excluded.url, providers.url), docs_url=coalesce(excluded.docs_url, providers.docs_url), base_url=coalesce(excluded.base_url, providers.base_url), auth=coalesce(excluded.auth, providers.auth)');
  const insCategory = db.prepare('insert into categories (id, name, description) values (?,?,?) on conflict(id) do update set name=excluded.name');
  const insEndpoint = db.prepare(`
    insert into endpoints (id, provider_id, name, description, price_micros, category, tags, input_schema, handler, kind, spec, source, upstream_id, retired, price_type)
    values (?,?,?,?,?,?,?,?,?,?,?,?,?,0,?)
    on conflict(id) do update set
      provider_id=excluded.provider_id, name=excluded.name, description=excluded.description,
      price_micros=excluded.price_micros, category=excluded.category, tags=excluded.tags,
      input_schema=excluded.input_schema, handler=excluded.handler, kind=excluded.kind,
      spec=excluded.spec, source=excluded.source, upstream_id=excluded.upstream_id,
      retired=0, price_type=excluded.price_type`);

  tx(db, () => {
    for (const p of catalog.providers || []) {
      const cfg = PROVIDER_CONFIG[p.id] || null;
      insProvider.run(
        p.id,
        p.name || p.id,
        (p.description || '').slice(0, 2000),
        p.url || cfg?.base_url || null,
        cfg?.docs_url || p.docs_url || null,
        cfg?.base_url || null,
        cfg?.auth ? JSON.stringify(cfg.auth) : null
      );
    }

    for (const c of catalog.categories || []) {
      insCategory.run(c.id, c.name || c.id, c.description || null);
    }

    for (const e of endpoints) {
      if (!e.provider_id || !e.path) continue;
      const id = e.id || `${slug(e.provider_id)}--${slug(e.path)}`;
      if (seen.has(id)) throw new Error(`${path}: duplicate local endpoint id ${id}`);
      seen.add(id);

      const { schema, placement, flat, notes: n } = normalizeInput(e.input);
      notes.push(n);

      const method = (e.method || 'GET').toUpperCase();
      const spec = {
        method,
        path: e.path,
        query: flat ? (method === 'GET' ? Object.keys(schema.properties) : []) : placement.query,
        body: flat ? (method === 'GET' ? [] : Object.keys(schema.properties)) : placement.body,
        pathParams: flat ? [] : placement.path,
        header: flat ? [] : placement.header,
      };
      if (e.query_map && typeof e.query_map === 'object') spec.queryMap = e.query_map;

      insEndpoint.run(
        id,
        e.provider_id,
        (e.name || id).slice(0, 300),
        (e.description || '').slice(0, 4000),
        Number.isFinite(e.price_micros) ? e.price_micros : 0,
        e.category || 'uncategorized',
        JSON.stringify(Array.isArray(e.tags) ? e.tags.slice(0, 12) : []),
        JSON.stringify(schema),
        'http',
        'http',
        JSON.stringify(spec),
        'local',
        e.upstream_id || e.path,
        e.price_type || 'fixed'
      );
      inserted += 1;
    }
  });

  const stats = {
    providers: (catalog.providers || []).length,
    categories: (catalog.categories || []).length,
    inserted,
    schema_coverage: summarizeNotes(notes),
  };
  if (verbose) {
    stats.catalog_total = db.prepare('select count(*) c from endpoints').get().c;
    stats.connector_total = db.prepare("select count(*) c from endpoints where kind = 'http'").get().c;
  }
  return stats;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const db = openDb(process.env.OPENOID_DB || 'data/openoid.db');
  const out = ingestCatalog(db, { path: process.argv[2] || 'data/catalog.json', verbose: true });
  out.local = ingestLocal(db, { verbose: true });
  console.log(JSON.stringify(out, null, 2));
  db.close();
}
