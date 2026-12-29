# Desktop shell (Tauri 3)

The frontend is the app beside this directory: the Vite dev server on port 5173 in dev, `dist/` in a build.

| Script | Runtime |
|-|-|
| `tauri:dev`, `tauri:build` | wry, the system web view (default) |
| `tauri:dev:cef`, `tauri:build:cef` | CEF, a bundled Chromium with JIT entitlements |

Needs Rust (rustup); CEF also needs `cmake` and `ninja`, and downloads Chromium on its first build.

Before shipping, set your own `identifier` in `tauri.conf.json` and replace `icons/icon.png`.
Signing, notarizing and update feeds are the app's own.
