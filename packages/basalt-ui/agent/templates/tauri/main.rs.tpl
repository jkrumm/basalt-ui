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

/// One route change of the tour: the link after the current page's, so a step never stays where it is.
#[cfg(debug_assertions)]
const TOUR_STEP: &str = r#"(() => {
  const links = [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href'))
  const routes = [...new Set(['/', ...links])]
  if (routes.length < 2) routes.push('/__tour__')
  const at = routes.indexOf(location.pathname + location.search)
  const to = routes[(at + 1) % routes.length]
  const link = document.querySelector(`a[href="${to}"]`)
  if (link) link.click()
  else {
    history.pushState({}, '', to)
    dispatchEvent(new PopStateEvent('popstate'))
  }
})()"#;

/// `APP_TOUR=30` walks the routes that many times and prints visit 5 and the last one, then waits:
/// `memory-visits.sh` reads the app's memory at both. Debug builds only.
#[cfg(debug_assertions)]
fn tour<R: tauri::Runtime>(app: tauri::AppHandle<R>) {
    use std::{thread, time::Duration};
    let Some(visits) = std::env::var("APP_TOUR").ok().and_then(|v| v.parse::<usize>().ok()) else {
        return;
    };
    thread::spawn(move || {
        // The frontend loads and mounts.
        thread::sleep(Duration::from_secs(3));
        let route = || app.get_webview_window("main").and_then(|window| window.url().ok());
        for visit in 1..=visits {
            let before = route();
            if let Some(window) = app.get_webview_window("main") {
                // A step that fails shows below, as a route that stayed.
                let _ = window.eval(TOUR_STEP);
            }
            thread::sleep(Duration::from_millis(500));
            if before.is_none() || route() == before {
                eprintln!("tour: visit {visit} changed no route");
            }
            if visit == 5 || visit == visits {
                // Let what the visit freed go before the reading, and hold still while it is taken.
                thread::sleep(Duration::from_secs(5));
                eprintln!("tour: visit {visit}");
                thread::sleep(Duration::from_secs(5));
            }
        }
    });
}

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
    #[cfg(debug_assertions)]
    let builder = builder.setup(|app| {
        tour(app.handle().clone());
        Ok(())
    });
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
