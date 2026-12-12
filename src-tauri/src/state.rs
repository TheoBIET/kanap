use crate::models::{self, Source};
use crate::services::stream_server::StreamJobs;
use crate::services::xtream_client::XtreamClient;
use rusqlite::Connection;
use std::collections::HashSet;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU16, Ordering};
use std::sync::{Mutex, MutexGuard};

/// Error message returned when a profile has no active source. The frontend
/// matches on it to show a "no source" screen instead of a generic error.
pub const NO_ACTIVE_SOURCE: &str = "No active source for this profile";

pub struct AppState {
    /// Connection used by commands. Long writes (sync) open their own
    /// connection on `db_path` so they never block the UI.
    pub db: Mutex<Connection>,
    pub db_path: PathBuf,
    pub encryption_key: [u8; 32],
    pub stream_server_port: AtomicU16,
    /// Sources currently being synced, to refuse concurrent syncs.
    pub syncing: Mutex<HashSet<i64>>,
    pub streams: StreamJobs,
}

impl AppState {
    pub fn new(db: Connection, db_path: PathBuf, encryption_key: [u8; 32]) -> Self {
        Self {
            db: Mutex::new(db),
            db_path,
            encryption_key,
            stream_server_port: AtomicU16::new(0),
            syncing: Mutex::new(HashSet::new()),
            streams: StreamJobs::default(),
        }
    }

    pub fn conn(&self) -> Result<MutexGuard<'_, Connection>, String> {
        // A panic while holding the lock must not brick the app: recover the guard.
        Ok(self
            .db
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner()))
    }

    pub fn stream_port(&self) -> u16 {
        self.stream_server_port.load(Ordering::Relaxed)
    }

    pub fn active_source(&self, profile_id: i64) -> Result<Source, String> {
        let db = self.conn()?;
        models::profile_source::get_active_source(&db, profile_id)
            .map_err(|e| e.to_string())?
            .ok_or_else(|| NO_ACTIVE_SOURCE.to_string())
    }

    pub fn source_client(&self, source_id: i64) -> Result<XtreamClient, String> {
        let db = self.conn()?;
        let source = models::source::get_by_id(&db, source_id).map_err(|e| e.to_string())?;
        let password = models::source::get_decrypted_password(&db, source.id, &self.encryption_key)
            .map_err(|e| e.to_string())?;
        Ok(XtreamClient::new(&source.url, &source.username, &password))
    }

    /// The active source of a profile and a client authenticated against it.
    pub fn active_client(&self, profile_id: i64) -> Result<(Source, XtreamClient), String> {
        let source = self.active_source(profile_id)?;
        let client = self.source_client(source.id)?;
        Ok((source, client))
    }
}
