#!/bin/sh
# Seed the harvested catalog on first boot, then hand off to the app.
#
# The database lives on the openoid-data volume. If it is missing, empty, or
# has no live harvested endpoints (for example after an interrupted first
# boot), load data/catalog.json before starting the server. The ingest is
# idempotent and never touches the native endpoints.
set -eu

DB="${OPENOID_DB:-data/openoid.db}"
CATALOG="data/catalog.json"

# The MCP directory is code, not state: refresh the volume copy on every boot.
# rm first so a root-owned file from an earlier docker cp cannot block the copy.
SEED_DIR="$(dirname "$DB")"
mkdir -p "$SEED_DIR"
rm -f "$SEED_DIR/mcp-servers.json"
cp seed/mcp-servers.json "$SEED_DIR/mcp-servers.json"

harvested=0
if [ -f "$DB" ]; then
  harvested="$(node --input-type=module -e '
import { DatabaseSync } from "node:sqlite";
let db;
try {
  db = new DatabaseSync(process.argv[1]);
  const row = db.prepare("select count(*) as n from endpoints where source = ? and coalesce(retired, 0) = 0").get("monid-odp");
  process.stdout.write(String(row?.n ?? 0));
} catch {
  process.stdout.write("0");
} finally {
  try { db?.close(); } catch {}
}
' "$DB" 2>/dev/null || true)"
  case "$harvested" in
    ''|*[!0-9]*) harvested=0 ;;
  esac
fi

if [ "$harvested" -eq 0 ]; then
  echo "openoid: no harvested endpoints in $DB, loading $CATALOG"
  node src/ingest.mjs "$CATALOG"
fi

exec node src/server.mjs
