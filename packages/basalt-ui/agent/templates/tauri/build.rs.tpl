//! Embeds the Tauri context and lists the app's commands.

/// Listing a command closes it: a page script calls one only where a capability grants its
/// `allow-<name>`, so a new command is added here and in `capabilities/default.json`.
const COMMANDS: &[&str] = &[__COMMAND_NAMES__];

fn main() {
    let manifest = tauri_build::AppManifest::new().commands(COMMANDS);
    let attributes = tauri_build::Attributes::new().app_manifest(manifest);
    if let Err(error) = tauri_build::try_build(attributes) {
        // A build script has no caller to hand the error to: stopping the build is the report.
        panic!("failed to run tauri-build: {error:#}");
    }
}
