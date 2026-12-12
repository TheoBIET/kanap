mod commands;
pub mod errors;
pub mod models;
pub mod services;
pub mod state;

pub use state::AppState;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        // Relaunch after an update on desktop; leaving the app with Back on Android TV.
        .plugin(tauri_plugin_process::init());

    // Self-update only exists on desktop; Android builds are updated by reinstalling the APK.
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_updater::Builder::new().build());

    builder
        .setup(|app| {
            let (db, db_path) = services::database::init_db(app.handle()).expect("Failed to initialize database");
            let encryption_key =
                services::crypto::get_or_create_key(app.handle()).expect("Failed to initialize encryption key");
            app.manage(AppState::new(db, db_path, encryption_key));

            if let Ok(cache_dir) = app.path().app_cache_dir() {
                services::stream_server::init_streams_dir(cache_dir);
            }
            services::stream_server::clean_streams_cache();

            let app_handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                let port = services::stream_server::start_stream_server().await;
                app_handle
                    .state::<AppState>()
                    .stream_server_port
                    .store(port, std::sync::atomic::Ordering::Relaxed);
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // Auth
            commands::auth::is_first_launch,
            commands::auth::setup_admin,
            // Profiles
            commands::profiles::get_profiles,
            commands::profiles::create_profile,
            commands::profiles::update_profile,
            commands::profiles::delete_profile,
            commands::profiles::verify_pin,
            // Settings
            commands::settings::save_app_settings,
            commands::settings::get_app_settings,
            commands::settings::get_active_categories,
            commands::settings::set_active_categories,
            commands::settings::get_system_locale,
            commands::settings::get_storage_info,
            commands::settings::clear_sync_data,
            commands::settings::reset_app,
            // Sources
            commands::sources::get_sources,
            commands::sources::create_source,
            commands::sources::update_source,
            commands::sources::delete_source,
            commands::sources::test_source_connection,
            commands::sources::assign_source_to_profile,
            commands::sources::unassign_source_from_profile,
            commands::sources::set_active_source,
            commands::sources::get_profile_sources,
            commands::sources::fetch_categories_only,
            commands::sources::fetch_saved_source_categories,
            commands::sources::test_saved_source,
            commands::sources::get_active_source_id,
            // Live
            commands::live::get_live_categories,
            commands::live::get_live_streams,
            commands::live::search_live_streams,
            commands::live::get_live_player_streams,
            commands::live::get_live_stream_by_id,
            commands::live::get_short_epg,
            // VOD
            commands::vod::get_vod_categories,
            commands::vod::get_vod_streams,
            commands::vod::search_vod_streams,
            commands::vod::get_vod_stream_by_id,
            commands::vod::get_vod_info,
            // Series
            commands::series::get_series_categories,
            commands::series::get_series_list,
            commands::series::search_series,
            commands::series::get_series_info,
            // Sync
            commands::sync::sync_source,
            commands::sync::sync_source_active,
            commands::sync::needs_sync,
            commands::sync::get_source_stats,
            // Stream proxy
            commands::stream::prepare_playback,
            commands::stream::stop_playback,
            // TMDB
            commands::tmdb::save_tmdb_api_key,
            commands::tmdb::get_tmdb_api_key,
            commands::tmdb::has_tmdb_api_key,
            commands::tmdb::test_tmdb_api_key,
            commands::tmdb::get_home_rows,
            commands::tmdb::get_tmdb_movie_detail,
            commands::tmdb::get_tmdb_tv_detail,
            commands::tmdb::get_sources_for_tmdb_id,
            commands::tmdb::get_tmdb_trailer,
            // Watchlist
            commands::watchlist::save_watch_progress,
            commands::watchlist::get_watch_progress,
            commands::watchlist::get_series_progress,
            commands::watchlist::get_continue_watching,
            commands::watchlist::get_watch_again,
            commands::watchlist::toggle_favorite,
            commands::watchlist::is_favorite,
            commands::watchlist::get_favorites,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                // Never leave an ffmpeg process downloading after quitting.
                if let Some(state) = app.try_state::<AppState>() {
                    state.streams.stop_all();
                }
            }
        });
}
