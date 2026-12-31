//! The desktop shell: its plugins, its window and the commands the page calls.

#[cfg(not(any(feature = "wry", feature = "cef")))]
compile_error!("enable the `wry` or the `cef` feature");

/// The error every command returns, and the wrappers that build it.
pub mod error;
mod log;
mod window;
__MODS__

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
#[expect(clippy::print_stderr, reason = "memory-visits.sh reads these lines")]
fn tour<R: tauri::Runtime>(app: tauri::AppHandle<R>) {
    use std::{thread, time::Duration};
    let Some(visits) = std::env::var("APP_TOUR")
        .ok()
        .and_then(|v| v.parse::<usize>().ok())
    else {
        return;
    };
    thread::spawn(move || {
        // The frontend loads and mounts.
        thread::sleep(Duration::from_secs(3));
        let route = || {
            app.get_webview_window("main")
                .and_then(|window| window.url().ok())
        };
        for visit in 1..=visits {
            let before = route();
            if let Some(window) = app.get_webview_window("main") {
                // A step that fails also shows below, as a route that stayed.
                if let Err(error) = window.eval(TOUR_STEP) {
                    ::log::warn!("tour: step not run: {error}");
                }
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

/// The app's commands, for the invoke handler and for `src/lib/bindings.ts`. A new command is listed here
/// and in `build.rs`, and a capability grants it.
fn commands() -> tauri_specta::Builder<tauri::DynRuntime> {
    tauri_specta::Builder::new()
        .commands(tauri_specta::collect_commands![__COLLECT__])
        // In the bindings also while no command returns it.
        .typ::<error::Error>()
}

/// The app: `main.rs` calls it on a desktop, the generated mobile project through its entry point.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    error::install_panic_hook();
    let builder = tauri::Builder::default();
    #[cfg(feature = "cef")]
    let builder = builder.runtime(tauri_runtime_cef::Cef::default());
    #[cfg(not(feature = "cef"))]
    let builder = builder.runtime(tauri_runtime_wry::Wry::default());
    // Single instance stays the first plugin: a second launch must end before anything else runs.
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        if let Some(window) = app.get_webview_window("main") {
            // A window that is closing needs no focus, so this is only logged.
            if let Err(error) = window
                .unminimize()
                .and_then(|()| window.show())
                .and_then(|()| window.set_focus())
            {
                ::log::warn!("single instance: window not focused: {error}");
            }
        }
    }));
    // Second, so what the plugins after it log lands in the file.
    let builder = builder.plugin(log::plugin());
    // The window is restored by `window::open`, while it is still hidden.
    #[cfg(desktop)]
    let builder = builder.plugin(
        tauri_plugin_window_state::Builder::new()
            .with_state_flags(window::KEPT)
            .skip_initial_state("main")
            .build(),
    );
    let context = tauri::generate_context!();
    // The updater refuses to start without its config, so only a build that carries one has it.
    #[cfg(desktop)]
    let builder = if context.config().plugins.0.contains_key("updater") {
        builder.plugin(tauri_plugin_updater::Builder::new().build())
    } else {
        builder
    };
    let builder = builder.setup(|app| {
        window::open(app)?;
        #[cfg(debug_assertions)]
        tour(app.handle().clone());
        Ok(())
    });
    let run = builder
        .invoke_handler(commands().invoke_handler())
        .run(context);
    if let Err(error) = run {
        // There is no app without the runtime; the panic hook logs this.
        panic!("error while running the Tauri application: {error}");
    }
}

#[cfg(test)]
mod tests {
    use tauri::test::{INVOKE_KEY, get_ipc_response, mock_builder};
    use tauri::{WebviewWindowBuilder, ipc::CallbackFn, webview::InvokeRequest};

    /// `UPDATE_BINDINGS=1 cargo test` writes `src/lib/bindings.ts` anew.
    #[cfg(target_os = "macos")]
    #[test]
    fn the_committed_bindings_match_the_commands() {
        let committed =
            std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../src/lib/bindings.ts");
        let fresh = if std::env::var_os("UPDATE_BINDINGS").is_some() {
            committed.clone()
        } else {
            std::env::temp_dir().join(format!("__LIB__-bindings-{}.ts", std::process::id()))
        };
        super::commands()
            .export(specta_typescript::Typescript::default(), &fresh)
            .expect("export the bindings");
        let read = |path: &std::path::Path| std::fs::read_to_string(path).expect("bindings");
        assert!(
            read(&fresh) == read(&committed),
            "src/lib/bindings.ts is stale: run `UPDATE_BINDINGS=1 cargo test`"
        );
    }

    /// Registered, but neither listed in `build.rs` nor granted by a capability.
    #[tauri::command]
    fn ungranted_probe() {}

    #[test]
    fn a_command_the_capability_does_not_grant_is_rejected() {
        // The app's own config and permissions; `test = true` embeds no second Info.plist.
        let app = mock_builder()
            .invoke_handler(tauri::generate_handler![ungranted_probe])
            .build(tauri::generate_context!(test = true))
            .expect("mock app");
        let window = WebviewWindowBuilder::new(&app, "main", Default::default())
            .build()
            .expect("mock window");
        let rejected = get_ipc_response(
            &window,
            InvokeRequest {
                cmd: "ungranted_probe".into(),
                callback: CallbackFn(0),
                error: CallbackFn(1),
                url: "tauri://localhost".parse().expect("url"),
                body: Default::default(),
                headers: Default::default(),
                invoke_key: INVOKE_KEY.to_string(),
            },
        )
        .expect_err("no capability grants the probe");
        assert!(rejected.to_string().contains("not allowed"), "{rejected}");
    }
}
