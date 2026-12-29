[package]
name = "__NAME__"
version = "0.1.0"
edition = "2024"
publish = false

# Its own workspace, so a Cargo workspace above the app never adopts it.
[workspace]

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
tauri-plugin-single-instance = "=3.0.0-alpha.3"
tauri-plugin-updater = "=3.0.0-alpha.3"
tauri-runtime-wry = { version = "=3.0.0-alpha.7", optional = true }
tauri-runtime-cef = { version = "=3.0.0-alpha.8", optional = true }

[target.'cfg(target_os = "macos")'.dependencies]
block2 = "0.6"
objc2 = "0.6"
objc2-app-kit = "0.3"
objc2-foundation = "0.3"
objc2-quick-look-thumbnailing = "0.3"
security-framework = "3.7"

[dev-dependencies]
tauri = { version = "=3.0.0-alpha.7", features = ["test"] }

[build-dependencies]
tauri-build = "=3.0.0-alpha.5"
