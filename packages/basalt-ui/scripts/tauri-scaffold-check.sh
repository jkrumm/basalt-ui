#!/usr/bin/env bash
# Scaffolds `init --profile app --tauri` into a temp dir against the built package, adds a second route
# with a dialog and builds the frontend (generate_context! needs dist/ and the icon), then writes the crate's lockfile
# once and runs `cargo fmt --check`, `clippy` and `test` for one runtime, both `--locked`, and `basalt-rust check`
# (not under --workspace: there the root owns those files). wry also bundles the app ad-hoc signed and runs `basalt-mac-release verify` on it, runs the seeded desktop spec (Chromium), a window check (size and place
# restored the same on three starts) and memory-visits.sh, which open the app's window: a logged-in Mac. A second scaffold without --native, the default starter, gets
# the rustfmt check, clippy and the Rust tests: with no command of its own, only permissions/default.toml closes
# it, so its refusal test fails once that file goes. Needs Rust; cef needs cmake and ninja and downloads
# Chromium once. KEEP=1 keeps the scaffold and prints its path.
# The --native scaffold also shows that a command renamed in Rust fails tsc, and each scaffold's cargo test that its
# src/lib/bindings.ts is current (the full and the empty set of agent/templates/tauri/bindings/).
# Usage: tauri-scaffold-check.sh <wry|cef> [--workspace|--headless|--window]
# --headless runs everything that opens no window (the whole check bar the window check and memory-visits.sh), so it may
# run in the factory's sandbox on another Mac; --window builds the scaffold and runs those two alone, on a logged-in Mac.
# TAURI_LOCK_WAIT_S (600) bounds the wait for another run's lock: exit 75, which is no test failure, names the holders.
# --workspace scaffolds the app in apps/desktop of a Cargo and Bun workspace, then checks that cargo metadata
# lists the crate there and that "tauri build --no-bundle" leaves its binary in the workspace's target/.
set -euo pipefail

runtime="${1:-}"
case "$runtime" in
  wry | cef) ;;
  *) echo "usage: tauri-scaffold-check.sh <wry|cef> [--workspace|--headless|--window]" >&2; exit 2 ;;
esac
shape=""
part=all
case "${2:-}" in
  '') ;;
  --workspace) shape="$2" ;;
  --headless) part=headless ;;
  --window) part=window ;;
  *) echo "usage: tauri-scaffold-check.sh <wry|cef> [--workspace|--headless|--window]" >&2; exit 2 ;;
esac
# A factory step off its caller's host (natively on another Mac, in a sandbox) has a fresh HOME and TMPDIR for each run
# and writes no /tmp: what is kept between runs, the cargo registry and the Playwright browsers included, goes into the
# project's cache there.
kept_root="${TMPDIR:-/tmp}"
lock=/tmp/basalt-tauri-check.lock
limit_gib=5
if [[ -n "${FACTORY_STEP_CWD:-}" && -n "${XDG_CACHE_HOME:-}" ]]; then
  kept_root="$XDG_CACHE_HOME"
  lock="$XDG_CACHE_HOME/basalt-tauri-check.lock"
  # The factory empties that whole cache over 5 GiB, the registries and browsers with it: the target leaves them room.
  limit_gib=3
  export CARGO_HOME="$XDG_CACHE_HOME/cargo" PLAYWRIGHT_BROWSERS_PATH="$XDG_CACHE_HOME/playwright"
  # The sandbox refuses the cache xcrun keeps, and the cc shim then finds no SDK headers: a crate with C code (ring) fails.
  if [[ "$(uname -s)" == Darwin ]]; then
    sdk="$(xcrun --show-sdk-path)"
    export SDKROOT="$sdk"
  fi
fi
export PATH="$HOME/.cargo/bin:$PATH"
command -v cargo >/dev/null || { echo "tauri-scaffold-check: cargo not found (install rustup)" >&2; exit 1; }

