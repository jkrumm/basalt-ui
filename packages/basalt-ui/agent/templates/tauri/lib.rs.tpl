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

/// The frame check's run in the page: it goes to the route, flings the photo grid for 20 s, opens a photo,
/// steps 50 times and leaves its figures, or its `error`, in `window.appFrames`.
#[cfg(all(debug_assertions, desktop))]
const FRAMES_RUN: &str = r#"async (route, stall) => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
  const done = (result) => {
    window.appFrames ??= result
  }
  const until = async (test, ms) => {
    const end = performance.now() + ms
    while (performance.now() < end) {
      const found = test()
      if (found) return found
      await sleep(50)
    }
    return null
  }
  const gaps = []
  let measuring = false
  let each = null
  let last = performance.now()
  const loop = (now) => {
    if (measuring) gaps.push(now - last)
    each?.(now - last)
    last = now
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
  setInterval(() => {
    if (document.hidden || performance.now() - last > 2000) done({ error: 'window not visible' })
  }, 250)

  const CELL = '[data-slot="photo-grid-cell"]'
  const current = () => document.querySelector('[data-slot="photo-stage"] [data-current]')
  // The photo the stage shows with its picture drawn, else null.
  const shown = () => {
    const layer = current()
    const drawn = [...(layer?.querySelectorAll('img') ?? [])].some(
      (img) => img.complete && img.naturalWidth > 0 && getComputedStyle(img).visibility !== 'hidden',
    )
    return drawn ? layer.dataset.photo : null
  }
  try {
    if (location.pathname + location.search !== route) {
      const link = document.querySelector('a[href=' + JSON.stringify(route) + ']')
      if (link) link.click()
      else {
        history.pushState({}, '', route)
        dispatchEvent(new PopStateEvent('popstate'))
      }
    }
    const grid = await until(() => {
      const found = document.querySelector('[data-slot="photo-grid"]')
      return found?.querySelector(CELL) ? found : null
    }, 10000)
    if (!grid) return done({ error: 'no grid on the route ' + route })
    await sleep(1000)
    const inView = () => {
      const port = grid.getBoundingClientRect()
      return [...grid.querySelectorAll(CELL)].filter((cell) => {
        const box = cell.getBoundingClientRect()
        return box.bottom > port.top && box.top < port.bottom
      })
    }

    if (stall > 0) {
      setInterval(() => {
        const end = performance.now() + stall
        while (performance.now() < end);
      }, 1000)
    }
    let cells = 0
    let blank = 0
    const count = () => {
      for (const cell of inView()) {
        const img = cell.querySelector('img')
        cells += 1
        if (!img?.complete || img.naturalWidth === 0) blank += 1
      }
    }
    // Speed in px per ms, so a late frame moves the grid as far as two on time.
    let speed = 0
    let way = 1
    measuring = true
    each = (ms) => {
      // After this frame is painted.
      setTimeout(count, 0)
      if (speed < 0.2) speed = 8
      speed *= 0.998 ** ms
      const end = grid.scrollHeight - grid.clientHeight
      if (grid.scrollTop >= end - 1) way = -1
      if (grid.scrollTop <= 0) way = 1
      grid.scrollTop += way * speed * ms
    }
    await sleep(20000)
    each = null
    await sleep(500)

    const visible = inView()
    const cell = visible[Math.floor(visible.length / 2)]
    cell.focus({ preventScroll: true })
    const key = (target, name) =>
      target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
    key(cell, 'Enter')
    if (!(await until(shown, 5000))) return done({ error: 'no photo stage after opening a photo' })
    await sleep(500)

    const toPicture = []
    let stepped = 0
    for (let i = 0; i < 50; i++) {
      const before = current()?.dataset.photo
      const stage = document.querySelector('[data-slot="photo-stage"]')
      key(stage, 'ArrowRight')
      let frames = 0
      let now = null
      do {
        await frame()
        frames += 1
        now = shown()
      } while (frames < 60 && (now === null || now === before))
      if (now !== null && now !== before) stepped += 1
      toPicture.push(frames)
      await sleep(150)
    }
    measuring = false
    if (stepped === 0) return done({ error: 'the photo stage did not step on arrow-right' })

    const round = (value, to = 10) => Math.round(value * to) / to
    const sorted = [...gaps].sort((a, b) => a - b)
    const usual = sorted[Math.floor(sorted.length / 2)]
    const total = gaps.reduce((sum, gap) => sum + gap, 0)
    const hitched = gaps.reduce((sum, gap) => sum + (gap > usual * 1.5 ? gap - usual : 0), 0)
    toPicture.sort((a, b) => a - b)
    done({
      frames: gaps.length,
      frameMs: round(usual),
      gapsOver29: gaps.filter((gap) => gap > 29).length,
      longestGapMs: round(sorted.at(-1)),
      blankShare: round(cells ? blank / cells : 1, 10000),
      keys: stepped,
      keyToPictureP95Frames: toPicture[Math.ceil(toPicture.length * 0.95) - 1],
      hitchMsPerS: round(hitched / (total / 1000)),
    })
  } catch (error) {
    done({ error: String(error) })
  }
}"#;

/// `APP_FRAMES=<route>` brings the window to the front, runs [`FRAMES_RUN`] on that route, prints its figures
/// and quits: `scroll-frames.sh` judges them. `APP_STALL=40` busy-waits that long once a second in the page.
/// Debug builds only.
#[cfg(all(debug_assertions, desktop))]
#[expect(clippy::print_stderr, reason = "scroll-frames.sh reads this line")]
fn frames<R: tauri::Runtime>(app: tauri::AppHandle<R>) {
    use std::sync::{
        Arc,
        atomic::{AtomicBool, Ordering},
    };
    use std::{thread, time::Duration};
    let Ok(route) = std::env::var("APP_FRAMES") else {
        return;
    };
    let stall = std::env::var("APP_STALL")
        .ok()
        .and_then(|v| v.parse::<u32>().ok())
        .unwrap_or(0);
    thread::spawn(move || {
        // The frontend loads and mounts.
        thread::sleep(Duration::from_secs(3));
        let Some(window) = app.get_webview_window("main") else {
            return;
        };
        // A window behind another one gets no frames.
        if let Err(error) = window
            .unminimize()
            .and_then(|()| window.show())
            .and_then(|()| window.set_always_on_top(true))
            .and_then(|()| window.set_focus())
        {
            ::log::warn!("frames: window not brought to the front: {error}");
        }
        let route = serde_json::Value::from(route);
        if let Err(error) = window.eval(format!("({FRAMES_RUN})({route}, {stall})")) {
            ::log::warn!("frames: run not started: {error}");
        }
        let printed = Arc::new(AtomicBool::new(false));
        loop {
            thread::sleep(Duration::from_secs(1));
            let (app, printed) = (app.clone(), printed.clone());
            let read = window.eval_with_callback("window.appFrames ?? null", move |json| {
                if json.starts_with('{') && !printed.swap(true, Ordering::Relaxed) {
                    eprintln!("frames: {json}");
                    app.exit(0);
                }
            });
            if let Err(error) = read {
                ::log::warn!("frames: figures not read: {error}");
                return;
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
        #[cfg(all(debug_assertions, desktop))]
        frames(app.handle().clone());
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
