#!/usr/bin/env bash
# release:mac: build, sign, notarize, verify and pack the Mac app with basalt-mac-release, whose header names the
# credentials. It publishes nothing. After a stop, run it again: a submitted app is not built or signed again.
set -euo pipefail
cd "$(dirname "$0")/.."
config=src-tauri/mac-release.json
release=src-tauri/tauri.release.conf.json
fail() { echo "release:mac: $*" >&2; exit 1; }

if grep -q '<your-' "$release"; then fail "fill in the placeholders in $release"; fi
command -v jq >/dev/null || fail "jq is required"
command -v basalt-mac-release >/dev/null || fail "no basalt-mac-release: add basalt-config ^2.3.0 as a dev dependency"
app="$(jq -er .app "$config")"
[[ "$app" == /* ]] || app="$PWD/src-tauri/$app"

if [[ "${1:-}" == --built || "${1:-}" == --submitted ]]; then
  [[ "$1" == --submitted ]] || basalt-mac-release sign --config "$config"
  basalt-mac-release notarize --config "$config"
  basalt-mac-release verify --release --config "$config"
  basalt-mac-release pack --config "$config"
  # Done: the next run builds again.
  rm -f "$app.notary.json"
  exit 0
fi

target="${app%/release/bundle/macos/*}"
[[ "$target" != "$app" ]] || fail "app in $config must lie in <target>/release/bundle/macos/"
version="$(jq -ers '.[0] * .[1] | .version' src-tauri/tauri.conf.json "$release")"
[[ "$version" != *.json ]] || version="$(jq -er .version "src-tauri/$version")"
built() { plutil -extract CFBundleShortVersionString raw -o - "$app/Contents/Info.plist"; }

# The stored submission is for exactly these bytes, of the version the config names.
submitted() {
  local hash
  [[ -f "$app.notary.json" && "$(built)" == "$version" ]] || return 1
  hash="$(codesign -dvvv "$app" 2>&1 | sed -n 's/^CDHash=//p')" && [[ -n "$hash" ]] &&
    jq -e --arg hash "$hash" '.codeHash == $hash' "$app.notary.json" >/dev/null
}

TAURI_CLI="$(command -v tauri)" || fail "no tauri on PATH: run this as the release:mac script"
export TAURI_CLI
if submitted; then
  step=--submitted
  echo "release:mac: going on with the submitted app; delete $app.notary.json to build again" >&2
else
  step=--built
  rm -f "$app.notary.json"
  CARGO_TARGET_DIR="$target" "$TAURI_CLI" build --bundles app --config "$release"
  [[ "$(built)" == "$version" ]] || fail "$app is version $(built), not the $version just built"
fi
exec basalt-apple-slot bash src-tauri/mac-release.sh "$step"
