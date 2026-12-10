// Merge a second catalog file (e.g. data/catalog-gap.json) into data/catalog.json.
// Union by upstream_id: the base file wins on conflicts, gap rows are appended.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const [basePath = 'data/catalog.json', addPath = 'data/catalog-gap.json'] = process.argv.slice(2);
if (!existsSync(addPath)) {
  console.error(`nothing to merge at ${addPath}`);
  process.exit(1);
}

const base = JSON.parse(readFileSync(basePath, 'utf8'));
const add = JSON.parse(readFileSync(addPath, 'utf8'));

const byUpstream = new Map(base.endpoints.map((e) => [e.upstream_id || e.id, e]));
let added = 0;
for (const e of add.endpoints || []) {
  const key = e.upstream_id || e.id;
  if (byUpstream.has(key)) continue;
  byUpstream.set(key, e);
  added += 1;
}

const providers = new Map((base.providers || []).map((p) => [p.id, p]));
for (const p of add.providers || []) if (!providers.has(p.id)) providers.set(p.id, p);

const categories = new Map((base.categories || []).map((c) => [c.id, c]));
for (const c of add.categories || []) if (!categories.has(c.id)) categories.set(c.id, c);

const merged = {
  ...base,
  harvested_at: new Date().toISOString(),
  merged_from: [basePath, addPath],
  endpoints: [...byUpstream.values()],
  providers: [...providers.values()],
  categories: [...categories.values()],
};
// Coverage is met when unique upstream ids reach what the upstream advertises.
const target = add.covers_upstream_total || base.covers_upstream_total || 4422;
merged.covers_upstream_total = target;
merged.complete = merged.endpoints.length >= target;

writeFileSync(basePath, JSON.stringify(merged));
console.log(JSON.stringify({ added, total: merged.endpoints.length, target, complete: merged.complete, providers: merged.providers.length, categories: merged.categories.length }, null, 1));
