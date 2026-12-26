#!/bin/sh
# Starts Quietpipe with the Node.js the installer fetched, or with the system's.
set -eu

self="$0"
while [ -L "$self" ]; do
  link="$(readlink "$self")"
  case "$link" in /*) self="$link" ;; *) self="$(dirname "$self")/$link" ;; esac
done
app="$(cd "$(dirname "$self")/.." && pwd)"

node="$app/../node/bin/node"
[ -x "$node" ] || node="$(command -v node)" || {
  echo "quietpipe: Node.js is missing. Run the installer again to get it" >&2
  exit 1
}
exec "$node" "$app/lib/main.mjs" "$@"
