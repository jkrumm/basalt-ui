//! Quick Look thumbnails of any file the system can preview, as PNG bytes.
//! From TypeScript: `commands.quicklookThumbnail(path, 256, null)` resolves the bytes as an ArrayBuffer.

use std::{path::Path, sync::mpsc, time::Duration};

use block2::RcBlock;
use objc2::{AnyThread, rc::Retained};
use objc2_app_kit::{NSBitmapImageFileType, NSBitmapImageRep};
use objc2_foundation::{NSDictionary, NSError, NSSize, NSString, NSURL};
use objc2_quick_look_thumbnailing::{
    QLThumbnailGenerationRequest, QLThumbnailGenerationRequestRepresentationTypes,
    QLThumbnailGenerator, QLThumbnailRepresentation,
};
use tauri::ipc::Response;

use crate::error::{Error, ErrorCode, blocking};

/// `size` is the longest edge in points, `scale` the pixels per point (2 unless given).
#[tauri::command]
pub(crate) async fn quicklook_thumbnail(
    path: String,
    size: u32,
    scale: Option<f64>,
) -> Result<Response, Error> {
    blocking(move || thumbnail(&path, f64::from(size), scale.unwrap_or(2.0)).map(Response::new))
        .await
}

#[expect(unsafe_code, reason = "Quick Look is bound through objc2")]
fn thumbnail(path: &str, size: f64, scale: f64) -> Result<Vec<u8>, Error> {
    if !(1.0..=2048.0).contains(&size) || !(1.0..=4.0).contains(&scale) {
        return Err(Error::new(
            ErrorCode::Invalid,
            "size is 1 to 2048, scale 1 to 4",
        ));
    }
    if !Path::new(path).exists() {
        return Err(Error::new(
            ErrorCode::NotFound,
            format!("no file at {path}"),
        ));
    }
    let url = NSURL::fileURLWithPath(&NSString::from_str(path));
    // SAFETY: a file URL, a positive size and scale, and a declared representation type.
    let request: Retained<QLThumbnailGenerationRequest> = unsafe {
        QLThumbnailGenerationRequest::initWithFileAtURL_size_scale_representationTypes(
            QLThumbnailGenerationRequest::alloc(),
            &url,
            NSSize::new(size, size),
            scale,
            QLThumbnailGenerationRequestRepresentationTypes::Thumbnail,
        )
    };
    let (send, receive) = mpsc::channel();
    let done = RcBlock::new(
        move |result: *mut QLThumbnailRepresentation, error: *mut NSError| {
            // SAFETY: the framework passes a valid object or null.
            let result = unsafe { result.as_ref() };
            // SAFETY: the framework passes a valid object or null.
            let error = unsafe { error.as_ref() };
            let png = match result {
                Some(result) => png(result),
                None => Err(Error::new(
                    ErrorCode::Quicklook,
                    error.map_or_else(
                        || "no thumbnail".to_owned(),
                        |error| error.localizedDescription().to_string(),
                    ),
                )),
            };
            // Fails only after the wait below gave up.
            if send.send(png).is_err() {
                log::warn!("quicklook: the thumbnail came after the wait gave up");
            }
        },
    );
    // SAFETY: the generator is a class singleton.
    let generator = unsafe { QLThumbnailGenerator::sharedGenerator() };
    // SAFETY: the block owns what it captures and outlives the call, as RcBlock copies it.
    unsafe { generator.generateBestRepresentationForRequest_completionHandler(&request, &done) };
    receive
        .recv_timeout(Duration::from_secs(30))
        .map_err(|error| Error::new(ErrorCode::Quicklook, error))?
}

#[expect(
    unsafe_code,
    reason = "the image and its encoding are bound through objc2"
)]
fn png(representation: &QLThumbnailRepresentation) -> Result<Vec<u8>, Error> {
    // SAFETY: a representation always carries its image.
    let image = unsafe { representation.CGImage() };
    let bitmap = NSBitmapImageRep::initWithCGImage(NSBitmapImageRep::alloc(), &image);
    // SAFETY: an empty property dictionary is valid for PNG.
    let data = unsafe {
        bitmap.representationUsingType_properties(NSBitmapImageFileType::PNG, &NSDictionary::new())
    };
    data.map(|data| data.to_vec())
        .ok_or_else(|| Error::new(ErrorCode::Quicklook, "the thumbnail did not encode as PNG"))
}

#[cfg(test)]
mod tests {
    use super::thumbnail;

    #[test]
    fn the_app_icon_thumbnails_as_a_png() {
        let png = thumbnail("icons/icon.png", 64.0, 1.0).expect("thumbnail");
        assert!(png.starts_with(b"\x89PNG"));
    }

    #[test]
    fn a_missing_file_is_not_found() {
        let error = thumbnail("no/such/file", 64.0, 1.0).expect_err("no file");
        assert_eq!(error.code, super::ErrorCode::NotFound);
    }
}
