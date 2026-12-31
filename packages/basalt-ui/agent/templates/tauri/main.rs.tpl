//! The desktop entry of the app, which is the library.

// A release build on Windows opens no console window.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

// CEF starts its helper processes through this binary; with both features on, CEF wins.
#[cfg_attr(feature = "cef", tauri_runtime_cef::cef_entry_point)]
fn main() {
    __LIB__::run();
}
