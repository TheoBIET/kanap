use crate::models::profile;
use crate::models::Profile;
use crate::AppState;
use tauri::State;

#[tauri::command]
pub fn get_profiles(state: State<'_, AppState>) -> Result<Vec<Profile>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    profile::get_all(&db).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_profile(
    state: State<'_, AppState>,
    name: String,
    avatar: Option<String>,
    pin: Option<String>,
    is_admin: bool,
    avatar_style: Option<String>,
    avatar_seed: Option<String>,
    hide_adult: Option<bool>,
    accent_color: Option<String>,
) -> Result<Profile, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    profile::create(
        &db,
        &name,
        avatar.as_deref(),
        is_admin,
        pin.as_deref(),
        avatar_style.as_deref(),
        avatar_seed.as_deref(),
        hide_adult.unwrap_or(false),
        accent_color.as_deref(),
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn update_profile(
    state: State<'_, AppState>,
    id: i64,
    name: Option<String>,
    avatar: Option<String>,
    pin: Option<String>,
    avatar_style: Option<String>,
    avatar_seed: Option<String>,
    hide_adult: Option<bool>,
    accent_color: Option<String>,
) -> Result<Profile, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    profile::update(
        &db,
        id,
        name.as_deref(),
        avatar.as_deref(),
        pin.as_deref(),
        avatar_style.as_deref(),
        avatar_seed.as_deref(),
        hide_adult,
        accent_color.as_deref(),
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_profile(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    profile::delete(&db, id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn verify_pin(
    state: State<'_, AppState>,
    profile_id: i64,
    pin: String,
) -> Result<bool, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    profile::verify_pin(&db, profile_id, &pin).map_err(|e| e.to_string())
}