pkg="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# A template, or macOS's mktemp ignores TMPDIR.
work="$(mktemp -d "${TMPDIR:-/tmp}/basalt-tauri.XXXXXX")"
if [[ -n "${KEEP:-}" ]]; then echo "tauri-scaffold-check: keeping $work"; else trap 'rm -rf "$work"' EXIT; fi
# Kept between runs: a cold dependency build takes minutes and the CEF download is large.
kept="$kept_root/basalt-tauri-check/$runtime"
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$kept}"
# Nothing here is debugged and only the generated crate changes between runs: debuginfo and incremental state are most of
# what a kept target weighs.
export CARGO_INCREMENTAL=0 CARGO_PROFILE_DEV_DEBUG=0
# Memory: a cold build compiles objc2-app-kit, about 1.5 GiB in one rustc, and the run has a 2 GiB budget: four jobs put
# more large crates beside it (2.5 GiB). Set outright, because a factory lead's shell carries CARGO_BUILD_JOBS=4.
export CARGO_BUILD_JOBS=2
# `tauri build` (memory-visits.sh) sets the config's minimum macOS. Set for the cargo calls too, or cargo takes the
# variable as changed there and builds the macOS crates a second time.
[[ "$runtime" == wry ]] && export MACOSX_DEPLOYMENT_TARGET=10.13
export CEF_PATH="${CEF_PATH:-$HOME/Library/Caches/tauri-cef}"

(cd "$pkg" && bun run build >/dev/null)
(cd "$pkg" && bun pm pack --destination "$work" >/dev/null)
tgz="$(ls "$work"/basalt-ui-*.tgz)"

root="$work/app"
app="$root"
if [[ "$shape" == --workspace ]]; then
  root="$work/ws"
  app="$root/apps/desktop"
  mkdir -p "$root/apps"
  echo '{"name":"desk","private":true,"workspaces":["apps/*"]}' >"$root/package.json"
  printf '[workspace]\nmembers = []\nresolver = "3"\n' >"$root/Cargo.toml"
fi
# What a user starts from: create-vite's React template, then `init`.
cd "$(dirname "$app")"
bunx create-vite@9 "$(basename "$app")" --template react-ts --no-interactive >/dev/null
(cd "$root" && git init -q)
cd "$app"

(cd "$root" && bun install >/dev/null)
bun add "$tgz" >/dev/null
# Exit 1 is doctor's: the peers it wants are added next.
bun x basalt-ui init --profile app --root src --tauri --native share,keychain,quicklook >"$work/init.log" 2>&1 || true
[[ -d src-tauri && -f src/routes/_app.tsx ]] || { cat "$work/init.log" >&2; exit 1; }
bun add react@^19.3.0 react-dom@^19.3.0 >/dev/null
bun add --dev @tauri-apps/cli@3.0.0-alpha.7 @playwright/test @axe-core/playwright >/dev/null

# The starter is one empty page: a second route with a dialog gives the checks something to walk and open.
mkdir -p src/routes/_app
cat >src/routes/_app/settings.tsx <<'TSX'
import { createFileRoute } from '@tanstack/react-router'
import { Page, PageBar } from 'basalt-ui/page'
import { Button } from 'basalt-ui/ui/button'
import { Dialog, DialogContent, DialogTrigger } from 'basalt-ui/ui/dialog'

export const Route = createFileRoute('/_app/settings')({
  component: Settings,
})

