#!/bin/sh
# Prune old local Openoid images after a successful deploy. Keeps the newest
# OPENOID_KEEP_IMAGES sha-* tags plus the deployed tag, the previous tag recorded
# for rollback, and :latest. Only sha-* tags are candidates; dangling layers are
# pruned separately without -a so unrelated host images are untouched.
set -eu

repo="ghcr.io/eduardoneville/openoid"
keep="${OPENOID_KEEP_IMAGES:-5}"

case "$keep" in
  ''|*[!0-9]*)
    echo "OPENOID_KEEP_IMAGES must be an integer >= 2 (got '$keep')" >&2
    exit 1
    ;;
esac
if [ "$keep" -lt 2 ]; then
  echo "OPENOID_KEEP_IMAGES must be >= 2 so rollback can keep a previous image (got $keep)" >&2
  exit 1
fi

current="${repo}:${OPENOID_TAG:?OPENOID_TAG is required}"
previous="${PREVIOUS_IMAGE:-}"

newest="$(docker image ls --format '{{.CreatedAt}}|{{.Repository}}:{{.Tag}}' \
  --filter "reference=${repo}:sha-*" | sort -r | cut -d'|' -f2- | head -n "$keep")"
protected="$(printf '%s\n%s\n%s\n' "$current" "$previous" "${repo}:latest" | grep -v '^$' || true)"
keep_list="$(printf '%s\n%s\n' "$protected" "$newest" | grep -v '^$' | sort -u)"

tags="$(docker image ls --format '{{.Repository}}:{{.Tag}}' \
  --filter "reference=${repo}:sha-*")"
for tag in $tags; do
  if printf '%s\n' "$keep_list" | grep -Fxq "$tag"; then
    echo "keep $tag"
  else
    echo "prune $tag"
    docker rmi "$tag" || echo "warning: could not remove $tag (in use or shared layers)"
  fi
done

docker image prune -f
