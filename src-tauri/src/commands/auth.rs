use crate::models::profile;
use crate::models::Profile;
use crate::AppState;
use tauri::State;

#[tauri::command]
pub fn is_first_launch(state: State<'_, AppState>) -> Result<bool, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let has_admin = profile::has_any_admin(&db).map_err(|e| e.to_string())?;
    Ok(!has_admin)
}

#[tauri::command]
pub fn setup_admin(
    state: State<'_, AppState>,
    name: String,
    avatar: Option<String>,
    pin: Option<String>,
) -> Result<Profile, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;

    // Check if admin already exists
    let has_admin = profile::has_any_admin(&db).map_err(|e| e.to_string())?;
    if has_admin {
        return Err("Admin profile already exists".to_string());
    }

    let created = profile::create(
        &db,
        &name,
        avatar.as_deref(),
        true,
        pin.as_deref(),
        None,
        None,
        false,
        None,
    )
    .map_err(|e| e.to_string())?;

    Ok(created)
}
