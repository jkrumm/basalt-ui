[package]
name = "__NAME__"
version = "0.1.0"
edition = "2024"
publish = false

__WORKSPACE__

# The app is a library, which a mobile build links; `main.rs` is its desktop entry.
[lib]
name = "__LIB__"
crate-type = ["staticlib", "cdylib", "rlib"]

[features]
default = ["wry"]
# One runtime per build: `cef` is built with --no-default-features.
wry = ["dep:tauri-runtime-wry"]
cef = ["dep:tauri-runtime-cef"]
custom-protocol = ["tauri/custom-protocol"]

[dependencies]
tauri = "=3.0.0-alpha.7"
serde = { version = "1", features = ["derive"] }
# generate_context! names it for the values under `plugins`.
serde_json = "1"
log = "0.4"
# The commands' TypeScript types. `default-features = false`: its default pins Tauri 2.
tauri-specta = { version = "=2.0.0-rc.30", default-features = false, features = ["typescript"] }
specta = { version = "=2.0.0-rc.29", features = ["derive"] }
tauri-plugin-log = "=3.0.0-alpha.3"
tauri-runtime-wry = { version = "=3.0.0-alpha.7", optional = true }
tauri-runtime-cef = { version = "=3.0.0-alpha.8", optional = true }

# Neither exists on a phone.
[target.'cfg(not(any(target_os = "android", target_os = "ios")))'.dependencies]
tauri-plugin-single-instance = "=3.0.0-alpha.3"
tauri-plugin-updater = "=3.0.0-alpha.3"
# A git rev: the published alpha.2 grows a window with an overlay title bar on every restore. Move to the
# first release that has `restorable_size`.
tauri-plugin-window-state = { version = "=3.0.0-alpha.3", git = "https://github.com/tauri-apps/plugins-workspace", rev = "1069850effdbab17e13202c9762e93a6110ba52b" }

__MACOS_DEPS__
[dev-dependencies]
# Writes `src/lib/bindings.ts` in the tests. A caret on a 0.0.x version takes that version only.
specta-typescript = "^0.0.16"
tauri = { version = "=3.0.0-alpha.7", features = ["test"] }

[build-dependencies]
tauri-build = "=3.0.0-alpha.5"
