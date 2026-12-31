//! The main window, built here rather than in `tauri.conf.json`: it stays hidden on the canvas color
//! until the page has loaded, keeps its size and place, and never leaves the app's own pages.

use std::{
    sync::{
        Arc,
        atomic::{AtomicBool, Ordering},
    },
    thread,
    time::Duration,
};

#[cfg(target_os = "macos")]
use tauri::{LogicalPosition, TitleBarStyle};
use tauri::{
    Manager, Runtime, Theme, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
    webview::PageLoadEvent, window::Color,
};
#[cfg(desktop)]
use tauri_plugin_window_state::{StateFlags, WindowExt};

/// The page's `--basalt-canvas` in the light and the dark scheme.
const CANVAS_LIGHT: Color = Color(0xef, 0xef, 0xf3, 0xff);
const CANVAS_DARK: Color = Color(0x27, 0x27, 0x2a, 0xff);

/// The window shows after this long, also when the page never finishes loading.
const REVEAL_AFTER: Duration = Duration::from_secs(3);

/// What the window keeps between runs. Not whether it was visible: [`reveal`] decides that.
#[cfg(desktop)]
pub(crate) const KEPT: StateFlags = StateFlags::all().difference(StateFlags::VISIBLE);

/// Builds the window labelled "main", restores its place while it is hidden and shows it once.
pub(crate) fn open<R: Runtime>(app: &tauri::App<R>) -> tauri::Result<()> {
    let dev_url = app
        .config()
        .build
        .dev_url
        .clone()
        .filter(|_| cfg!(debug_assertions));
    let shown = Arc::new(AtomicBool::new(false));
    let on_load = shown.clone();
    let builder = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
        .title("__NAME__")
        .inner_size(1280.0, 800.0)
        .min_inner_size(720.0, 560.0)
        .visible(false)
        .on_navigation(move |url| allowed(url, dev_url.as_ref()))
        .on_page_load(move |window, payload| {
            if matches!(payload.event(), PageLoadEvent::Finished) {
                reveal(&on_load, || show(&window, "page loaded"));
            }
        });
    // The page's header is the title bar: `AppShell chrome="native-overlay"`.
    #[cfg(target_os = "macos")]
    let builder = builder
        .title_bar_style(TitleBarStyle::Overlay)
        .hidden_title(true)
        .traffic_light_position(LogicalPosition::new(16.0, 28.0));
    let window = builder.build()?;

    // Cosmetic, so a failure costs a log line and not the start.
    let canvas = window.theme().map(|theme| match theme {
        Theme::Dark => CANVAS_DARK,
        _ => CANVAS_LIGHT,
    });
    if let Err(error) = canvas.and_then(|color| window.set_background_color(Some(color))) {
        log::warn!("window: no background color: {error}");
    }
    #[cfg(desktop)]
    if let Err(error) = window.restore_state(KEPT) {
        log::warn!("window: size and place not restored: {error}");
    }
    #[cfg(all(debug_assertions, desktop))]
    check(window.clone());
    reveal_after(shown, REVEAL_AFTER, move || show(&window, "timed out"));
    Ok(())
}

fn show<R: Runtime>(window: &WebviewWindow<R>, why: &str) {
    log::info!("window: shown, {why}");
    if let Err(error) = window.show().and_then(|()| window.set_focus()) {
        log::error!("window: could not show it: {error}");
    }
}

/// Runs `show` for the first caller only.
fn reveal(shown: &AtomicBool, show: impl FnOnce()) {
    if !shown.swap(true, Ordering::SeqCst) {
        show();
    }
}

/// [`reveal`] after `limit`, for a page that never reports it loaded.
fn reveal_after(shown: Arc<AtomicBool>, limit: Duration, show: impl FnOnce() + Send + 'static) {
    thread::spawn(move || {
        thread::sleep(limit);
        reveal(&shown, show);
    });
}

/// The app's own pages, and in a debug build the dev server.
fn allowed(url: &Url, dev_url: Option<&Url>) -> bool {
    let own = matches!(
        (url.scheme(), url.host_str(), url.port()),
        ("tauri", Some("localhost"), None) | ("http", Some("tauri.localhost"), None)
    );
    own || dev_url.is_some_and(|dev| {
        (url.scheme(), url.host_str(), url.port_or_known_default())
            == (dev.scheme(), dev.host_str(), dev.port_or_known_default())
    })
}

