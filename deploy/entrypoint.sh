#!/bin/sh
# Load the catalog the image ships with, then hand off to the app.
#
# The database lives on the openoid-data volume. The ingest is idempotent and
# never touches the native endpoints, so it runs on every boot: a new image's
# catalog (retirements, price and host changes) has to reach an existing volume,
# not only a fresh one. A failed ingest must not take the site down: serve what
# the volume already has.
set -eu

DB="${OPENOID_DB:-data/openoid.db}"
CATALOG="data/catalog.json"

mkdir -p "$(dirname "$DB")"

if [ -f "$CATALOG" ]; then
  echo "openoid: loading $CATALOG into $DB"
  node src/ingest.mjs "$CATALOG" || echo "openoid: ingest failed, serving the catalog already in $DB"
fi

exec node src/server.mjs
