#!/bin/sh
# Starts Quietpipe with the Node.js that came with it.
set -eu

self="$0"
while [ -L "$self" ]; do
  link="$(readlink "$self")"
  case "$link" in /*) self="$link" ;; *) self="$(dirname "$self")/$link" ;; esac
done
app="$(cd "$(dirname "$self")" && pwd)"
exec "$app/node" "$app/lib/main.mjs" "$@"
