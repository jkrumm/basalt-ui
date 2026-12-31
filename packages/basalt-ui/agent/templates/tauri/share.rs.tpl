//! The system share sheet. Tauri has no core API for it, so AppKit is bound through objc2.
//! From TypeScript: `commands.share(['/path/to/file'])`.

use std::{path::Path, sync::mpsc};

use objc2::{AnyThread, rc::Retained, runtime::AnyObject};
use objc2_app_kit::{NSSharingServicePicker, NSView};
use objc2_foundation::{NSArray, NSRect, NSRectEdge, NSString, NSURL};
use tauri::{Manager, WebviewWindow};

use crate::error::{Error, ErrorCode, blocking, caught};

/// Opens the share sheet for files, anchored to the calling window.
#[tauri::command]
pub(crate) async fn share(window: WebviewWindow, paths: Vec<String>) -> Result<(), Error> {
    blocking(move || {
        if paths.is_empty() {
            return Err(Error::new(ErrorCode::Invalid, "nothing to share"));
        }
        if let Some(missing) = paths.iter().find(|path| !Path::new(path).exists()) {
            return Err(Error::new(
                ErrorCode::NotFound,
                format!("no file at {missing}"),
            ));
        }
        let (send, receive) = mpsc::channel();
        let target = window.clone();
        window
            .app_handle()
            .run_on_main_thread(move || {
                // The receiver waits below, so this send only fails when the app is closing.
                if send.send(caught(|| open(&target, &paths))).is_err() {
                    log::warn!("share: nobody waits for the sheet");
                }
            })
            .map_err(|error| Error::new(ErrorCode::Window, error))?;
        receive
            .recv()
            .map_err(|error| Error::new(ErrorCode::Window, error))?
    })
    .await
}

#[expect(unsafe_code, reason = "AppKit is bound through objc2")]
fn open(window: &WebviewWindow, paths: &[String]) -> Result<(), Error> {
    let items: Vec<Retained<AnyObject>> = paths
        .iter()
        .map(|path| NSURL::fileURLWithPath(&NSString::from_str(path)).into())
        .collect();
    let items = NSArray::from_retained_slice(&items);
    let view = window
        .ns_view()
        .map_err(|error| Error::new(ErrorCode::Window, error))?;
    // SAFETY: the pointer is the live content view of this window, used on the main thread.
    let view = unsafe { &*view.cast::<NSView>() };
    // SAFETY: every item is an NSURL, which AppKit can share.
    let picker =
        unsafe { NSSharingServicePicker::initWithItems(NSSharingServicePicker::alloc(), &items) };
    picker.showRelativeToRect_ofView_preferredEdge(NSRect::ZERO, view, NSRectEdge::MinY);
    Ok(())
}
