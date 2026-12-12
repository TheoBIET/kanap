use crate::models::profile_source::{self, ProfileSource};
use crate::models::source;
use crate::models::xtream::XtreamCategory;
use crate::models::Source;
use crate::services::xtream_client::XtreamClient;
use crate::AppState;
use serde::Serialize;
use tauri::State;

#[derive(Serialize)]
pub struct CategoriesResult {
    pub live: Vec<XtreamCategory>,
    pub vod: Vec<XtreamCategory>,
    pub series: Vec<XtreamCategory>,
}

#[tauri::command]
pub fn get_sources(state: State<'_, AppState>) -> Result<Vec<Source>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    source::get_all(&db).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_source(
    state: State<'_, AppState>,
    name: String,
    url: String,
    username: String,
    password: String,
) -> Result<Source, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    source::create(
        &db,
        &name,
        &url,
        &username,
        &password,
        &state.encryption_key,
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn update_source(
    state: State<'_, AppState>,
    id: i64,
    name: Option<String>,
    url: Option<String>,
    username: Option<String>,
    password: Option<String>,
) -> Result<Source, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    source::update(
        &db,
        id,
        name.as_deref(),
        url.as_deref(),
        username.as_deref(),
        password.as_deref(),
        &state.encryption_key,
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_source(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    source::delete(&db, id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn test_source_connection(
    url: String,
    username: String,
    password: String,
) -> Result<serde_json::Value, String> {
    let client = XtreamClient::new(&url, &username, &password);
    let auth = client.authenticate().await.map_err(|e| e.to_string())?;
    serde_json::to_value(auth).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn assign_source_to_profile(
    state: State<'_, AppState>,
    source_id: i64,
    profile_id: i64,
) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    profile_source::assign(&db, profile_id, source_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn unassign_source_from_profile(
    state: State<'_, AppState>,
    source_id: i64,
    profile_id: i64,
) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    profile_source::unassign(&db, profile_id, source_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn set_active_source(
    state: State<'_, AppState>,
    profile_id: i64,
    source_id: i64,
) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    profile_source::set_active(&db, profile_id, source_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_profile_sources(
    state: State<'_, AppState>,
    profile_id: i64,
) -> Result<Vec<ProfileSource>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    profile_source::get_sources_for_profile(&db, profile_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn fetch_categories_only(
    url: String,
    username: String,
    password: String,
) -> Result<CategoriesResult, String> {
    let client = XtreamClient::new(&url, &username, &password);
    let live = client
        .get_live_categories()
        .await
        .map_err(|e| e.to_string())?;
    let vod = client
        .get_vod_categories()
        .await
        .map_err(|e| e.to_string())?;
    let series = client
        .get_series_categories()
        .await
        .map_err(|e| e.to_string())?;
    Ok(CategoriesResult { live, vod, series })
}
