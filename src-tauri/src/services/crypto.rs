use crate::errors::{AppError, Result};
use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce,
};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine};
use rand::RngCore;
use std::fs;
use std::path::Path;
use tauri::Manager;

/// Encrypt plaintext using AES-256-GCM. Returns base64-encoded nonce + ciphertext.
pub fn encrypt(plaintext: &str, key: &[u8; 32]) -> Result<String> {
    let cipher = Aes256Gcm::new(key.into());

    let mut nonce_bytes = [0u8; 12];
    rand::thread_rng().fill_bytes(&mut nonce_bytes);
    let nonce = Nonce::from_slice(&nonce_bytes);

    let ciphertext = cipher
        .encrypt(nonce, plaintext.as_bytes())
        .map_err(|e| AppError::Crypto(format!("Encryption failed: {}", e)))?;

    // Concatenate nonce + ciphertext and base64 encode
    let mut combined = Vec::with_capacity(12 + ciphertext.len());
    combined.extend_from_slice(&nonce_bytes);
    combined.extend_from_slice(&ciphertext);

    Ok(BASE64.encode(&combined))
}

/// Decrypt base64-encoded (nonce + ciphertext) using AES-256-GCM.
pub fn decrypt(encrypted: &str, key: &[u8; 32]) -> Result<String> {
    let combined = BASE64
        .decode(encrypted)
        .map_err(|e| AppError::Crypto(format!("Base64 decode failed: {}", e)))?;

    if combined.len() < 13 {
        return Err(AppError::Crypto("Encrypted data too short".to_string()));
    }

    let (nonce_bytes, ciphertext) = combined.split_at(12);
    let nonce = Nonce::from_slice(nonce_bytes);

    let cipher = Aes256Gcm::new(key.into());

    let plaintext = cipher
        .decrypt(nonce, ciphertext)
        .map_err(|e| AppError::Crypto(format!("Decryption failed: {}", e)))?;

    String::from_utf8(plaintext).map_err(|e| AppError::Crypto(format!("Invalid UTF-8 in decrypted data: {}", e)))
}

/// Get or create a 256-bit encryption key stored in the app data directory.
pub fn get_or_create_key(app_handle: &tauri::AppHandle) -> Result<[u8; 32]> {
    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| AppError::Crypto(format!("Failed to get app data dir: {}", e)))?;

    fs::create_dir_all(&app_data_dir).map_err(|e| AppError::Crypto(format!("Failed to create app data dir: {}", e)))?;

    let key_path = app_data_dir.join(".encryption_key");

    if key_path.exists() {
        let key_data = fs::read(&key_path).map_err(|e| AppError::Crypto(format!("Failed to read key file: {}", e)))?;

        if key_data.len() != 32 {
            return Err(AppError::Crypto("Invalid key file length".to_string()));
        }

        let mut key = [0u8; 32];
        key.copy_from_slice(&key_data);
        // Keys imported from an earlier install, or written before this check, may still be world-readable.
        restrict_to_owner(&key_path);
        Ok(key)
    } else {
        let mut key = [0u8; 32];
        rand::thread_rng().fill_bytes(&mut key);

        fs::write(&key_path, key).map_err(|e| AppError::Crypto(format!("Failed to write key file: {}", e)))?;
        restrict_to_owner(&key_path);
        Ok(key)
    }
}

/// Only the current user may read the key.
fn restrict_to_owner(path: &Path) {
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(path, fs::Permissions::from_mode(0o600));
    }
    #[cfg(not(unix))]
    let _ = path;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encrypts_and_decrypts() {
        let key = [7u8; 32];
        let sealed = encrypt("mot de passe é", &key).unwrap();
        assert_ne!(sealed, "mot de passe é");
        assert_eq!(decrypt(&sealed, &key).unwrap(), "mot de passe é");
        assert!(decrypt(&sealed, &[8u8; 32]).is_err());
    }
}
