// Attach the price model (fixed / metered / starting_at / quote) to catalog.json.
// The harvester stores one amount per endpoint; the raw detail records still hold
// price.type, and a metered price is per unit, not per call.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const catalogPath = process.argv[2] || 'data/catalog.json';
const detailsPath = process.argv[3] || 'data/harvest/details.jsonl';

if (!existsSync(detailsPath)) {
  console.error(`no detail records at ${detailsPath}; cannot derive price types`);
  process.exit(1);
}

const priceType = new Map();
for (const line of readFileSync(detailsPath, 'utf8').split('\n')) {
  if (!line.trim()) continue;
  let rec;
  try { rec = JSON.parse(line); } catch { continue; }
  const id = rec.id ?? rec.upstream_id;
  const type = rec.price?.type ?? rec.attributes?.price?.type;
  if (id) priceType.set(id, String(type || 'fixed').toLowerCase().replace(/-/g, '_'));
}

const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));
const counts = {};
let unmatched = 0;
for (const e of catalog.endpoints) {
  const found = priceType.get(e.upstream_id);
  // Never overwrite a known type with the default: this script may be run once
  // per detail file, and each pass only knows its own records.
  if (found) e.price_type = found;
  else { e.price_type = e.price_type || 'fixed'; unmatched += 1; }
  counts[e.price_type] = (counts[e.price_type] || 0) + 1;
}

writeFileSync(catalogPath, JSON.stringify(catalog));
console.log(JSON.stringify({ file: catalogPath, endpoints: catalog.endpoints.length, price_types: counts, unmatched }, null, 1));
