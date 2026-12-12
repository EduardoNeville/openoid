/**
 * Apply description cleaning/generation to catalog.json and write catalog.described.json
 * Prints before/after stats.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { describeCatalog } from '../src/describe.mjs';

function stats(catalog) {
  const eps = catalog.endpoints || [];
  const providers = catalog.providers || [];

  let pathLikeNames = 0;
  let markdownLeak = 0;
  let boilerplate = 0;
  const descCounts = new Map();
  const lengths = [];

  for (const e of eps) {
    const name = e.name || '';
    const desc = e.description || '';

    if (name.startsWith('/') || name.includes('_')) pathLikeNames++;

    if (/###|\*\*|\|/.test(desc)) markdownLeak++;

    if (/###\s*(Purpose|Parameters|Return)/i.test(desc) ||
        /^(Returns? the|This endpoint)/i.test(desc.trim())) {
      boilerplate++;
    }

    const d = desc.toLowerCase().trim();
    descCounts.set(d, (descCounts.get(d) || 0) + 1);

    lengths.push(desc.length);
  }

  const duplicateGroups = [...descCounts.values()].filter(c => c > 1).length;
  const duplicateEndpoints = [...descCounts.values()].filter(c => c > 1).reduce((a, b) => a + b, 0);

  lengths.sort((a, b) => a - b);
  const p50 = lengths[Math.floor(lengths.length * 0.5)] || 0;
  const p90 = lengths[Math.floor(lengths.length * 0.9)] || 0;

  // Provider stats
  let shortProviderDesc = 0;
  for (const p of providers) {
    if ((p.description || '').length < 30) shortProviderDesc++;
  }

  return {
    totalEndpoints: eps.length,
    totalProviders: providers.length,
    pathLikeNames,
    markdownLeak,
    boilerplate,
    duplicateGroups,
    duplicateEndpoints,
    p50,
    p90,
    maxLen: lengths[lengths.length - 1] || 0,
    shortProviderDesc,
  };
}

function main() {
  const inputPath = 'data/catalog.json';
  const outputPath = 'data/catalog.described.json';

  console.log('Loading catalog...');
  const catalog = JSON.parse(readFileSync(inputPath, 'utf8'));

  console.log('\n=== BEFORE ===');
  const before = stats(catalog);
  console.table(before);

  console.log('\nProcessing...');
  const described = describeCatalog(catalog);

  console.log('\n=== AFTER ===');
  const after = stats(described);
  console.table(after);

  console.log('\n=== DELTA ===');
  const delta = (a, b) => `${a} -> ${b} (${b - a >= 0 ? '+' : ''}${b - a})`;
  console.table({
    pathLikeNames: delta(before.pathLikeNames, after.pathLikeNames),
    markdownLeak: delta(before.markdownLeak, after.markdownLeak),
    boilerplate: delta(before.boilerplate, after.boilerplate),
    duplicateGroups: delta(before.duplicateGroups, after.duplicateGroups),
    duplicateEndpoints: delta(before.duplicateEndpoints, after.duplicateEndpoints),
    p50: delta(before.p50, after.p50),
    p90: delta(before.p90, after.p90),
    maxLen: delta(before.maxLen, after.maxLen),
    shortProviderDesc: delta(before.shortProviderDesc, after.shortProviderDesc),
  });

  writeFileSync(outputPath, JSON.stringify(described, null, 2));
  console.log(`\nWritten to ${outputPath}`);
}

main();