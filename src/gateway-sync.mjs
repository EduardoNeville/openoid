// Pull the gateway's hosted registry into the catalog as kind='hosted' rows.
// The gateway is the data plane: its registry is the truth for those rows, and
// every row it drops is retired, never deleted, because runs reference it.
import { tx, nowIso } from './db.mjs';

export async function syncGateway(db, {
  url = process.env.OPENOID_GATEWAY_URL || 'http://gateway:8892',
  fetchImpl = fetch,
  timeoutMs = 3000,
} = {}) {
  let registry;
  try {
    const res = await fetchImpl(`${url.replace(/\/$/, '')}/registry.json`, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: 'application/json' },
    });
    if (!res.ok) return { ok: false, skipped: true, reason: `http ${res.status}` };
    registry = await res.json();
  } catch (err) {
    return { ok: false, skipped: true, reason: err?.message || String(err) };
  }
  if (!registry || !Array.isArray(registry.providers) || !Array.isArray(registry.endpoints)) {
    return { ok: false, skipped: true, reason: 'invalid registry shape' };
  }

  try {
    const out = tx(db, () => {
      db.prepare("update endpoints set retired = 1 where source = 'gateway'").run();

      const insProvider = db.prepare(`
        insert into providers (id, name, description, url, docs_url)
        values (?,?,?,?,?)
        on conflict(id) do update set
          name=excluded.name,
          description=excluded.description,
          url=coalesce(excluded.url, providers.url),
          docs_url=coalesce(excluded.docs_url, providers.docs_url)`);
      const providerIds = new Set();
      let providers = 0;
      for (const p of registry.providers) {
        if (!p?.id) continue;
        insProvider.run(String(p.id), p.name || String(p.id), (p.description || '').slice(0, 2000), p.url || null, p.docs_url || null);
        providerIds.add(String(p.id));
        providers += 1;
      }

      const insEndpoint = db.prepare(`
        insert into endpoints (id, provider_id, name, description, price_micros, category, tags, input_schema, handler, kind, spec, source, price_type, retired)
        values (?,?,?,?,0,?,?,?,'gateway','hosted',NULL,'gateway','fixed',0)
        on conflict(id) do update set
          provider_id=excluded.provider_id,
          name=excluded.name,
          description=excluded.description,
          price_micros=excluded.price_micros,
          category=excluded.category,
          tags=excluded.tags,
          input_schema=excluded.input_schema,
          handler=excluded.handler,
          kind=excluded.kind,
          spec=excluded.spec,
          source=excluded.source,
          price_type=excluded.price_type,
          retired=excluded.retired`);
      let endpoints = 0;
      for (const e of registry.endpoints) {
        if (!e?.id || !e.provider || !providerIds.has(String(e.provider))) continue;
        insEndpoint.run(
          String(e.id),
          String(e.provider),
          String(e.name || e.id).slice(0, 300),
          String(e.description || '').slice(0, 4000),
          e.category || 'uncategorized',
          JSON.stringify(Array.isArray(e.tags) ? e.tags : []),
          JSON.stringify(e.input_schema && typeof e.input_schema === 'object' ? e.input_schema : {})
        );
        endpoints += 1;
      }

      db.prepare(`insert or ignore into categories (id, name, description)
        select distinct category, replace(category, '-', ' '), null from endpoints
        where source = 'gateway' and category is not null and category <> ''`).run();
      db.prepare("insert into meta (k, v) values ('gateway_synced_at', ?) on conflict(k) do update set v = excluded.v")
        .run(nowIso());
      return { ok: true, providers, endpoints };
    });
    return out;
  } catch (err) {
    return { ok: false, skipped: true, reason: err?.message || String(err) };
  }
}
