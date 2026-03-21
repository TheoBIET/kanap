use crate::AppState;
use rusqlite::params;
use serde::Serialize;
use tauri::State;

#[derive(Serialize)]
pub struct SourceStats {
    pub last_sync_at: Option<String>,
    pub live_count: u64,
    pub vod_count: u64,
    pub series_count: u64,
    pub vod_tmdb_percent: f64,
    pub series_tmdb_percent: f64,
}

#[tauri::command]
pub async fn sync_source(
    app_handle: tauri::AppHandle,
    _state: State<'_, AppState>,
    source_id: i64,
) -> Result<(), String> {
    crate::services::sync::run_sync(&app_handle, source_id).await
}

#[tauri::command]
pub async fn sync_source_active(
    app_handle: tauri::AppHandle,
    _state: State<'_, AppState>,
    source_id: i64,
) -> Result<(), String> {
    crate::services::sync::run_sync_active(&app_handle, source_id).await
}

#[tauri::command]
pub fn needs_sync(state: State<'_, AppState>, source_id: i64) -> Result<bool, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let last_sync: Option<String> = db
        .query_row(
            "SELECT last_sync_at FROM sources WHERE id = ?",
            params![source_id],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;
    Ok(last_sync.is_none())
}

#[tauri::command]
pub fn get_source_stats(
    state: State<'_, AppState>,
    source_id: i64,
) -> Result<SourceStats, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let stats = db
        .query_row(
            "SELECT last_sync_at, live_count, vod_count, series_count, vod_tmdb_count, series_tmdb_count FROM sources WHERE id = ?",
            params![source_id],
            |row| {
                let live_count: i64 = row.get(1)?;
                let vod_count: i64 = row.get(2)?;
                let series_count: i64 = row.get(3)?;
                let vod_tmdb_count: i64 = row.get(4)?;
                let series_tmdb_count: i64 = row.get(5)?;
                Ok(SourceStats {
                    last_sync_at: row.get(0)?,
                    live_count: live_count as u64,
                    vod_count: vod_count as u64,
                    series_count: series_count as u64,
                    vod_tmdb_percent: if vod_count > 0 {
                        (vod_tmdb_count as f64 / vod_count as f64) * 100.0
                    } else {
                        0.0
                    },
                    series_tmdb_percent: if series_count > 0 {
                        (series_tmdb_count as f64 / series_count as f64) * 100.0
                    } else {
                        0.0
                    },
                })
            },
        )
        .map_err(|e| e.to_string())?;
    Ok(stats)
}
