use crate::models;
use crate::models::xtream::{VodInfo, VodStream, XtreamCategory};
use crate::models::PaginatedResponse;
use crate::services::xtream_client::XtreamClient;
use crate::AppState;
use rusqlite::params;
use tauri::State;

#[tauri::command]
pub fn get_vod_categories(
    state: State<'_, AppState>,
    profile_id: i64,
) -> Result<Vec<XtreamCategory>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let source = models::profile_source::get_active_source(&db, profile_id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "No active source for this profile".to_string())?;

    let mut stmt = db
        .prepare(
            "SELECT category_id, category_name, parent_id FROM vod_categories WHERE source_id = ?1
             AND (
                 NOT EXISTS (SELECT 1 FROM active_categories WHERE source_id = ?1 AND category_type = 'vod')
                 OR category_id IN (SELECT category_id FROM active_categories WHERE source_id = ?1 AND category_type = 'vod')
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
pub fn get_vod_streams(
    state: State<'_, AppState>,
    profile_id: i64,
    category_id: String,
    page: u32,
    page_size: u32,
) -> Result<PaginatedResponse<VodStream>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let source = models::profile_source::get_active_source(&db, profile_id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "No active source for this profile".to_string())?;

    let offset = (page - 1) * page_size;

    let total: u64 = db
        .query_row(
            "SELECT COUNT(*) FROM vod_streams WHERE source_id = ?1 AND category_id = ?2
             AND (
                 NOT EXISTS (SELECT 1 FROM active_categories WHERE source_id = ?1 AND category_type = 'vod')
                 OR category_id IN (SELECT category_id FROM active_categories WHERE source_id = ?1 AND category_type = 'vod')
             )",
            params![source.id, category_id],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;

    let mut stmt = db
        .prepare(
            "SELECT data_json FROM vod_streams WHERE source_id = ?1 AND category_id = ?2
             AND (
                 NOT EXISTS (SELECT 1 FROM active_categories WHERE source_id = ?1 AND category_type = 'vod')
                 OR category_id IN (SELECT category_id FROM active_categories WHERE source_id = ?1 AND category_type = 'vod')
             )
             LIMIT ?3 OFFSET ?4",
        )
        .map_err(|e| e.to_string())?;

    let items = stmt
        .query_map(params![source.id, category_id, page_size, offset], |row| {
            let json: String = row.get(0)?;
            Ok(json)
        })
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .filter_map(|json| serde_json::from_str::<VodStream>(&json).ok())
        .collect();

    Ok(PaginatedResponse {
        items,
        total,
        page,
        page_size,
    })
}

#[tauri::command]
pub fn search_vod_streams(
    state: State<'_, AppState>,
    profile_id: i64,
    query: String,
    page: u32,
    page_size: u32,
) -> Result<PaginatedResponse<VodStream>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let source = models::profile_source::get_active_source(&db, profile_id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "No active source for this profile".to_string())?;

    let offset = (page - 1) * page_size;
    let search_pattern = format!("%{}%", query);

    let total: u64 = db
        .query_row(
            "SELECT COUNT(*) FROM vod_streams WHERE source_id = ?1 AND name LIKE ?2
             AND (
                 NOT EXISTS (SELECT 1 FROM active_categories WHERE source_id = ?1 AND category_type = 'vod')
                 OR category_id IN (SELECT category_id FROM active_categories WHERE source_id = ?1 AND category_type = 'vod')
             )",
            params![source.id, search_pattern],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;

    let mut stmt = db
        .prepare(
            "SELECT data_json FROM vod_streams WHERE source_id = ?1 AND name LIKE ?2
             AND (
                 NOT EXISTS (SELECT 1 FROM active_categories WHERE source_id = ?1 AND category_type = 'vod')
                 OR category_id IN (SELECT category_id FROM active_categories WHERE source_id = ?1 AND category_type = 'vod')
             )
             LIMIT ?3 OFFSET ?4",
        )
        .map_err(|e| e.to_string())?;

    let items = stmt
        .query_map(
            params![source.id, search_pattern, page_size, offset],
            |row| {
                let json: String = row.get(0)?;
                Ok(json)
            },
        )
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .filter_map(|json| serde_json::from_str::<VodStream>(&json).ok())
        .collect();

    Ok(PaginatedResponse {
        items,
        total,
        page,
        page_size,
    })
}

#[tauri::command]
pub fn get_vod_stream_by_id(
    state: State<'_, AppState>,
    profile_id: i64,
    stream_id: i64,
) -> Result<Option<VodStream>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let source = models::profile_source::get_active_source(&db, profile_id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "No active source for this profile".to_string())?;

    let result: Option<String> = db
        .query_row(
            "SELECT data_json FROM vod_streams WHERE source_id = ? AND stream_id = ?",
            params![source.id, stream_id],
            |row| row.get(0),
        )
        .ok();

    Ok(result.and_then(|json| serde_json::from_str::<VodStream>(&json).ok()))
}

#[tauri::command]
pub async fn get_vod_info(
    state: State<'_, AppState>,
    profile_id: i64,
    vod_id: i64,
) -> Result<VodInfo, String> {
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
    client.get_vod_info(vod_id).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_vod_stream_url(
    state: State<'_, AppState>,
    profile_id: i64,
    stream_id: i64,
    extension: String,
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

    let client = XtreamClient::new(&url, &username, &password);
    Ok(client.get_vod_stream_url(stream_id, &extension))
}
