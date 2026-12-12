import fs from 'fs';

const catalog = JSON.parse(fs.readFileSync('data/catalog.json', 'utf-8'));
const providers = catalog.providers || [];
const endpoints = catalog.endpoints || [];

function normalizeText(text) {
  if (!text) return '';
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

function isPathLikeName(name) {
  if (!name) return false;
  if (name.startsWith('/') || name.startsWith(':')) return true;
  if (!name.includes(' ') && (name.match(/\//g) || []).length >= 2) return true;
  return false;
}

function isPathLikeDescription(desc) {
  if (!desc) return false;
  const trimmed = desc.trim();
  if (trimmed.startsWith('/')) return true;
  if (trimmed.startsWith('GET ') || trimmed.startsWith('POST ') || trimmed.startsWith('PUT ') || trimmed.startsWith('DELETE ') || trimmed.startsWith('PATCH ')) return true;
  // Just a path (no spaces, starts with /, at least one more /)
  if (!trimmed.includes(' ') && trimmed.startsWith('/') && trimmed.includes('/', 1)) return true;
  return false;
}

function getLengthStats(descriptions) {
  const lengths = descriptions.map(d => (d || '').length).filter(l => l > 0);
  if (lengths.length === 0) return { min: 0, p50: 0, p90: 0, max: 0, under60: 0, between60_160: 0, over160: 0 };
  lengths.sort((a, b) => a - b);
  const p50 = lengths[Math.floor(lengths.length * 0.5)];
  const p90 = lengths[Math.floor(lengths.length * 0.9)];
  const under60 = lengths.filter(l => l < 60).length;
  const between60_160 = lengths.filter(l => l >= 60 && l <= 160).length;
  const over160 = lengths.filter(l => l > 160).length;
  return { min: lengths[0], p50, p90, max: lengths[lengths.length - 1], under60, between60_160, over160 };
}

function findDuplicateGroups(items, keyFn) {
  const groups = new Map();
  for (const item of items) {
    const key = normalizeText(keyFn(item));
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const dupGroups = Array.from(groups.entries())
    .filter(([_, items]) => items.length > 1)
    .sort((a, b) => b[1].length - a[1].length);
  const totalRows = dupGroups.reduce((sum, [_, items]) => sum + items.length, 0);
  return {
    groupCount: dupGroups.length,
    totalRows,
    largestGroups: dupGroups.slice(0, 10).map(([text, items]) => ({
      text: text.slice(0, 200),
      count: items.length,
      ids: items.map(i => i.id || i.upstream_id).slice(0, 5)
    }))
  };
}

// 1. Empty or near-empty descriptions (<30 chars)
const emptyProviders = providers.filter(p => !p.description || p.description.trim().length < 30);
const emptyEndpoints = endpoints.filter(e => !e.description || e.description.trim().length < 30);

// 2. Path-like names
const pathLikeNames = endpoints.filter(e => isPathLikeName(e.name));
const worstPathNames = pathLikeNames.slice(0, 20).map(e => ({
  upstream_id: e.upstream_id,
  provider_id: e.provider_id,
  name: e.name
}));

// 3. Path-like descriptions
const pathLikeDescs = endpoints.filter(e => isPathLikeDescription(e.description));

// 4. Duplicate descriptions
const providerDupes = findDuplicateGroups(providers, p => p.description);
const endpointDupes = findDuplicateGroups(endpoints, e => e.description);

// 5. Templated boilerplate
const boilerplatePatterns = [
  { pattern: /### Purpose/i, name: '### Purpose' },
  { pattern: /### Parameters/i, name: '### Parameters' },
  { pattern: /### Return/i, name: '### Return' },
  { pattern: /Returns the/i, name: 'Returns the' },
  { pattern: /This endpoint/i, name: 'This endpoint' },
  { pattern: /:\s*$/, name: 'ends with colon' }
];
const boilerplateCounts = {};
for (const { pattern, name } of boilerplatePatterns) {
  boilerplateCounts[name] = endpoints.filter(e => e.description && pattern.test(e.description)).length;
}

// 6. Length distribution
const providerLengths = getLengthStats(providers.map(p => p.description));
const endpointLengths = getLengthStats(endpoints.map(e => e.description));

// 7. Markdown leakage
const markdownLeakage = endpoints.filter(e => e.description && /[#*|\[{]/.test(e.description)).length;
const providerMarkdownLeakage = providers.filter(p => p.description && /[#*|\[{]/.test(p.description)).length;

// 8. Name quality score per provider
const providerEndpoints = new Map();
for (const e of endpoints) {
  if (!providerEndpoints.has(e.provider_id)) providerEndpoints.set(e.provider_id, []);
  providerEndpoints.get(e.provider_id).push(e);
}

const providerNameQuality = [];
for (const provider of providers) {
  const eps = providerEndpoints.get(provider.id) || [];
  if (eps.length === 0) continue;
  const goodNames = eps.filter(e => !isPathLikeName(e.name)).length;
  const pct = (goodNames / eps.length) * 100;
  const badExamples = eps.filter(e => isPathLikeName(e.name)).slice(0, 3).map(e => e.name);
  providerNameQuality.push({
    provider_id: provider.id,
    provider_name: provider.name,
    total_endpoints: eps.length,
    good_names: goodNames,
    quality_pct: Math.round(pct * 10) / 10,
    bad_examples: badExamples
  });
}
providerNameQuality.sort((a, b) => a.quality_pct - b.quality_pct);

const result = {
  catalog_summary: {
    total_providers: providers.length,
    total_endpoints: endpoints.length
  },
  empty_descriptions: {
    providers: { count: emptyProviders.length, ids: emptyProviders.map(p => p.id) },
    endpoints: { count: emptyEndpoints.length, ids: emptyEndpoints.map(e => e.upstream_id).slice(0, 50) }
  },
  path_like_names: {
    count: pathLikeNames.length,
    percent: Math.round((pathLikeNames.length / endpoints.length) * 1000) / 10,
    worst_20: worstPathNames
  },
  path_like_descriptions: {
    count: pathLikeDescs.length,
    percent: Math.round((pathLikeDescs.length / endpoints.length) * 1000) / 10
  },
  duplicate_descriptions: {
    providers: providerDupes,
    endpoints: endpointDupes
  },
  templated_boilerplate: boilerplateCounts,
  length_distribution: {
    providers: providerLengths,
    endpoints: endpointLengths
  },
  markdown_leakage: {
    providers: providerMarkdownLeakage,
    endpoints: markdownLeakage
  },
  name_quality_by_provider: providerNameQuality
};

fs.writeFileSync('data/description-audit.json', JSON.stringify(result, null, 2));

// Generate markdown report
const totalEndpoints = endpoints.length;
const totalProviders = providers.length;

const mdLines = [];
mdLines.push('# Description Audit Report');
mdLines.push('');
mdLines.push(`Catalog: ${totalProviders} providers, ${totalEndpoints} endpoints`);
mdLines.push('');

mdLines.push('## Metric Summary');
mdLines.push('');
mdLines.push('| Metric | Count | % of Catalog |');
mdLines.push('|--------|-------|--------------|');
mdLines.push(`| Empty provider descriptions (<30 chars) | ${result.empty_descriptions.providers.count} | ${Math.round((result.empty_descriptions.providers.count / totalProviders) * 1000) / 10}% |`);
mdLines.push(`| Empty endpoint descriptions (<30 chars) | ${result.empty_descriptions.endpoints.count} | ${Math.round((result.empty_descriptions.endpoints.count / totalEndpoints) * 1000) / 10}% |`);
mdLines.push(`| Path-like endpoint names | ${result.path_like_names.count} | ${result.path_like_names.percent}% |`);
mdLines.push(`| Path-like endpoint descriptions | ${result.path_like_descriptions.count} | ${result.path_like_descriptions.percent}% |`);
mdLines.push(`| Duplicate provider description groups | ${result.duplicate_descriptions.providers.groupCount} | ${Math.round((result.duplicate_descriptions.providers.totalRows / totalProviders) * 1000) / 10}% of providers |`);
mdLines.push(`| Duplicate endpoint description groups | ${result.duplicate_descriptions.endpoints.groupCount} | ${Math.round((result.duplicate_descriptions.endpoints.totalRows / totalEndpoints) * 1000) / 10}% of endpoints |`);
for (const [pattern, count] of Object.entries(result.templated_boilerplate)) {
  mdLines.push(`| Boilerplate: ${pattern} | ${count} | ${Math.round((count / totalEndpoints) * 1000) / 10}% |`);
}
mdLines.push(`| Endpoints with markdown leakage | ${result.markdown_leakage.endpoints} | ${Math.round((result.markdown_leakage.endpoints / totalEndpoints) * 1000) / 10}% |`);
mdLines.push(`| Providers with markdown leakage | ${result.markdown_leakage.providers} | ${Math.round((result.markdown_leakage.providers / totalProviders) * 1000) / 10}% |`);
mdLines.push('');

mdLines.push('## Length Distribution (Endpoints)');
mdLines.push('');
mdLines.push('| Stat | Chars |');
mdLines.push('|------|-------|');
mdLines.push(`| Min | ${result.length_distribution.endpoints.min} |`);
mdLines.push(`| p50 | ${result.length_distribution.endpoints.p50} |`);
mdLines.push(`| p90 | ${result.length_distribution.endpoints.p90} |`);
mdLines.push(`| Max | ${result.length_distribution.endpoints.max} |`);
mdLines.push(`| Under 60 chars | ${result.length_distribution.endpoints.under60} (${Math.round((result.length_distribution.endpoints.under60 / totalEndpoints) * 1000) / 10}%) |`);
mdLines.push(`| 60–160 chars | ${result.length_distribution.endpoints.between60_160} (${Math.round((result.length_distribution.endpoints.between60_160 / totalEndpoints) * 1000) / 10}%) |`);
mdLines.push(`| Over 160 chars | ${result.length_distribution.endpoints.over160} (${Math.round((result.length_distribution.endpoints.over160 / totalEndpoints) * 1000) / 10}%) |`);
mdLines.push('');

mdLines.push('## Worst 5 Providers by Name Quality');
mdLines.push('');
mdLines.push('| Provider | Endpoints | Quality % | Bad Name Examples |');
mdLines.push('|----------|-----------|-----------|-------------------|');
for (const p of providerNameQuality.slice(0, 5)) {
  mdLines.push(`| ${p.provider_name} (${p.provider_id}) | ${p.total_endpoints} | ${p.quality_pct}% | ${p.bad_examples.join(', ')} |`);
}
mdLines.push('');

mdLines.push('## What a Fix Must Do');
mdLines.push('');
mdLines.push('1. **Derive human names from method+path**: Replace path-like names (e.g., `/api/v1/youtube/web/get_video_info`) with concise verb+noun labels (e.g., `Get YouTube Video Info`). Strip leading `/`, split by `/`, take last 2–3 segments, convert kebab/snake to Title Case, prefix with HTTP verb.');
mdLines.push('2. **Replace boilerplate with schema-driven summaries**: For descriptions matching `### Purpose`, `### Parameters`, `### Return`, `Returns the`, `This endpoint`, or ending in `:`, generate a one-sentence summary from the input schema: "`{verb} {resource}` — {required params} → {primary return fields}".');
mdLines.push('3. **Deduplicate descriptions**: For each normalized description group, keep one canonical version; append distinguishing context (e.g., "v2", "with proxy", "search by keyword") from path/tags to siblings.');
mdLines.push('4. **Strip markdown leakage**: Remove `###`, `**`, `|`, `[`, `]` from descriptions; keep plain text. Convert structured sections to sentences.');
mdLines.push('5. **Enrich short descriptions**: For descriptions <60 chars, expand using method, path, required parameters, and return type hints from the input schema.');

fs.writeFileSync('docs/data/description-audit.md', mdLines.join('\n'));

// Print summary to stdout
console.log('=== Description Audit Summary ===');
console.log(`Providers: ${totalProviders}, Endpoints: ${totalEndpoints}`);
console.log(`Empty provider descriptions: ${result.empty_descriptions.providers.count}`);
console.log(`Empty endpoint descriptions: ${result.empty_descriptions.endpoints.count}`);
console.log(`Path-like names: ${result.path_like_names.count} (${result.path_like_names.percent}%)`);
console.log(`Path-like descriptions: ${result.path_like_descriptions.count} (${result.path_like_descriptions.percent}%)`);
console.log(`Duplicate provider desc groups: ${result.duplicate_descriptions.providers.groupCount} (${result.duplicate_descriptions.providers.totalRows} rows)`);
console.log(`Duplicate endpoint desc groups: ${result.duplicate_descriptions.endpoints.groupCount} (${result.duplicate_descriptions.endpoints.totalRows} rows)`);
for (const [pattern, count] of Object.entries(result.templated_boilerplate)) {
  console.log(`Boilerplate "${pattern}": ${count}`);
}
console.log(`Endpoint markdown leakage: ${result.markdown_leakage.endpoints}`);
console.log(`Provider markdown leakage: ${result.markdown_leakage.providers}`);
console.log(`Endpoint length: min=${result.length_distribution.endpoints.min}, p50=${result.length_distribution.endpoints.p50}, p90=${result.length_distribution.endpoints.p90}, max=${result.length_distribution.endpoints.max}`);
console.log(`  Under 60: ${result.length_distribution.endpoints.under60}, 60-160: ${result.length_distribution.endpoints.between60_160}, Over 160: ${result.length_distribution.endpoints.over160}`);
console.log('Worst 5 providers by name quality:');
for (const p of providerNameQuality.slice(0, 5)) {
  console.log(`  ${p.provider_name}: ${p.quality_pct}% (${p.total_endpoints} endpoints)`);
}
console.log('Output written to data/description-audit.json and docs/data/description-audit.md');