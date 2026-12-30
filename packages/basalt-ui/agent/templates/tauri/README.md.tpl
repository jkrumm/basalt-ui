# Desktop shell (Tauri 3)

The frontend is the app beside this directory: the Vite dev server on port 5173 in dev, `dist/` in a build.

| Script | Runtime |
|-|-|
| `tauri:dev`, `tauri:build` | wry, the system web view (default) |
| `tauri:dev:cef`, `tauri:build:cef` | CEF, a bundled Chromium with JIT entitlements |

Needs Rust (rustup); CEF also needs `cmake` and `ninja`, and downloads Chromium on its first build.

## Checks

`AGENTS.md` holds the rules a browser test cannot see. `e2e/tauri.spec.ts` runs with the app's Playwright
tests; `bash src-tauri/memory-visits.sh` measures the real app's memory over route visits.

## Commands

__COMMANDS__

## Content security policy

A built app loads only its own files and the Tauri IPC. To allow an outside API, image host or font, add its
origin to that directive under `app.security.csp` in `tauri.conf.json`, for example
`"connect-src": "'self' ipc: http://ipc.localhost https://api.example.com"`. The Vite dev server is not
covered, so try a change in a build.

## Updates

The updater is built only when the config holds `plugins.updater`. Fill in both placeholders in
`tauri.release.conf.json`, add `--config src-tauri/tauri.release.conf.json` to the release build, and keep
signing (`bundle.createUpdaterArtifacts`, the private key) and publishing in your release job. With the
endpoint placeholder left in, the app does not start; with the key placeholder, every update is refused.

Before shipping, set your own `identifier` in `tauri.conf.json` and replace `icons/icon.png`.
Signing and notarizing are the app's own.
