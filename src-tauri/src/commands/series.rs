use crate::models::xtream::{Series, SeriesInfo, XtreamCategory};
use crate::models::PaginatedResponse;
use crate::services::catalog::{self, Kind, ListFilter, Page};
use crate::AppState;
use tauri::State;

#[tauri::command(async)]
pub fn get_series_categories(
    state: State<'_, AppState>,
    profile_id: i64,
) -> Result<Vec<XtreamCategory>, String> {
    let source = state.active_source(profile_id)?;
    let db = state.conn()?;
    let hide_adult = catalog::hide_adult(&db, profile_id);
    catalog::categories(&db, source.id, Kind::Series, hide_adult).map_err(|e| e.to_string())
}

fn list_series(
    state: &AppState,
    profile_id: i64,
    filter: ListFilter,
    page: Page,
) -> Result<PaginatedResponse<Series>, String> {
    let source = state.active_source(profile_id)?;
    let db = state.conn()?;
    let hide_adult = catalog::hide_adult(&db, profile_id);
    catalog::list(&db, source.id, Kind::Series, hide_adult, &filter, page)
        .map_err(|e| e.to_string())
}

#[tauri::command(async)]
pub fn get_series_list(
    state: State<'_, AppState>,
    profile_id: i64,
    category_id: String,
    page: u32,
    page_size: u32,
) -> Result<PaginatedResponse<Series>, String> {
    let filter = ListFilter {
        category_id: Some(&category_id),
        query: None,
    };
    list_series(&state, profile_id, filter, Page::new(page, page_size))
}

#[tauri::command(async)]
pub fn search_series(
    state: State<'_, AppState>,
    profile_id: i64,
    query: String,
    page: u32,
    page_size: u32,
) -> Result<PaginatedResponse<Series>, String> {
    let filter = ListFilter {
        category_id: None,
        query: Some(&query),
    };
    list_series(&state, profile_id, filter, Page::new(page, page_size))
}

#[tauri::command]
pub async fn get_series_info(
    state: State<'_, AppState>,
    profile_id: i64,
    series_id: i64,
) -> Result<SeriesInfo, String> {
    let (_, client) = state.active_client(profile_id)?;
    client
        .get_series_info(series_id)
        .await
        .map_err(|e| e.to_string())
}
