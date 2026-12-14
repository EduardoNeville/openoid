// The 10 catalog groups and their subjects, in order, from docs/design/research/20-taxonomy.md.
export const GROUPS = [
  { id: 'web-scraping', name: 'Web Scraping & Browser', subjects: ['scrapers', 'browser-automation', 'web'] },
  { id: 'social', name: 'Social Platforms', subjects: ['douyin', 'instagram', 'reddit', 'facebook', 'bilibili', 'kuaishou', 'pinterest', 'pipixia', 'lemon8', 'bluesky', 'social-media', 'cosmos', 'hackernews', 'link-in-bio', 'rumble', 'apple-music', 'kwai', 'kick', 'nextdoor'] },
  { id: 'company-people', name: 'Company, People & Jobs', subjects: ['company-enrichment', 'lead-generation', 'company-reviews', 'funding-data', 'compensation', 'address-verification', 'company-news', 'demographics', 'jobs'] },
  { id: 'commerce', name: 'Commerce & Marketplaces', subjects: ['ecommerce', 'amazon', 'ebay', 'aliexpress', '1688', 'alibaba-com', 'autozone', 'cvs'] },
  { id: 'travel-maps-auto', name: 'Travel, Maps & Cars', subjects: ['hotels', 'maps', 'flights', 'car-rentals', 'geo', 'weather', 'automotive'] },
  { id: 'finance-crypto', name: 'Finance & Crypto', subjects: ['crypto', 'equities', 'finance'] },
  { id: 'media-ai', name: 'Media & Gen-AI', subjects: ['ai', '3d-generation', 'news', 'agents'] },
  { id: 'search-ads-research', name: 'Search, Ads & Research', subjects: ['search', 'ai-search', 'image-search', 'app-stores', 'academic-search', 'academic-papers', 'reference', 'patents', 'seo', 'ads'] },
  { id: 'agent-comms', name: 'Agent & Communication', subjects: ['agentic-messaging', 'agentic-email', 'agentic-phone', 'phone', 'email'] },
  { id: 'data-dev', name: 'Data & Developer Tools', subjects: ['data', 'uncategorized', 'compute', 'dev', 'infrastructure', 'debug'] },
];

const GROUP_OF = new Map();
for (const group of GROUPS) {
  for (const id of group.subjects) GROUP_OF.set(id, group);
}

// The group that owns a subject id, or null when no group claims it.
export function groupOf(subjectId) {
  return GROUP_OF.get(subjectId) ?? null;
}

// Groups annotated with live counts from GET /public/v1/categories; a subject missing from the data keeps its place with 0 and missing: true.
export function withCounts(categories, groups = GROUPS) {
  const byId = new Map(categories.map((category) => [category.id, category]));
  return groups.map((group) => {
    const subjects = group.subjects.map((id) => {
      const category = byId.get(id);
      if (!category) return { id, name: id, endpoint_count: 0, from_micros: null, missing: true };
      return {
        id,
        name: category.name,
        endpoint_count: category.endpoint_count,
        from_micros: category.from_micros ?? null,
      };
    });
    const floors = subjects.map((s) => s.from_micros).filter((n) => typeof n === 'number' && n > 0);
    return {
      ...group,
      endpoint_count: subjects.reduce((sum, s) => sum + s.endpoint_count, 0),
      subject_count: subjects.length,
      from_micros: floors.length ? Math.min(...floors) : null,
      subjects,
    };
  });
}

// withCounts() ordered by endpoint_count descending.
export function byCount(categories) {
  return withCounts(categories).sort((a, b) => b.endpoint_count - a.endpoint_count);
}
