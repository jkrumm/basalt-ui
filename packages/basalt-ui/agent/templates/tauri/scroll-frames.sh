#!/usr/bin/env bash
# Frames of a photo grid and its stage in the real app: a debug build (APP_FRAMES, see src/lib.rs) goes to
# the route, flings the grid for 20 s, opens a photo and sends 50 arrow-right keys. It reads the page's own
# frames, not the presented ones. Fails on a gap over 50 ms, more than one over 29 ms, 2 % or more blank
# cells, or a key-to-picture p95 over 2 frames. APP_STALL=40 stalls the page once a second, so it must fail.
# Needs an unlocked Mac: it opens a window, so no CI step.
# Usage: scroll-frames.sh [route=/]
set -euo pipefail

route="${1:-/}"
console="$(ioreg -n Root -d1 2>/dev/null || true)"
if [[ "${SCROLL_FRAMES_LOCKED:-}" == 1 ]] || grep -q '"IOConsoleLocked" = Yes' <<<"$console"; then
  echo "scroll-frames: skipped: console locked"
  exit 0
fi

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

log="$(mktemp)"
# 9>&-: a caller's descriptor 9 would outlive this script with the app, so the app gets none.
APP_FRAMES="$route" "$target/debug/$name" >"$log" 2>&1 9>&- &
pid=$!
# `wait` takes the shell's "Terminated" line with it.
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; rm -f "$log"' EXIT

tries=0
until grep -q '^frames: ' "$log"; do
  # A process that ended may have written its line after the look above.
  if { ! kill -0 "$pid" 2>/dev/null && ! grep -q '^frames: ' "$log"; } || ((tries++ > 90)); then
    echo "scroll-frames: the app printed no frames line:" >&2
    cat "$log" >&2
    exit 1
  fi
  sleep 1
done
line="$(grep -m1 '^frames: ' "$log")"
echo "$line"

python3 -I -c 'import json, sys
f = json.loads(sys.argv[1])
if "error" in f:
    sys.exit("scroll-frames: " + f["error"])
over = [
    text
    for failed, text in (
        (f["longestGapMs"] > 50, "a gap of %s ms (limit 50)" % f["longestGapMs"]),
        (f["gapsOver29"] > 1, "%s gaps over 29 ms (limit 1)" % f["gapsOver29"]),
        (f["blankShare"] >= 0.02, "%.1f %% blank cells (limit under 2 %%)" % (f["blankShare"] * 100)),
        (f["keyToPictureP95Frames"] > 2, "key-to-picture p95 %s frames (limit 2)" % f["keyToPictureP95Frames"]),
    )
    if failed
]
if over:
    sys.exit("scroll-frames: failed: " + ", ".join(over))
print("scroll-frames: ok")' "${line#frames: }"
