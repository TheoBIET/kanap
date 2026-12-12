use crate::models;
use crate::models::xtream::{LiveStream, ShortEpgResponse, XtreamCategory};
use crate::models::PaginatedResponse;
use crate::services::xtream_client::XtreamClient;
use crate::AppState;
use rusqlite::params;
use tauri::State;

#[tauri::command]
pub fn get_live_categories(
    state: State<'_, AppState>,
    profile_id: i64,
) -> Result<Vec<XtreamCategory>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let source = models::profile_source::get_active_source(&db, profile_id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "No active source for this profile".to_string())?;

    let mut stmt = db
        .prepare(
            "SELECT category_id, category_name, parent_id FROM live_categories WHERE source_id = ?1
             AND (
                 NOT EXISTS (SELECT 1 FROM active_categories WHERE source_id = ?1 AND category_type = 'live')
                 OR category_id IN (SELECT category_id FROM active_categories WHERE source_id = ?1 AND category_type = 'live')
             )
             ORDER BY category_name",
        )
        .map_err(|e| e.to_string())?;

    let categories = stmt
        .query_map(params![source.id], |row| {
            Ok(XtreamCategory {
                category_id: row.get(0)?,
                category_name: row.get(1)?,
                parent_id: row.get(2)?,
            })
        })
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();

    Ok(categories)
}

#[tauri::command]
pub fn get_live_streams(
    state: State<'_, AppState>,
    profile_id: i64,
    category_id: String,
    page: u32,
    page_size: u32,
) -> Result<PaginatedResponse<LiveStream>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let source = models::profile_source::get_active_source(&db, profile_id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "No active source for this profile".to_string())?;

    let hide_adult: bool = db
        .query_row(
            "SELECT hide_adult FROM profiles WHERE id = ?1",
            params![profile_id],
            |row| Ok(row.get::<_, i32>(0).unwrap_or(0) != 0),
        )
        .unwrap_or(false);
    let hide_adult_param = if hide_adult { 1 } else { 0 };

    let offset = (page - 1) * page_size;

    let total: u64 = db
        .query_row(
            "SELECT COUNT(*) FROM live_streams WHERE source_id = ?1 AND category_id = ?2
             AND (?3 = 0 OR is_adult = 0)
             AND (
                 NOT EXISTS (SELECT 1 FROM active_categories WHERE source_id = ?1 AND category_type = 'live')
                 OR category_id IN (SELECT category_id FROM active_categories WHERE source_id = ?1 AND category_type = 'live')
             )",
            params![source.id, category_id, hide_adult_param],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;

    let mut stmt = db
        .prepare(
            "SELECT data_json FROM live_streams WHERE source_id = ?1 AND category_id = ?2
             AND (?3 = 0 OR is_adult = 0)
             AND (
                 NOT EXISTS (SELECT 1 FROM active_categories WHERE source_id = ?1 AND category_type = 'live')
                 OR category_id IN (SELECT category_id FROM active_categories WHERE source_id = ?1 AND category_type = 'live')
             )
             LIMIT ?4 OFFSET ?5",
        )
        .map_err(|e| e.to_string())?;

    let items = stmt
        .query_map(
            params![source.id, category_id, hide_adult_param, page_size, offset],
            |row| {
                let json: String = row.get(0)?;
                Ok(json)
            },
        )
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .filter_map(|json| serde_json::from_str::<LiveStream>(&json).ok())
        .collect();

    Ok(PaginatedResponse {
        items,
        total,
        page,
        page_size,
    })
}

#[tauri::command]
pub fn search_live_streams(
    state: State<'_, AppState>,
    profile_id: i64,
    query: String,
    page: u32,
    page_size: u32,
) -> Result<PaginatedResponse<LiveStream>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let source = models::profile_source::get_active_source(&db, profile_id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "No active source for this profile".to_string())?;

    let hide_adult: bool = db
        .query_row(
            "SELECT hide_adult FROM profiles WHERE id = ?1",
            params![profile_id],
            |row| Ok(row.get::<_, i32>(0).unwrap_or(0) != 0),
        )
        .unwrap_or(false);
    let hide_adult_param = if hide_adult { 1 } else { 0 };

    let offset = (page - 1) * page_size;
    let search_pattern = format!("%{}%", query);

    let total: u64 = db
        .query_row(
            "SELECT COUNT(*) FROM live_streams WHERE source_id = ?1 AND name LIKE ?2
             AND (?3 = 0 OR is_adult = 0)
             AND (
                 NOT EXISTS (SELECT 1 FROM active_categories WHERE source_id = ?1 AND category_type = 'live')
                 OR category_id IN (SELECT category_id FROM active_categories WHERE source_id = ?1 AND category_type = 'live')
             )",
            params![source.id, search_pattern, hide_adult_param],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;

    let mut stmt = db
        .prepare(
            "SELECT data_json FROM live_streams WHERE source_id = ?1 AND name LIKE ?2
             AND (?3 = 0 OR is_adult = 0)
             AND (
                 NOT EXISTS (SELECT 1 FROM active_categories WHERE source_id = ?1 AND category_type = 'live')
                 OR category_id IN (SELECT category_id FROM active_categories WHERE source_id = ?1 AND category_type = 'live')
             )
             LIMIT ?4 OFFSET ?5",
        )
        .map_err(|e| e.to_string())?;

    let items = stmt
        .query_map(
            params![
                source.id,
                search_pattern,
                hide_adult_param,
                page_size,
                offset
            ],
            |row| {
                let json: String = row.get(0)?;
                Ok(json)
            },
        )
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .filter_map(|json| serde_json::from_str::<LiveStream>(&json).ok())
        .collect();

    Ok(PaginatedResponse {
        items,
        total,
        page,
        page_size,
    })
}

