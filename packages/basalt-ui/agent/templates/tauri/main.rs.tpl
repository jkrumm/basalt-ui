// A release build on Windows opens no console window.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(not(any(feature = "wry", feature = "cef")))]
compile_error!("enable the `wry` or the `cef` feature");

mod error;
#[cfg(target_os = "macos")]
mod keychain;
#[cfg(target_os = "macos")]
mod quicklook;
#[cfg(target_os = "macos")]
mod share;

use tauri::Manager;

// CEF starts its helper processes through this binary; with both features on, CEF wins.
#[cfg_attr(feature = "cef", tauri_runtime_cef::cef_entry_point)]
fn main() {
    error::install_panic_hook();
    let builder = tauri::Builder::default();
    #[cfg(feature = "cef")]
    let builder = builder.runtime(tauri_runtime_cef::Cef::default());
    #[cfg(not(feature = "cef"))]
    let builder = builder.runtime(tauri_runtime_wry::Wry::default());
    // Single instance stays the first plugin: a second launch must end before anything else runs.
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        if let Some(window) = app.get_webview_window("main") {
            // Best effort: a window that is closing needs no focus.
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
        }
    }));
    let context = tauri::generate_context!();
    // The updater refuses to start without its config, so only a build that carries one has it.
    let builder = if context.config().plugins.0.contains_key("updater") {
        builder.plugin(tauri_plugin_updater::Builder::new().build())
    } else {
        builder
    };
    builder
        .invoke_handler(tauri::generate_handler![
            #[cfg(target_os = "macos")]
            keychain::keychain_set,
            #[cfg(target_os = "macos")]
            keychain::keychain_get,
            #[cfg(target_os = "macos")]
            keychain::keychain_delete,
            #[cfg(target_os = "macos")]
            quicklook::quicklook_thumbnail,
            #[cfg(target_os = "macos")]
            share::share,
        ])
        .run(context)
        .expect("error while running the Tauri application");
}
