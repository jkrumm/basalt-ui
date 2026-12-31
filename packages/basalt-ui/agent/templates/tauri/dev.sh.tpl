#!/usr/bin/env bash
# `tauri dev` as its own app (tauri.dev.conf.json), so it runs beside the installed one. APP_DEV_PORT
# (default 5173) moves the dev server; any other port also gets its own identifier, so two checkouts run
# side by side. Extra arguments go to the Tauri CLI.
set -euo pipefail

port="${APP_DEV_PORT:-5173}"
[[ "$port" =~ ^[0-9]+$ ]] || { echo "dev: APP_DEV_PORT is not a port: $port" >&2; exit 2; }
app="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$app"
# The Tauri CLI of this app, also where a workspace hoists it.
dir="$app"
while [[ "$dir" != / ]]; do
  PATH="$PATH:$dir/node_modules/.bin"
  dir="$(dirname "$dir")"
done
export PATH="$HOME/.cargo/bin:$PATH"

identifier=""
if [[ "$port" != 5173 ]]; then
  base="$(sed -n 's/.*"identifier": *"\([^"]*\)".*/\1/p' src-tauri/tauri.dev.conf.json)"
  [[ -n "$base" ]] || { echo "dev: src-tauri/tauri.dev.conf.json names no identifier" >&2; exit 1; }
  identifier="\"identifier\":\"$base.$port\","
fi

exec tauri dev --config src-tauri/tauri.dev.conf.json \
  --config "{$identifier\"build\":{\"devUrl\":\"http://localhost:$port\",\"beforeDevCommand\":\"__RUN_DEV__ --port $port --strictPort\"}}" \
  "$@"
