# Desktop shell (Tauri 3)

The frontend is the app beside this directory: the Vite dev server on port 5173 in dev, `dist/` in a build.
The app is `src/lib.rs`; `src/main.rs` is its desktop entry.

| Script                             | Runtime                                       |
| ---------------------------------- | --------------------------------------------- |
| `tauri:dev`, `tauri:build`         | wry, the system web view (default)            |
| `tauri:dev:cef`, `tauri:build:cef` | CEF, a bundled Chromium with JIT entitlements |

## Dev beside the installed app

A dev run is its own app and runs next to the installed one. `tauri:dev` runs `dev.sh`, which applies
`tauri.dev.conf.json`: the identifier ends in `.dev` and the product name in "Dev".

For a second checkout, set `APP_DEV_PORT=5174` (default 5173). The dev server moves there and the identifier
gains the port.

Needs Rust (rustup); CEF also needs `cmake` and `ninja`, and downloads Chromium on its first build.

## Window and log

`src/window.rs` keeps the window hidden until the page has loaded (3 s at most), on the system theme's canvas color, and restores the size and place it was closed with. The window navigates only to the app's own pages, so open an outside link in the browser instead; on macOS, the page's header is the title bar (`AppShell chrome` in `src/routes/_app.tsx`).

The app's and its plugins' `log` lines, panics included, go to stdout and to the app's log directory (`src/log.rs`).

## Menu

To add a command to the menu bar, name its id under a menu in `src/desktop.ts`, which builds the bar from
`src/commands.ts` via `src/native-menu.ts`. A picked item runs by the same rule as its chord.

## Checks

The `basalt-tauri` rule, which `basalt-ui sync` keeps current, holds what a browser test cannot see. `e2e/tauri.spec.ts` runs with the app's Playwright
tests; `bash src-tauri/memory-visits.sh` measures the real app's memory over route visits.
`bash src-tauri/scroll-frames.sh /<route>` measures the frames of a photo grid and stage on that route.

Screen states: `make state S=<name>` opens one from `lab/states/` with no backend, and `make ui-states` runs every one into `lab/out/index.html`.

## Rust lints and pins

The lints, `clippy.toml`, `deny.toml`, toolchain and `.cargo/config.toml` follow `basalt-config`'s Rust standard; `basalt-rust check`, run in the Cargo workspace root, compares them against it. Dependencies are exact pins: bump one by hand and commit `Cargo.lock`.

## Commands

__COMMANDS__

A command is closed until it is granted. To open one, register it in `src/lib.rs`, add its name to
`COMMANDS` in `build.rs`, and add `allow-<name, with - for _>` to `capabilities/default.json`.

## Content security policy

A built app loads only its own files and the Tauri IPC. To allow an outside API, image host or font, add its
origin to that directive under `app.security.csp` in `tauri.conf.json`, for example
`"connect-src": "'self' ipc: http://ipc.localhost https://api.example.com"`. The Vite dev server is not
covered, so try a change in a build.

The policy's `img-src` is `'self' data: blob:`. Add any outside image host or custom image scheme there.

## Updates

The updater is built only when the config holds `plugins.updater`: fill in both placeholders in
`tauri.release.conf.json`, which the release below builds with. `requireSignedVersion` is on, so a release signature
must carry the version, or the update is refused.
With the endpoint placeholder left in, the app does not start; with the key placeholder, every update is refused.

Before shipping, set your own `identifier` in `tauri.conf.json` (and in `tauri.dev.conf.json`, ending in `.dev`) and replace `icons/icon.png`.

## Release

`__RELEASE__` turns the app into a notarized Mac release, which your app publishes itself. It builds the wry app, signs
it (Developer ID), notarizes, verifies and packs it with `basalt-mac-release` (`basalt-config`), then prints the
paths of the dmg, update archive and signature in `src-tauri/dist/`. CEF releases are not covered.

You need macOS, Xcode's tools, `jq` and the variables below. An empty one is read with `secrets-run` from the item
`APPLE_CREDENTIALS_ITEM=<op://vault/item>`, under the field in brackets.

| Variable                                                                                      | Value                           |
| --------------------------------------------------------------------------------------------- | ------------------------------- |
| `APPLE_TEAM_ID` (`team-id`)                                                                   | `<your-team-id>`                |
| `ASC_KEY_P8` (`asc-key-p8`)                                                                   | `<App Store Connect API key>`   |
| `ASC_KEY_ID` (`asc-key-id`)                                                                   | `<key-id>`                      |
| `ASC_ISSUER_ID` (`asc-issuer-id`)                                                             | `<issuer-id>`                   |
| `TAURI_SIGNING_PRIVATE_KEY` or `TAURI_SIGNING_PRIVATE_KEY_PATH` (`tauri-signing-private-key`) | `<updater private key>`         |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`                                                          | `<key password>`, if it has one |

Create the updater key pair once with `tauri signer generate`; the public half is `pubkey`. Do the first real release
on a logged-in Mac with the Developer ID Application certificate in the keychain, since macOS may ask to allow the
key. `SIGNING_KEYCHAIN` with `SIGNING_KEYCHAIN_PASS_FILE` unlocks a keychain first.

Apple can take hours. After a stop, run the same command again: a submitted app is not built or signed again, and the
wait goes on. After a change to the code, delete the file the command names, so it builds again.

Publish the update feed at the `endpoints` address yourself. For an update it answers JSON with `version`, `url` (of
the `.app.tar.gz`) and `signature` (the text of its `.sig` file), and `204` when there is none.
