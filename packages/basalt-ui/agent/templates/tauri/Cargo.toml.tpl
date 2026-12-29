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
tauri-runtime-wry = { version = "=3.0.0-alpha.7", optional = true }
tauri-runtime-cef = { version = "=3.0.0-alpha.8", optional = true }

[build-dependencies]
tauri-build = "=3.0.0-alpha.5"
