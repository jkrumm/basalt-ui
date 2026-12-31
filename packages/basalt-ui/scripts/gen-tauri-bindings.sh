#!/usr/bin/env bash
# Writes agent/templates/tauri/bindings/, one bindings.ts per --native set: what `init --tauri` seeds and the
# scaffolded crate's own test compares with its commands. Run it after a command's signature, a --native name or
# the tauri-specta pin changes. Needs Rust and a Mac (the commands are macOS only).
set -euo pipefail

export PATH="$HOME/.cargo/bin:$PATH"
pkg="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
# The scaffold check's target dir and lock: the same dependencies, and one crate name.
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-${TMPDIR:-/tmp}/basalt-tauri-check/wry}"
export CARGO_INCREMENTAL=0 CARGO_PROFILE_DEV_DEBUG=0 CARGO_BUILD_JOBS=2 MACOSX_DEPLOYMENT_TARGET=10.13
exec 9>/tmp/basalt-tauri-check.lock
lockf -s -t "${TAURI_LOCK_WAIT_S:-600}" 9

(cd "$pkg" && bun run build >/dev/null)
out="$pkg/agent/templates/tauri/bindings"
mkdir -p "$out"
sets=(none keychain quicklook share keychain-quicklook keychain-share quicklook-share keychain-quicklook-share)
# init copies the file of its set, so each has to exist before its first run.
for set in "${sets[@]}"; do touch "$out/$set.ts.tpl"; done

for set in "${sets[@]}"; do
  app="$work/$set"
  mkdir -p "$app/src" "$app/dist"
  cd "$app"
  git init -q
  echo '{"name":"app","scripts":{}}' >package.json
  touch bun.lock
  echo 'export default {}' >vite.config.ts
  echo '<!doctype html>' >dist/index.html
  native=()
  [[ "$set" == none ]] || native=(--native "${set//-/,}")
  bun "$pkg/bin/basalt-ui.mjs" init --profile app --root src --tauri ${native[@]+"${native[@]}"} --no-install >"$work/init.log" 2>&1 || true
  [[ -f src-tauri/Cargo.toml ]] || { cat "$work/init.log" >&2; exit 1; }
  # Every set is the crate `app`: its own artifacts would pass for this one's.
  cargo clean --quiet --manifest-path src-tauri/Cargo.toml -p app
  UPDATE_BINDINGS=1 cargo test --quiet --manifest-path src-tauri/Cargo.toml --lib bindings
  cp src/lib/bindings.ts "$out/$set.ts.tpl"
done
echo "gen-tauri-bindings: wrote ${#sets[@]} files to $out"
