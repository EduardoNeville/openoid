# Openoid needs only Node: no build step and no runtime dependencies.
FROM node:24-bookworm-slim

WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8890 \
    OPENOID_DB=/app/data/openoid.db

COPY package.json ./
COPY src ./src
COPY public ./public
COPY data/catalog.json ./data/catalog.json
COPY data/catalog.local.json ./data/catalog.local.json
# /app/data is a named volume, so an image copy there would be shadowed after
# first boot; the entrypoint refreshes the volume copy from this seed instead.
COPY data/mcp-servers.json ./seed/mcp-servers.json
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
