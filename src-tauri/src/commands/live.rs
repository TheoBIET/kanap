use crate::models::xtream::{LiveStream, ShortEpgResponse, XtreamCategory};
use crate::models::PaginatedResponse;
use crate::services::catalog::{self, Kind, ListFilter, Page};
use crate::AppState;
use tauri::State;

#[tauri::command(async)]
pub fn get_live_categories(
    state: State<'_, AppState>,
    profile_id: i64,
) -> Result<Vec<XtreamCategory>, String> {
    let source = state.active_source(profile_id)?;
    let db = state.conn()?;
    let hide_adult = catalog::hide_adult(&db, profile_id);
    catalog::categories(&db, source.id, Kind::Live, hide_adult).map_err(|e| e.to_string())
}

fn list_live(
    state: &AppState,
    profile_id: i64,
    filter: ListFilter,
    page: Page,
) -> Result<PaginatedResponse<LiveStream>, String> {
    let source = state.active_source(profile_id)?;
    let db = state.conn()?;
    let hide_adult = catalog::hide_adult(&db, profile_id);
    catalog::list(&db, source.id, Kind::Live, hide_adult, &filter, page).map_err(|e| e.to_string())
}

#[tauri::command(async)]
pub fn get_live_streams(
    state: State<'_, AppState>,
    profile_id: i64,
    category_id: String,
    page: u32,
    page_size: u32,
) -> Result<PaginatedResponse<LiveStream>, String> {
    let filter = ListFilter {
        category_id: Some(&category_id),
        query: None,
    };
    list_live(&state, profile_id, filter, Page::new(page, page_size))
}

#[tauri::command(async)]
pub fn search_live_streams(
    state: State<'_, AppState>,
    profile_id: i64,
    query: String,
    page: u32,
    page_size: u32,
) -> Result<PaginatedResponse<LiveStream>, String> {
    let filter = ListFilter {
        category_id: None,
        query: Some(&query),
    };
    list_live(&state, profile_id, filter, Page::new(page, page_size))
}

/// Channels shown in the player's zapping list (same order as the Live page).
#[tauri::command(async)]
pub fn get_live_player_streams(
    state: State<'_, AppState>,
    profile_id: i64,
    category_id: Option<String>,
    query: Option<String>,
    limit: Option<u32>,
) -> Result<Vec<LiveStream>, String> {
    let filter = ListFilter {
        category_id: category_id.as_deref().filter(|id| !id.is_empty()),
        query: query.as_deref(),
    };
    let page = Page::new(1, limit.unwrap_or(200));
    list_live(&state, profile_id, filter, page).map(|response| response.items)
}

#[tauri::command(async)]
pub fn get_live_stream_by_id(
    state: State<'_, AppState>,
    profile_id: i64,
    stream_id: i64,
) -> Result<Option<LiveStream>, String> {
    let source = state.active_source(profile_id)?;
    let db = state.conn()?;
    catalog::by_id(&db, source.id, Kind::Live, stream_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_short_epg(
    state: State<'_, AppState>,
    profile_id: i64,
    stream_id: i64,
    limit: Option<i32>,
) -> Result<ShortEpgResponse, String> {
    let (_, client) = state.active_client(profile_id)?;
    client
        .get_short_epg(stream_id, limit)
        .await
        .map_err(|e| e.to_string())
}
