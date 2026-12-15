// Canonical origins. Never derived from the Host header: behind the tunnel that
// prints the proxy's own address into the docs, canonical links and sitemap.
// A typo in the env must not take the request path down: both feed new URL().
const origin = (raw, fallback) => {
  try { return new URL(raw).origin; } catch { return fallback; }
};

export const PUBLIC_ORIGIN = origin(
  process.env.OPENOID_PUBLIC_ORIGIN || 'https://openoid.eduardoneville.com',
  'https://openoid.eduardoneville.com',
);

export const GATEWAY_ORIGIN = origin(
  process.env.OPENOID_GATEWAY_PUBLIC_ORIGIN || 'https://gateway.openoid.eduardoneville.com',
  'https://gateway.openoid.eduardoneville.com',
);
