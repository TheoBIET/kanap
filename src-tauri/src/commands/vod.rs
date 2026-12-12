use crate::models::xtream::{VodInfo, VodStream, XtreamCategory};
use crate::models::PaginatedResponse;
use crate::services::catalog::{self, Kind, ListFilter, Page};
use crate::AppState;
use tauri::State;

#[tauri::command(async)]
pub fn get_vod_categories(
    state: State<'_, AppState>,
    profile_id: i64,
) -> Result<Vec<XtreamCategory>, String> {
    let source = state.active_source(profile_id)?;
    let db = state.conn()?;
    let hide_adult = catalog::hide_adult(&db, profile_id);
    catalog::categories(&db, source.id, Kind::Vod, hide_adult).map_err(|e| e.to_string())
}

fn list_vod(
    state: &AppState,
    profile_id: i64,
    filter: ListFilter,
    page: Page,
) -> Result<PaginatedResponse<VodStream>, String> {
    let source = state.active_source(profile_id)?;
    let db = state.conn()?;
    let hide_adult = catalog::hide_adult(&db, profile_id);
    catalog::list(&db, source.id, Kind::Vod, hide_adult, &filter, page).map_err(|e| e.to_string())
}

#[tauri::command(async)]
pub fn get_vod_streams(
    state: State<'_, AppState>,
    profile_id: i64,
    category_id: String,
    page: u32,
    page_size: u32,
) -> Result<PaginatedResponse<VodStream>, String> {
    let filter = ListFilter {
        category_id: Some(&category_id),
        query: None,
    };
    list_vod(&state, profile_id, filter, Page::new(page, page_size))
}

#[tauri::command(async)]
pub fn search_vod_streams(
    state: State<'_, AppState>,
    profile_id: i64,
    query: String,
    page: u32,
    page_size: u32,
) -> Result<PaginatedResponse<VodStream>, String> {
    let filter = ListFilter {
        category_id: None,
        query: Some(&query),
    };
    list_vod(&state, profile_id, filter, Page::new(page, page_size))
}

#[tauri::command(async)]
pub fn get_vod_stream_by_id(
    state: State<'_, AppState>,
    profile_id: i64,
    stream_id: i64,
) -> Result<Option<VodStream>, String> {
    let source = state.active_source(profile_id)?;
    let db = state.conn()?;
    catalog::by_id(&db, source.id, Kind::Vod, stream_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_vod_info(
    state: State<'_, AppState>,
    profile_id: i64,
    vod_id: i64,
) -> Result<VodInfo, String> {
    let (_, client) = state.active_client(profile_id)?;
    client.get_vod_info(vod_id).await.map_err(|e| e.to_string())
}
