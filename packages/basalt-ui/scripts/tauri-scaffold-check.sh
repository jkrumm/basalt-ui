#!/usr/bin/env bash
# Scaffolds `init --profile app --tauri` into a temp dir against the built package, installs and builds
# the frontend (generate_context! needs dist/ and the icon), then `cargo clippy`s and `cargo test`s one runtime.
# Needs Rust; cef needs cmake and ninja and downloads Chromium once. Usage: tauri-scaffold-check.sh <wry|cef>
set -euo pipefail

runtime="${1:-}"
case "$runtime" in
  wry | cef) ;;
  *) echo "usage: tauri-scaffold-check.sh <wry|cef>" >&2; exit 2 ;;
esac
export PATH="$HOME/.cargo/bin:$PATH"
command -v cargo >/dev/null || { echo "tauri-scaffold-check: cargo not found (install rustup)" >&2; exit 1; }

pkg="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
# Kept between runs: a cold dependency build takes minutes and the CEF download is large.
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-${TMPDIR:-/tmp}/basalt-tauri-check/$runtime}"
export CEF_PATH="${CEF_PATH:-$HOME/Library/Caches/tauri-cef}"

(cd "$pkg" && bun run build >/dev/null)
(cd "$pkg" && bun pm pack --destination "$work" >/dev/null)
tgz="$(ls "$work"/basalt-ui-*.tgz)"

app="$work/app"
mkdir -p "$app/src"
cd "$app"
git init -q
printf '{ "name": "scaffold-check", "private": true, "type": "module", "scripts": { "dev": "vite", "build": "vite build" } }\n' >package.json
printf '<!doctype html>\n<html lang="en"><head><meta charset="UTF-8" /><title>check</title></head>\n<body><div id="root"></div><script type="module" src="/src/main.ts"></script></body></html>\n' >index.html
printf "import { defineConfig } from 'vite'\n\nexport default defineConfig({})\n" >vite.config.ts
printf "document.getElementById('root')!.textContent = 'check'\n" >src/main.ts

bun add "$tgz" >/dev/null
bun x basalt-ui init --profile app --root src --tauri --no-install
bun add --dev vite @tauri-apps/cli@3.0.0-alpha.7 >/dev/null
# The frontend here is a stub: the build under test is Vite's, not the app's.
bun x vite build --config vite.config.ts >/dev/null

flags=()
[[ "$runtime" == cef ]] && flags=(--no-default-features --features cef)
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets ${flags[@]+"${flags[@]}"} -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml ${flags[@]+"${flags[@]}"}
# The release overlay must compile too: its `plugins` values reach generate_context!.
TAURI_CONFIG="$(cat src-tauri/tauri.release.conf.json)" \
  cargo check --manifest-path src-tauri/Cargo.toml ${flags[@]+"${flags[@]}"}
echo "tauri-scaffold-check: $runtime ok"
