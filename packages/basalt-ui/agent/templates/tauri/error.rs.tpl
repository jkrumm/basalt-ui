//! The one error every command returns, so TypeScript gets `{ code, message }` and never a bare string.
//! A panic becomes this error too: without that a panicking async command leaves its promise unanswered.

use std::{
    any::Any,
    backtrace::{Backtrace, BacktraceStatus},
    future::Future,
    panic::{AssertUnwindSafe, catch_unwind},
    pin::pin,
    task::Poll,
};

/// What went wrong, as the closed set TypeScript switches on (`src/lib/bindings.ts`). A new code is a
/// variant here.
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, specta::Type)]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    /// An argument the command does not take.
    Invalid,
    /// Nothing is at what was named.
    NotFound,
    /// The command panicked.
    Panic,
    /// The blocking task did not finish.
    Task,
    /// The window or its thread refused.
    Window,
    /// The keychain refused.
    Keychain,
    /// Quick Look made no thumbnail.
    Quicklook,
}

/// What a command rejects with.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, specta::Type)]
pub struct Error {
    /// What TypeScript switches on.
    pub code: ErrorCode,
    /// For a person or a log.
    pub message: String,
}

impl Error {
    /// An error of one code, with the text of `message`.
    pub fn new(code: ErrorCode, message: impl ToString) -> Self {
        Self {
            code,
            message: message.to_string(),
        }
    }

    fn panicked(payload: Box<dyn Any + Send>) -> Self {
        let message = payload
            .downcast_ref::<&str>()
            .map(|text| (*text).to_owned())
            .or_else(|| payload.downcast_ref::<String>().cloned())
            .unwrap_or_else(|| "the command panicked".to_owned());
        Self::new(ErrorCode::Panic, message)
    }
}

/// Logs every panic to stderr and the log file, with a backtrace under `RUST_BACKTRACE=1`. A panic before
/// the log plugin is set up reaches stderr only.
#[expect(
    clippy::print_stderr,
    reason = "a panic before the log plugin is set up reaches stderr only"
)]
pub fn install_panic_hook() {
    std::panic::set_hook(Box::new(|info| {
        eprintln!("panic: {info}");
        log::error!("panic: {info}");
        let backtrace = Backtrace::capture();
        if backtrace.status() == BacktraceStatus::Captured {
            eprintln!("{backtrace}");
            log::error!("{backtrace}");
        }
    }));
}

/// Runs `work` and turns a panic into the error.
pub fn caught<T>(work: impl FnOnce() -> Result<T, Error>) -> Result<T, Error> {
    catch_unwind(AssertUnwindSafe(work)).unwrap_or_else(|payload| Err(Error::panicked(payload)))
}

/// Wraps the body of an async command: `guard(async move { .. }).await`.
pub async fn guard<T>(command: impl Future<Output = Result<T, Error>>) -> Result<T, Error> {
    let mut command = pin!(command);
    std::future::poll_fn(|cx| {
        catch_unwind(AssertUnwindSafe(|| command.as_mut().poll(cx)))
            .unwrap_or_else(|payload| Poll::Ready(Err(Error::panicked(payload))))
    })
    .await
}

/// [`guard`] for work that blocks: it runs off the async runtime's workers.
pub async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> Result<T, Error> + Send + 'static,
) -> Result<T, Error> {
    guard(async move {
        tauri::async_runtime::spawn_blocking(move || caught(work))
            .await
            .unwrap_or_else(|error| Err(Error::new(ErrorCode::Task, error)))
    })
    .await
}

#[cfg(test)]
mod tests {
    use tauri::test::{INVOKE_KEY, get_ipc_response, mock_builder, mock_context, noop_assets};
    use tauri::{WebviewWindowBuilder, ipc::CallbackFn, webview::InvokeRequest};

    use super::{Error, blocking, guard};

    #[tauri::command]
    async fn panics_in_a_future() -> Result<(), Error> {
        guard(async { panic!("in a future") }).await
    }

    #[tauri::command]
    async fn panics_while_blocking() -> Result<(), Error> {
        blocking(|| panic!("while blocking")).await
    }

    #[test]
    fn a_panicking_command_rejects_with_the_error_type() {
        let app = mock_builder()
            .invoke_handler(tauri::generate_handler![
                panics_in_a_future,
                panics_while_blocking
            ])
            .build(mock_context(noop_assets()))
            .expect("mock app");
        let window = WebviewWindowBuilder::new(&app, "main", Default::default())
            .build()
            .expect("mock window");
        for (command, message) in [
            ("panics_in_a_future", "in a future"),
            ("panics_while_blocking", "while blocking"),
        ] {
            let rejected = get_ipc_response(
                &window,
                InvokeRequest {
                    cmd: command.into(),
                    callback: CallbackFn(0),
                    error: CallbackFn(1),
                    url: "tauri://localhost".parse().expect("url"),
                    body: Default::default(),
                    headers: Default::default(),
                    invoke_key: INVOKE_KEY.to_string(),
                },
            )
            .expect_err("the command panics");
            assert_eq!(
                rejected,
                serde_json::json!({ "code": "panic", "message": message })
            );
        }
    }
}
