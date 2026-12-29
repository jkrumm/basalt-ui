// A release build on Windows opens no console window.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(not(any(feature = "wry", feature = "cef")))]
compile_error!("enable the `wry` or the `cef` feature");

// CEF starts its helper processes through this binary; with both features on, CEF wins.
#[cfg_attr(feature = "cef", tauri_runtime_cef::cef_entry_point)]
fn main() {
    let builder = tauri::Builder::default();
    #[cfg(feature = "cef")]
    let builder = builder.runtime(tauri_runtime_cef::Cef::default());
    #[cfg(not(feature = "cef"))]
    let builder = builder.runtime(tauri_runtime_wry::Wry::default());
    builder
        .run(tauri::generate_context!())
        .expect("error while running the Tauri application");
}