function Settings() {
  return (
    <Page>
      <PageBar title="Settings" />
      <Dialog>
        <DialogTrigger render={<Button>About</Button>} />
        <DialogContent title="About this app">Version 1</DialogContent>
      </Dialog>
    </Page>
  )
}
TSX
sed -i '' "s|link: linkOptions({ to: '/' }) }|&, { id: 'settings', label: 'Settings', link: linkOptions({ to: '/settings' }) }|" src/lib/nav.tsx
grep -q "to: '/settings'" src/lib/nav.tsx
# init wrote the first route tree before the settings route existed, and this starter's vite config has no router plugin
# to rewrite it: a second init writes the tree with the route (its doctor exits 1 here too, as above).
bun x basalt-ui init --profile app --root src --tauri --native share,keychain,quicklook >"$work/init-routes.log" 2>&1 || true
grep -q "/_app/settings" src/routeTree.gen.ts
# A page file that calls a command through the generated bindings.
cat >src/native-probe.ts <<'TS'
import { commands } from './lib/bindings'
import { call } from './lib/native'

export const token = () => call(() => commands.keychainGet('token'))
TS
# Writes dist/, which generate_context! needs with the icon.
bun x vite build >/dev/null
bun x tsc -b

# One run at a time on a host, from the first cargo call to the end: all runs share the target dir, the crate name and the
# app's single-instance socket. The lock goes with fd 9 when the script ends. The wait is bounded: a holder that never ends
# would hold every run, so exit 75 names the holders instead. A child that can outlive this script closes fd 9 (`9>&-`).
exec 9>"$lock"
# Each process with the lock file open, except this script: pid, age and command.
lock_holders() {
  local listing pid
  listing="$(lsof -t "$lock")" || { echo "  lsof could not list the holders of $lock"; return 0; }
  for pid in $listing; do
    [[ "$pid" == "$$" ]] && continue
    echo "  pid $pid, age $(ps -o etime= -p "$pid" | xargs), $(ps -o command= -p "$pid")"
  done
}
lock_wait_s="${TAURI_LOCK_WAIT_S:-600}"
lock_status=0
lockf -s -t 0 9 || lock_status=$?
if ((lock_status != 0)); then
  [[ $lock_status -eq 75 ]] || { echo "tauri-scaffold-check: lockf could not take $lock (exit $lock_status)" >&2; exit 1; }
  echo "tauri-scaffold-check: waiting up to ${lock_wait_s}s for another run to end; the lock is held by:" >&2
  lock_holders >&2
  lock_status=0
  lockf -s -t "$lock_wait_s" 9 || lock_status=$?
  if ((lock_status != 0)); then
    [[ $lock_status -eq 75 ]] || { echo "tauri-scaffold-check: lockf could not take $lock (exit $lock_status)" >&2; exit 1; }
    echo "tauri-scaffold-check: no test failure: $lock stayed locked for ${lock_wait_s}s; the lock is held by:" >&2
    lock_holders >&2
    exit 75
  fi
fi

# A run that waited wrote its scaffold before the other one built, and every scaffold's crate has the same fingerprint:
# cargo would take that build as fresh. Drop the app crate's artifacts; the dependencies stay. `init` names the crate
# after the app's directory (`desktop` with --workspace).
name="$(awk -F'"' '/^name = /{print $2; exit}' src-tauri/Cargo.toml)"
cargo clean --quiet --manifest-path src-tauri/Cargo.toml -p "$name"

# A new dependency or toolchain version leaves its artifacts beside the old ones: a kept directory over the limit is
# cleared when the run ends, and the next one builds cold. A CARGO_TARGET_DIR of the caller's is never touched.
finish() {
  if [[ -d "$kept" ]] && (($(du -sk "$kept" | cut -f1) > limit_gib * 1024 * 1024)); then
    echo "tauri-scaffold-check: clearing $kept, over ${limit_gib} GiB" >&2
    rm -rf "$kept"
  fi
  if [[ -z "${KEEP:-}" ]]; then rm -rf "$work"; fi
}
trap finish EXIT

