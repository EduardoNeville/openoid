#!/bin/sh
# Refresh the catalog this image ships with, load it, then hand off to the app.
#
# The database and its catalog files live on the openoid-data volume, and /app/data
# is that volume: a file present only in a newer image never reaches a volume that
# already exists. So the image keeps its copy under /app/seed and this script copies
# it in on every boot, otherwise a new image's retirements, prices and curated hosts
# would ship and change nothing. The ingest is idempotent and never touches the
# native endpoints; a failed ingest must not take the site down.
set -eu

DB="${OPENOID_DB:-data/openoid.db}"
SEED="${OPENOID_SEED:-/app/seed}"
CATALOG="data/catalog.json"

mkdir -p "$(dirname "$DB")"

for f in catalog.json catalog.local.json providers.curation.json catalog.native.json catalog.keywords.json; do
  [ -f "$SEED/$f" ] && cp -f "$SEED/$f" "data/$f" 2>/dev/null \
    || echo "openoid: cannot refresh data/$f from $SEED"
done

if [ -f "$CATALOG" ]; then
  echo "openoid: loading $CATALOG into $DB"
  node src/ingest.mjs "$CATALOG" || {
    echo "openoid: ingest failed, serving the catalog already in $DB"
    # An empty database and a failed ingest leave nothing to serve.
    [ -s "$DB" ] || exit 1
  }
fi

exec node src/server.mjs
