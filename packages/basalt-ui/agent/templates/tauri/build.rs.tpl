/// Listing a command closes it: a page script calls one only where a capability grants its
/// `allow-<name>`, so a new command is added here and in `capabilities/default.json`.
const COMMANDS: &[&str] = &[__COMMAND_NAMES__];

fn main() {
    let manifest = tauri_build::AppManifest::new().commands(COMMANDS);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        // A build script has no caller to hand the error to: stopping the build is the report.
        .expect("failed to run tauri-build");
}
