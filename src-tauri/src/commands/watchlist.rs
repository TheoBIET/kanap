use crate::models;
use crate::models::tmdb::{ContinueWatchingItem, FavoriteItem, WatchAgainItem};
use crate::AppState;
use rusqlite::params;
use serde::Serialize;
use tauri::State;

#[derive(Serialize)]
pub struct WatchProgress {
    pub progress: f64,
    pub duration: f64,
}

#[tauri::command]
pub fn save_watch_progress(
    state: State<'_, AppState>,
    profile_id: i64,
    stream_id: i64,
    stream_type: String,
    progress: f64,
    duration: f64,
) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;

    // Check if entry exists
    let exists: bool = db
        .query_row(
            "SELECT COUNT(*) > 0 FROM watch_history WHERE profile_id = ?1 AND stream_id = ?2 AND stream_type = ?3",
            params![profile_id, stream_id, stream_type],
            |row| row.get(0),
        )
        .unwrap_or(false);

    if exists {
        db.execute(
            "UPDATE watch_history SET progress = ?1, duration = ?2, last_watched = datetime('now') WHERE profile_id = ?3 AND stream_id = ?4 AND stream_type = ?5",
            params![progress, duration, profile_id, stream_id, stream_type],
        )
        .map_err(|e| e.to_string())?;
    } else {
        db.execute(
            "INSERT INTO watch_history (profile_id, stream_id, stream_type, progress, duration, last_watched) VALUES (?1, ?2, ?3, ?4, ?5, datetime('now'))",
            params![profile_id, stream_id, stream_type, progress, duration],
        )
        .map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[tauri::command]
pub fn get_watch_progress(
    state: State<'_, AppState>,
    profile_id: i64,
    stream_id: i64,
    stream_type: String,
) -> Result<Option<WatchProgress>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let progress = db
        .query_row(
            "SELECT progress, duration FROM watch_history WHERE profile_id = ?1 AND stream_id = ?2 AND stream_type = ?3",
            params![profile_id, stream_id, stream_type],
            |row| {
                Ok(WatchProgress {
                    progress: row.get(0)?,
                    duration: row.get(1)?,
                })
            },
        )
        .ok();

    Ok(progress)
}

#[tauri::command]
pub fn get_continue_watching(
    state: State<'_, AppState>,
    profile_id: i64,
) -> Result<Vec<ContinueWatchingItem>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let source = models::profile_source::get_active_source(&db, profile_id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "No active source".to_string())?;

    let mut items: Vec<ContinueWatchingItem> = Vec::new();

    // VOD continue watching
    let mut stmt = db
        .prepare(
            "SELECT wh.stream_id, wh.progress, wh.duration, v.name, v.stream_icon, v.tmdb
             FROM watch_history wh
             JOIN vod_streams v ON v.stream_id = wh.stream_id AND v.source_id = ?1
             WHERE wh.profile_id = ?2 AND wh.stream_type = 'vod'
               AND wh.progress > 30 AND wh.duration > 0
               AND (wh.progress / wh.duration) < 0.9
             ORDER BY wh.last_watched DESC
             LIMIT 20",
        )
        .map_err(|e| e.to_string())?;

    let vod_items = stmt
        .query_map(params![source.id, profile_id], |row| {
            Ok(ContinueWatchingItem {
                stream_id: row.get(0)?,
                stream_type: "vod".to_string(),
                progress: row.get(1)?,
                duration: row.get(2)?,
                name: row.get(3)?,
                poster_path: row.get::<_, String>(4).unwrap_or_default(),
                tmdb_id: row
                    .get::<_, String>(5)
                    .unwrap_or_default()
                    .parse::<i64>()
                    .unwrap_or(0),
            })
        })
        .map_err(|e| e.to_string())?;
    items.extend(vod_items.flatten());

    // Series continue watching
    let mut stmt = db
        .prepare(
            "SELECT wh.stream_id, wh.progress, wh.duration, s.name, s.cover, s.tmdb
             FROM watch_history wh
             JOIN series_list s ON s.series_id = wh.stream_id AND s.source_id = ?1
             WHERE wh.profile_id = ?2 AND wh.stream_type = 'series'
               AND wh.progress > 30 AND wh.duration > 0
               AND (wh.progress / wh.duration) < 0.9
             ORDER BY wh.last_watched DESC
             LIMIT 20",
        )
        .map_err(|e| e.to_string())?;

    let series_items = stmt
        .query_map(params![source.id, profile_id], |row| {
            Ok(ContinueWatchingItem {
                stream_id: row.get(0)?,
                stream_type: "series".to_string(),
                progress: row.get(1)?,
                duration: row.get(2)?,
                name: row.get(3)?,
                poster_path: row.get::<_, String>(4).unwrap_or_default(),
                tmdb_id: row
                    .get::<_, String>(5)
                    .unwrap_or_default()
                    .parse::<i64>()
                    .unwrap_or(0),
            })
        })
        .map_err(|e| e.to_string())?;
    items.extend(series_items.flatten());

    // Sort by last_watched (most recent first) — already sorted per query, but merge
    items.truncate(20);
    Ok(items)
}

