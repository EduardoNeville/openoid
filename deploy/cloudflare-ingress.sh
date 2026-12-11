#!/bin/sh
# Add exactly one hostname to the deepblue-flux Cloudflare tunnel ingress.
# Runs inside a throwaway root container with the host config directory at /work:
#   docker run --rm -u 0:0 -v /home/eduardoneville/deepblue-flux:/work \
#     -v "$PWD/deploy:/scripts:ro" alpine:3.21 \
#     sh /scripts/cloudflare-ingress.sh openoid.eduardoneville.com
#
# The edit is idempotent and only inserts a two-line block before the
# http_status:404 catch-all. Every other entry is copied through untouched.
set -eu

HOSTNAME_TO_ADD="${1:?usage: cloudflare-ingress.sh <hostname>}"
CONFIG_DIR="${CONFIG_DIR:-/work/cloudflared}"
CONFIG="$CONFIG_DIR/config.yml"
BACKUP="$CONFIG.bak"
MARKER="$CONFIG_DIR/.openoid-ingress.pending"

[ -f "$CONFIG" ] || { echo "missing $CONFIG" >&2; exit 1; }

if grep -Fq "hostname: $HOSTNAME_TO_ADD" "$CONFIG"; then
  rm -f "$MARKER"
  echo "ingress for $HOSTNAME_TO_ADD already present; nothing to do"
  exit 0
fi

MODE="$(stat -c '%a' "$CONFIG")"
cp -p "$CONFIG" "$BACKUP"

if ! awk -v host="$HOSTNAME_TO_ADD" '
  /^[[:space:]]*- service: http_status:404/ && !inserted {
    print "  # Openoid"
    print "  - hostname: " host
    print "    service: http://traefik:80"
    print ""
    inserted = 1
  }
  { print }
  END { if (!inserted) exit 3 }
' "$CONFIG" > "$CONFIG.tmp"; then
  rm -f "$CONFIG.tmp"
  echo "catch-all http_status:404 entry not found; $CONFIG left unchanged" >&2
  exit 1
fi

mv "$CONFIG.tmp" "$CONFIG"
chmod "$MODE" "$CONFIG"
: > "$MARKER"
chown 1000:1000 "$CONFIG" "$BACKUP" "$MARKER"
echo "added $HOSTNAME_TO_ADD to $CONFIG"