# The window keeps its size and place: one start moves and sizes it, three later ones report what was restored,
# which must be the same each time. Opens the window four times, on a debug build that loads dist/ like a release
# one (memory-visits.sh after it finds that build fresh).
window_check() {
  local id name target state
  id="$(sed -n 's/.*"identifier": *"\([^"]*\)".*/\1/p' src-tauri/tauri.dev.conf.json)"
  name="$(sed -n 's/^name = "\(.*\)"$/\1/p' src-tauri/Cargo.toml | head -1)"
  target="${CARGO_TARGET_DIR}/debug/$name"
  bun x tauri build --debug --no-bundle --config src-tauri/tauri.dev.conf.json
  # What an earlier run of this check saved.
  state="$HOME/Library/Application Support/$id/.window-state.json"
  rm -f "$state"
  local set_line line run
  set_line="$(window_run set)"
  echo "$set_line"
  for run in 1 2 3; do
    line="$(window_run report)"
    echo "$line (report $run)"
    if [[ "$line" != "$set_line" ]]; then
      echo "tauri-scaffold-check: report $run differs from what was set: $set_line" >&2
      exit 1
    fi
  done
}

# One start of the app with APP_WINDOW_CHECK=$1: prints its "window-check:" line, and fails unless the page
# loaded (a blocked navigation would still show the window, at the timeout).
window_run() {
  local log="$work/window-$1.log" pid waited=0 status=0
  APP_WINDOW_CHECK="$1" "$target" >"$log" 2>&1 9>&- &
  pid=$!
  while kill -0 "$pid" 2>/dev/null; do
    if ((waited++ > 30)); then
      kill "$pid"
      echo "tauri-scaffold-check: the app did not quit on APP_WINDOW_CHECK=$1:" >&2
      cat "$log" >&2
      exit 1
    fi
    sleep 1
  done
  wait "$pid" || status=$?
  if ((status != 0)) || ! grep -q "window: shown, page loaded" "$log" || ! grep "^window-check: [0-9]" "$log"; then
    echo "tauri-scaffold-check: APP_WINDOW_CHECK=$1 failed (exit $status):" >&2
    cat "$log" >&2
    exit 1
  fi
}

# The basalt-config release init names in its todo, and the one that checks the templates.
rust_standard="$(cd "$pkg" && bun -e "import { RUST_STANDARD } from './src/cli/init/tauri.ts'; console.log(RUST_STANDARD)")"

flags=()
[[ "$runtime" == cef ]] && flags=(--no-default-features --features cef)
# The crate of the scaffold in the current directory. It is rustfmt-clean as it ships: a template that drifts
# from rustfmt fails here.
# cargo runs in src-tauri/: it finds rust-toolchain.toml and .cargo/config.toml from the working directory, not from
# the manifest. The lock is written once, and nothing after it may change it.
lock_crate() { (cd src-tauri && cargo generate-lockfile); }
check_crate() {
  (
    cd src-tauri
    cargo fmt -- --check
    cargo clippy --locked --all-targets ${flags[@]+"${flags[@]}"} -- -D warnings
    cargo test --locked ${flags[@]+"${flags[@]}"}
  )
  # A workspace above the app holds its own copy of the standard; init writes none there.
  if [[ -z "$shape" ]]; then
    (cd src-tauri && bunx --package "$rust_standard" basalt-rust check)
  fi
}
# A command renamed in Rust fails the page's typecheck once the bindings are written again. It runs before
# check_crate, and the sources go back with a new mtime, so cargo builds them again.
check_rename() {
  local kept_src="$work/before-rename" out
  mkdir "$kept_src"
  cp -R src-tauri/src src-tauri/build.rs src-tauri/capabilities src/lib/bindings.ts "$kept_src/"
  sed -i '' 's/keychain_get/keychain_read/g' src-tauri/src/keychain.rs src-tauri/src/lib.rs src-tauri/build.rs
  sed -i '' 's/allow-keychain-get/allow-keychain-read/' src-tauri/capabilities/default.json
  (cd src-tauri && UPDATE_BINDINGS=1 cargo test --locked --lib ${flags[@]+"${flags[@]}"} bindings)
  grep -q "keychainRead" src/lib/bindings.ts
  if out="$(bun x tsc -b 2>&1)"; then
    echo "tauri-scaffold-check: tsc passed although keychain_get is keychain_read now" >&2
    exit 1
  fi
  if ! grep "keychainGet" <<<"$out"; then
    echo "tauri-scaffold-check: tsc failed for another reason:" >&2
    echo "$out" >&2
    exit 1
  fi
  cp "$kept_src"/src/* src-tauri/src/
  cp "$kept_src/build.rs" src-tauri/build.rs
  cp "$kept_src"/capabilities/* src-tauri/capabilities/
  cp "$kept_src/bindings.ts" src/lib/bindings.ts
  bun x tsc -b
  echo "tauri-scaffold-check: a renamed command fails tsc"
}
if [[ "$part" != window ]]; then
  lock_crate
  check_rename
  check_crate
  # The release overlay must compile too: its `plugins` values reach generate_context!.
  (cd src-tauri && TAURI_CONFIG="$(cat tauri.release.conf.json)" \
    cargo check --locked ${flags[@]+"${flags[@]}"})
fi
if [[ "$shape" == --workspace ]]; then
  meta="$(cargo metadata --no-deps --format-version 1 --manifest-path "$root/Cargo.toml")"
  grep -q "\"name\":\"$name\"" <<<"$meta" || { echo "tauri-scaffold-check: cargo metadata in $root does not list $name" >&2; exit 1; }
  (unset CARGO_TARGET_DIR; bun x tauri build --debug --no-bundle)
  [[ -x "$root/target/debug/$name" ]] || { echo "tauri-scaffold-check: no binary at $root/target/debug/$name" >&2; exit 1; }
fi
# The release config names a bundle that the release tool reads: an ad-hoc signed debug build of it verifies.
if [[ "$runtime" == wry && "$part" != window ]]; then
  APPLE_SIGNING_IDENTITY=- bun x tauri build --debug --bundles app --config src-tauri/tauri.release.conf.json
  sed "s|\"app\": \".*/release/bundle/|\"app\": \"$CARGO_TARGET_DIR/debug/bundle/|" src-tauri/mac-release.json >src-tauri/mac-release.check.json
  bun x basalt-mac-release verify --config src-tauri/mac-release.check.json
  [[ -x "$CARGO_TARGET_DIR/debug/bundle/macos/$name.app/Contents/MacOS/$name" ]] ||
    { echo "tauri-scaffold-check: the bundle holds no Contents/MacOS/$name, which mac-release.json expects" >&2; exit 1; }
  rm src-tauri/mac-release.check.json
  bun x playwright install chromium >/dev/null
  bun x playwright test e2e/tauri.spec.ts 9>&-
  # The screen-state lab: one state, then every state into lab/out/ (the browser is installed above).
  make state S=home 9>&-
  make ui-states 9>&-
fi
if [[ "$runtime" == wry && "$part" != headless ]]; then
  window_check 9>&-
  bash src-tauri/memory-visits.sh 9>&-
fi

# The default starter, last: it has the same crate name, so its build takes over the binary in the target dir.
# A copy of the first app (frontend built) whose shell `init` writes again without --native.
# Not with --workspace: that app's node_modules are hoisted to the workspace root, so a copy of it has none.
if [[ -z "$shape" && "$part" != window ]]; then
  started=$SECONDS
  cp -R "$app" "$work/default"
  cd "$work/default"
  rm -rf src-tauri
  bun x basalt-ui init --profile app --root src --tauri >"$work/init-default.log" 2>&1 || true
  [[ -f src-tauri/Cargo.toml ]] || { cat "$work/init-default.log" >&2; exit 1; }
  # The probe calls a command the default shell does not have; its bindings have to typecheck on their own.
  rm src/native-probe.ts
  bun x tsc -b
  lock_crate
  check_crate
  echo "tauri-scaffold-check: default starter ok, $((SECONDS - started)) s"
fi
echo "tauri-scaffold-check: $runtime ${part} ok"
