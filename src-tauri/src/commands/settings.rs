use crate::AppState;
use rusqlite::params;
use serde::Serialize;
use std::collections::HashMap;
use tauri::State;

#[tauri::command(async)]
pub fn save_app_settings(
    state: State<'_, AppState>,
    settings: HashMap<String, String>,
) -> Result<(), String> {
    let db = state.conn()?;
    for (key, value) in &settings {
        db.execute(
            "INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)",
            params![key, value],
        )
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command(async)]
pub fn get_app_settings(state: State<'_, AppState>) -> Result<HashMap<String, String>, String> {
    let db = state.conn()?;
    let mut stmt = db
        .prepare("SELECT key, value FROM app_settings")
        .map_err(|e| e.to_string())?;
    let settings = stmt
        .query_map([], |row| {
            let key: String = row.get(0)?;
            let value: String = row.get(1)?;
            Ok((key, value))
        })
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();
    Ok(settings)
}

#[tauri::command(async)]
pub fn get_active_categories(
    state: State<'_, AppState>,
    source_id: i64,
    category_type: String,
) -> Result<Vec<String>, String> {
    let db = state.conn()?;
    let mut stmt = db
        .prepare(
            "SELECT category_id FROM active_categories WHERE source_id = ? AND category_type = ?",
        )
        .map_err(|e| e.to_string())?;
    let ids = stmt
        .query_map(params![source_id, category_type], |row| row.get(0))
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();
    Ok(ids)
}

#[tauri::command(async)]
pub fn set_active_categories(
    state: State<'_, AppState>,
    source_id: i64,
    category_type: String,
    category_ids: Vec<String>,
) -> Result<(), String> {
    let mut db = state.conn()?;
    let tx = db.transaction().map_err(|e| e.to_string())?;
    tx.execute(
        "DELETE FROM active_categories WHERE source_id = ? AND category_type = ?",
        params![source_id, category_type],
    )
    .map_err(|e| e.to_string())?;
    {
        let mut insert = tx
            .prepare("INSERT OR IGNORE INTO active_categories (source_id, category_type, category_id) VALUES (?, ?, ?)")
            .map_err(|e| e.to_string())?;
        for id in &category_ids {
            insert
                .execute(params![source_id, category_type, id])
                .map_err(|e| e.to_string())?;
        }
    }
    tx.commit().map_err(|e| e.to_string())
}

#[tauri::command(async)]
pub fn get_system_locale() -> Result<String, String> {
    Ok(sys_locale::get_locale().unwrap_or_else(|| "en".to_string()))
}

#[derive(Serialize)]
pub struct StorageInfo {
    pub db_size_bytes: u64,
}

#[tauri::command(async)]
pub fn get_storage_info(state: State<'_, AppState>) -> Result<StorageInfo, String> {
    // The WAL file holds recent writes until the next checkpoint: count it too.
    let wal = state.db_path.with_extension("db-wal");
    let size = |path: &std::path::Path| std::fs::metadata(path).map(|m| m.len()).unwrap_or(0);
    Ok(StorageInfo {
        db_size_bytes: size(&state.db_path) + size(&wal),
    })
}

#[tauri::command(async)]
pub fn clear_sync_data(state: State<'_, AppState>) -> Result<(), String> {
    let db = state.conn()?;
    db.execute_batch(
        "DELETE FROM live_categories;
         DELETE FROM live_streams;
         DELETE FROM vod_categories;
         DELETE FROM vod_streams;
         DELETE FROM series_categories;
         DELETE FROM series_list;
         DELETE FROM active_categories;
         DELETE FROM tmdb_cache;
         DELETE FROM tmdb_list_cache;
         UPDATE sources SET last_sync_at = NULL, live_count = 0, vod_count = 0, series_count = 0, vod_tmdb_count = 0, series_tmdb_count = 0;",
    )
    .map_err(|e| e.to_string())
}

/// Erases every profile, source and cached catalogue. The encryption key is
/// kept: the running app holds it in memory and the next setup reuses it.
#[tauri::command(async)]
pub fn reset_app(state: State<'_, AppState>) -> Result<(), String> {
    state.streams.stop_all();
    let mut db = state.conn()?;
    db.execute_batch(
        "PRAGMA foreign_keys = OFF;
         DROP TABLE IF EXISTS tmdb_list_cache;
         DROP TABLE IF EXISTS tmdb_cache;
         DROP TABLE IF EXISTS active_categories;
         DROP TABLE IF EXISTS series_list;
         DROP TABLE IF EXISTS series_categories;
         DROP TABLE IF EXISTS vod_streams;
         DROP TABLE IF EXISTS vod_categories;
         DROP TABLE IF EXISTS live_streams;
         DROP TABLE IF EXISTS live_categories;
         DROP TABLE IF EXISTS watch_history;
         DROP TABLE IF EXISTS favorites;
         DROP TABLE IF EXISTS profile_sources;
         DROP TABLE IF EXISTS sources;
         DROP TABLE IF EXISTS profiles;
         DROP TABLE IF EXISTS app_settings;
         PRAGMA foreign_keys = ON;
         PRAGMA user_version = 0;",
    )
    .map_err(|e| e.to_string())?;
    crate::services::database::run_migrations(&mut db).map_err(|e| e.to_string())?;
    db.execute_batch("VACUUM").map_err(|e| e.to_string())
}
