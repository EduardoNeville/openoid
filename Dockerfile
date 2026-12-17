# Openoid needs only Node at runtime: no runtime dependencies. The docs site is
# a static Zudoku build, built here in a throwaway Node stage so only docs-site
# reaches the runtime image.
FROM node:24-bookworm-slim AS docs
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY src ./src
COPY tools/openapi.mjs ./tools/openapi.mjs
COPY pages ./pages
COPY blog ./blog
COPY changelog ./changelog
COPY zudoku.config.tsx ./
COPY deploy/docs-postbuild.mjs ./deploy/
RUN npm run docs:build

FROM node:24-bookworm-slim

WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8890 \
    OPENOID_DB=/app/data/openoid.db

COPY package.json ./
COPY src ./src
COPY public ./public
COPY data/catalog.json data/catalog.local.json data/providers.curation.json data/catalog.native.json data/catalog.keywords.json ./seed/
COPY --from=docs /app/dist ./docs-site
COPY deploy/entrypoint.sh /usr/local/bin/openoid-entrypoint

# The named volume mounted at /app/data inherits this ownership when it is first created.
RUN chmod 0755 /usr/local/bin/openoid-entrypoint \
    && mkdir -p /app/data \
    && chown -R node:node /app

USER node

EXPOSE 8890

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8890/').then((r) => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1))"]

ENTRYPOINT ["openoid-entrypoint"]