/// `APP_WINDOW_CHECK=set` moves and sizes the window, `=report` leaves it as restored; both print where it
/// is and quit, so a script sees what the next start restores. Debug builds only.
#[cfg(all(debug_assertions, desktop))]
#[expect(clippy::print_stderr, reason = "the scaffold check reads these lines")]
fn check<R: Runtime>(window: WebviewWindow<R>) {
    let Ok(mode) = std::env::var("APP_WINDOW_CHECK") else {
        return;
    };
    if mode != "set" && mode != "report" {
        eprintln!("window-check: APP_WINDOW_CHECK is set or report, not {mode}");
        return;
    }
    thread::spawn(move || {
        // Shown by [`REVEAL_AFTER`] at the latest.
        for _ in 0..100 {
            if window.is_visible().unwrap_or(false) {
                break;
            }
            thread::sleep(Duration::from_millis(100));
        }
        thread::sleep(Duration::from_secs(1));
        if mode == "set" {
            let set = window
                .set_size(tauri::LogicalSize::new(1100.0, 700.0))
                .and_then(|()| window.set_position(tauri::LogicalPosition::new(80.0, 90.0)));
            if let Err(error) = set {
                eprintln!("window-check: could not set the window: {error}");
            }
            thread::sleep(Duration::from_secs(1));
        }
        match (window.outer_size(), window.outer_position()) {
            (Ok(size), Ok(at)) => eprintln!(
                "window-check: {}x{} at {},{}",
                size.width, size.height, at.x, at.y
            ),
            (size, at) => eprintln!("window-check: could not read the window: {size:?} {at:?}"),
        }
        window.app_handle().exit(0);
    });
}

#[cfg(test)]
mod tests {
    use std::{
        sync::{
            Arc,
            atomic::{AtomicBool, Ordering},
            mpsc,
        },
        time::Duration,
    };

    use tauri::Url;

    use super::{allowed, reveal, reveal_after};

    #[test]
    fn the_window_is_shown_once() {
        let shown = AtomicBool::new(false);
        let mut times = 0;
        reveal(&shown, || times += 1);
        reveal(&shown, || times += 1);
        assert_eq!(times, 1);
    }

    #[test]
    fn a_page_that_never_loads_is_shown_at_the_limit() {
        let (send, receive) = mpsc::channel();
        reveal_after(
            Arc::new(AtomicBool::new(false)),
            Duration::from_millis(20),
            move || send.send(()).expect("the test waits"),
        );
        assert_eq!(receive.recv_timeout(Duration::from_secs(5)), Ok(()));
    }

    #[test]
    fn the_limit_shows_nothing_after_the_page_loaded() {
        let shown = Arc::new(AtomicBool::new(false));
        let (send, receive) = mpsc::channel::<()>();
        reveal(&shown, || {});
        reveal_after(shown.clone(), Duration::from_millis(1), move || {
            send.send(()).expect("the test waits");
        });
        // The sender is dropped unused: the thread ended without showing.
        assert_eq!(
            receive.recv_timeout(Duration::from_secs(5)),
            Err(mpsc::RecvTimeoutError::Disconnected)
        );
        assert!(shown.load(Ordering::SeqCst));
    }

    #[test]
    fn only_the_apps_own_pages_are_navigated_to() {
        let url = |text: &str| text.parse::<Url>().expect("url");
        let dev = url("http://localhost:5173");
        for own in ["tauri://localhost/settings", "http://tauri.localhost/"] {
            assert!(allowed(&url(own), None), "{own}");
        }
        assert!(allowed(&url("http://localhost:5173/settings"), Some(&dev)));
        for other in [
            "https://example.com/",
            "http://localhost:5173/",
            "http://tauri.localhost:8080/",
            "tauri://elsewhere/",
        ] {
            assert!(!allowed(&url(other), None), "{other}");
        }
        assert!(!allowed(&url("http://localhost:5174/"), Some(&dev)));
    }
}