#[tauri::command]
pub fn get_watch_again(
    state: State<'_, AppState>,
    profile_id: i64,
) -> Result<Vec<WatchAgainItem>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let source = models::profile_source::get_active_source(&db, profile_id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "No active source".to_string())?;

    let mut items: Vec<WatchAgainItem> = Vec::new();

    // VOD watch again
    let mut stmt = db
        .prepare(
            "SELECT wh.stream_id, v.name, v.stream_icon, v.tmdb
             FROM watch_history wh
             JOIN vod_streams v ON v.stream_id = wh.stream_id AND v.source_id = ?1
             WHERE wh.profile_id = ?2 AND wh.stream_type = 'vod'
               AND wh.duration > 0 AND (wh.progress / wh.duration) >= 0.9
             ORDER BY wh.last_watched DESC
             LIMIT 20",
        )
        .map_err(|e| e.to_string())?;

    let vod_items = stmt
        .query_map(params![source.id, profile_id], |row| {
            Ok(WatchAgainItem {
                stream_id: row.get(0)?,
                stream_type: "vod".to_string(),
                name: row.get(1)?,
                poster_path: row.get::<_, String>(2).unwrap_or_default(),
                tmdb_id: row
                    .get::<_, String>(3)
                    .unwrap_or_default()
                    .parse::<i64>()
                    .unwrap_or(0),
            })
        })
        .map_err(|e| e.to_string())?;
    items.extend(vod_items.flatten());

    items.truncate(20);
    Ok(items)
}

#[tauri::command]
pub fn toggle_favorite(
    state: State<'_, AppState>,
    profile_id: i64,
    stream_id: i64,
    stream_type: String,
) -> Result<bool, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;

    let exists: bool = db
        .query_row(
            "SELECT COUNT(*) > 0 FROM favorites WHERE profile_id = ?1 AND stream_id = ?2 AND stream_type = ?3",
            params![profile_id, stream_id, stream_type],
            |row| row.get(0),
        )
        .unwrap_or(false);

    if exists {
        db.execute(
            "DELETE FROM favorites WHERE profile_id = ?1 AND stream_id = ?2 AND stream_type = ?3",
            params![profile_id, stream_id, stream_type],
        )
        .map_err(|e| e.to_string())?;
        Ok(false) // no longer favorite
    } else {
        db.execute(
            "INSERT INTO favorites (profile_id, stream_id, stream_type) VALUES (?1, ?2, ?3)",
            params![profile_id, stream_id, stream_type],
        )
        .map_err(|e| e.to_string())?;
        Ok(true) // now a favorite
    }
}

#[tauri::command]
pub fn is_favorite(
    state: State<'_, AppState>,
    profile_id: i64,
    stream_id: i64,
    stream_type: String,
) -> Result<bool, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let exists: bool = db
        .query_row(
            "SELECT COUNT(*) > 0 FROM favorites WHERE profile_id = ?1 AND stream_id = ?2 AND stream_type = ?3",
            params![profile_id, stream_id, stream_type],
            |row| row.get(0),
        )
        .unwrap_or(false);
    Ok(exists)
}

#[tauri::command]
pub fn get_favorites(
    state: State<'_, AppState>,
    profile_id: i64,
) -> Result<Vec<FavoriteItem>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let source = models::profile_source::get_active_source(&db, profile_id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "No active source".to_string())?;

    let mut items: Vec<FavoriteItem> = Vec::new();

    // VOD favorites
    let mut stmt = db
        .prepare(
            "SELECT f.stream_id, v.name, v.stream_icon, v.tmdb
             FROM favorites f
             JOIN vod_streams v ON v.stream_id = f.stream_id AND v.source_id = ?1
             WHERE f.profile_id = ?2 AND f.stream_type = 'vod'
             ORDER BY f.added_at DESC",
        )
        .map_err(|e| e.to_string())?;

    let vod_items = stmt
        .query_map(params![source.id, profile_id], |row| {
            Ok(FavoriteItem {
                stream_id: row.get(0)?,
                stream_type: "vod".to_string(),
                name: row.get(1)?,
                poster_path: row.get::<_, String>(2).unwrap_or_default(),
                tmdb_id: row
                    .get::<_, String>(3)
                    .unwrap_or_default()
                    .parse::<i64>()
                    .unwrap_or(0),
            })
        })
        .map_err(|e| e.to_string())?;
    items.extend(vod_items.flatten());

    // Series favorites
    let mut stmt = db
        .prepare(
            "SELECT f.stream_id, s.name, s.cover, s.tmdb
             FROM favorites f
             JOIN series_list s ON s.series_id = f.stream_id AND s.source_id = ?1
             WHERE f.profile_id = ?2 AND f.stream_type = 'series'
             ORDER BY f.added_at DESC",
        )
        .map_err(|e| e.to_string())?;

    let series_items = stmt
        .query_map(params![source.id, profile_id], |row| {
            Ok(FavoriteItem {
                stream_id: row.get(0)?,
                stream_type: "series".to_string(),
                name: row.get(1)?,
                poster_path: row.get::<_, String>(2).unwrap_or_default(),
                tmdb_id: row
                    .get::<_, String>(3)
                    .unwrap_or_default()
                    .parse::<i64>()
                    .unwrap_or(0),
            })
        })
        .map_err(|e| e.to_string())?;
    items.extend(series_items.flatten());

    Ok(items)
}
