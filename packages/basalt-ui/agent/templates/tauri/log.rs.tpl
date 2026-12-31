//! Log lines, the app's and its plugins', on stdout and in a file in the app's log directory
//! (on macOS `~/Library/Logs/<identifier>/`).

use tauri::{Runtime, plugin::TauriPlugin};

pub(crate) fn plugin<R: Runtime>() -> TauriPlugin<R> {
    tauri_plugin_log::Builder::new()
        .level(log::LevelFilter::Info)
        .build()
}
