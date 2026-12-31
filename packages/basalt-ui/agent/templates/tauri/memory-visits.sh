#!/usr/bin/env bash
# Memory over route visits in the real app: a debug build walks its routes 30 times (APP_TOUR, see
# src/lib.rs) and this reads `footprint` of the app and its WebKit processes after visit 5 and after
# visit 30. Fails above LIMIT_MIB (100) of growth. Needs a logged-in Mac: it opens a window, so no CI step.
set -euo pipefail

limit="${LIMIT_MIB:-100}"
app="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$app"
# The Tauri CLI of this app, also where a workspace hoists it.
dir="$app"
while [[ "$dir" != / ]]; do
  PATH="$PATH:$dir/node_modules/.bin"
  dir="$(dirname "$dir")"
done
export PATH="$HOME/.cargo/bin:$PATH"

# The dev identity, so it runs beside an open release app.
tauri build --debug --no-bundle --config src-tauri/tauri.dev.conf.json
name="$(sed -n 's/^name = "\(.*\)"$/\1/p' src-tauri/Cargo.toml | head -1)"
target="$(cargo metadata --manifest-path src-tauri/Cargo.toml --format-version 1 --no-deps |
  sed -n 's/.*"target_directory":"\([^"]*\)".*/\1/p')"

webkit() { pgrep -f '/com\.apple\.WebKit\.' | sort || true; }
# macOS holds one process responsible for an app and for the WebKit processes it starts, which keeps out
# the ones another app (Safari, Mail) starts during the run.
responsible() {
  python3 -c 'import ctypes, sys
f = ctypes.CDLL(None).responsibility_get_pid_responsible_for_pid
for a in sys.argv[1:]: print(a, f(int(a)))' "$@"
}
before="$(webkit)"
log="$(mktemp)"
# 9>&-: a caller's descriptor 9 (the scaffold check's lock) would outlive this script with the app, so the app gets none.
APP_TOUR=30 "$target/debug/$name" >"$log" 2>&1 9>&- &
pid=$!
# `wait` takes the shell's "Terminated" line with it.
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; rm -f "$log"' EXIT

# Waits for the tour to report the visit, then prints the footprint in bytes.
measure() {
  local tries=0
  until grep -q "^tour: visit $1\$" "$log"; do
    if ! kill -0 "$pid" 2>/dev/null || ((tries++ > 180)); then
      echo "memory-visits: the app never reached visit $1:" >&2
      cat "$log" >&2
      exit 1
    fi
    sleep 1
  done
  # A walk that stayed where it was reads as no growth.
  if grep "changed no route" "$log" >&2; then
    echo "memory-visits: the tour did not walk the routes" >&2
    exit 1
  fi
  local args=(-p "$pid") other mine new
  # Its WebKit processes are launchd's children, not its own: the new ones that share its responsible process.
  mine="$(responsible "$pid" | cut -d' ' -f2)"
  new="$(comm -13 <(echo "$before") <(webkit))"
  for other in $(responsible $new | awk -v mine="$mine" '$2 == mine { print $1 }'); do args+=(-p "$other"); done
  if ((${#args[@]} == 2)); then
    echo "memory-visits: no WebKit process of the app found (is this a logged-in Mac?)" >&2
    exit 1
  fi
  footprint -f bytes --noCategories "${args[@]}" |
    awk '/^Summary Footprint:/ { total = $3 } END { if (total == "") exit 1; print total }'
}

first="$(measure 5)"
last="$(measure 30)"
awk -v first="$first" -v last="$last" -v limit="$limit" 'BEGIN {
  mib = 1048576
  printf "memory-visits: %.1f MiB after visit 5, %.1f MiB after visit 30 (limit +%d MiB)\n", first / mib, last / mib, limit
  exit (last - first > limit * mib) ? 1 : 0
}'
