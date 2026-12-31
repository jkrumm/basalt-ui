//! Secrets in the login keychain, under this app's bundle identifier: the webview names an account,
//! never another app's service. From TypeScript: `commands.keychainSet(account, secret)`.

use security_framework::{
    base::Error as KeychainError,
    passwords::{delete_generic_password, get_generic_password, set_generic_password},
};
use tauri::AppHandle;

use crate::error::{Error, ErrorCode, blocking};

/// `errSecItemNotFound`
const NOT_FOUND: i32 = -25300;

fn failed(error: KeychainError) -> Error {
    Error::new(ErrorCode::Keychain, error)
}

#[tauri::command]
pub(crate) async fn keychain_set(
    app: AppHandle,
    account: String,
    secret: String,
) -> Result<(), Error> {
    let service = app.config().identifier.clone();
    blocking(move || set_generic_password(&service, &account, secret.as_bytes()).map_err(failed))
        .await
}

/// `null` when the account holds nothing.
#[tauri::command]
pub(crate) async fn keychain_get(app: AppHandle, account: String) -> Result<Option<String>, Error> {
    let service = app.config().identifier.clone();
    blocking(move || match get_generic_password(&service, &account) {
        Ok(bytes) => String::from_utf8(bytes)
            .map(Some)
            .map_err(|error| Error::new(ErrorCode::Invalid, error)),
        Err(error) if error.code() == NOT_FOUND => Ok(None),
        Err(error) => Err(failed(error)),
    })
    .await
}

/// Deleting an account that holds nothing succeeds.
#[tauri::command]
pub(crate) async fn keychain_delete(app: AppHandle, account: String) -> Result<(), Error> {
    let service = app.config().identifier.clone();
    blocking(move || match delete_generic_password(&service, &account) {
        Err(error) if error.code() != NOT_FOUND => Err(failed(error)),
        _ => Ok(()),
    })
    .await
}