#[tauri::command]
pub fn get_live_player_streams(
    state: State<'_, AppState>,
    profile_id: i64,
    category_id: Option<String>,
    query: Option<String>,
    limit: Option<u32>,
) -> Result<Vec<LiveStream>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let source = models::profile_source::get_active_source(&db, profile_id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "No active source for this profile".to_string())?;

    let hide_adult: bool = db
        .query_row(
            "SELECT hide_adult FROM profiles WHERE id = ?1",
            params![profile_id],
            |row| Ok(row.get::<_, i32>(0).unwrap_or(0) != 0),
        )
        .unwrap_or(false);
    let hide_adult_param = if hide_adult { 1 } else { 0 };

    let sql = "
        SELECT data_json
        FROM live_streams
        WHERE source_id = ?1
          AND (?2 IS NULL OR category_id = ?2)
          AND (?3 IS NULL OR name LIKE ?4)
          AND (?5 = 0 OR is_adult = 0)
          AND (
            NOT EXISTS (SELECT 1 FROM active_categories WHERE source_id = ?1 AND category_type = 'live')
            OR category_id IN (SELECT category_id FROM active_categories WHERE source_id = ?1 AND category_type = 'live')
          )
        ORDER BY name
        LIMIT ?6
    ";

    let search_pattern = query
        .as_ref()
        .filter(|value| !value.trim().is_empty())
        .map(|value| format!("%{}%", value));

    let mut stmt = db.prepare(sql).map_err(|e| e.to_string())?;
    let items = stmt
        .query_map(
            params![
                source.id,
                category_id,
                search_pattern.as_deref(),
                search_pattern.as_deref(),
                hide_adult_param,
                limit.unwrap_or(200),
            ],
            |row| row.get::<_, String>(0),
        )
        .map_err(|e| e.to_string())?
        .filter_map(|row| row.ok())
        .filter_map(|json| serde_json::from_str::<LiveStream>(&json).ok())
        .collect();

    Ok(items)
}

#[tauri::command]
pub fn get_live_stream_by_id(
    state: State<'_, AppState>,
    profile_id: i64,
    stream_id: i64,
) -> Result<Option<LiveStream>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let source = models::profile_source::get_active_source(&db, profile_id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "No active source for this profile".to_string())?;

    let result: Option<String> = db
        .query_row(
            "SELECT data_json FROM live_streams WHERE source_id = ? AND stream_id = ?",
            params![source.id, stream_id],
            |row| row.get(0),
        )
        .ok();

    Ok(result.and_then(|json| serde_json::from_str::<LiveStream>(&json).ok()))
}

#[tauri::command]
pub async fn get_live_stream_url(
    state: State<'_, AppState>,
    profile_id: i64,
    stream_id: i64,
    extension: Option<String>,
) -> Result<String, String> {
    let (url, username, password) = {
        let db = state.db.lock().map_err(|e| e.to_string())?;
        let source = models::profile_source::get_active_source(&db, profile_id)
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "No active source for this profile".to_string())?;
        let password =
            models::source::get_decrypted_password(&db, source.id, &state.encryption_key)
                .map_err(|e| e.to_string())?;
        (source.url, source.username, password)
    };

    let ext = extension.unwrap_or_else(|| "m3u8".to_string());
    let client = XtreamClient::new(&url, &username, &password);
    Ok(client.get_live_stream_url(stream_id, &ext))
}

#[tauri::command]
pub async fn get_short_epg(
    state: State<'_, AppState>,
    profile_id: i64,
    stream_id: i64,
    limit: Option<i32>,
) -> Result<ShortEpgResponse, String> {
    let (url, username, password) = {
        let db = state.db.lock().map_err(|e| e.to_string())?;
        let source = models::profile_source::get_active_source(&db, profile_id)
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "No active source for this profile".to_string())?;
        let password =
            models::source::get_decrypted_password(&db, source.id, &state.encryption_key)
                .map_err(|e| e.to_string())?;
        (source.url, source.username, password)
    };

    let client = XtreamClient::new(&url, &username, &password);
    client
        .get_short_epg(stream_id, limit)
        .await
        .map_err(|e| e.to_string())
}
