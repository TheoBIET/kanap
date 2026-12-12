mod commands;
pub mod errors;
pub mod models;
pub mod services;

use std::sync::Mutex;
use tauri::Manager;

pub struct AppState {
    pub db: Mutex<rusqlite::Connection>,
    pub encryption_key: [u8; 32],
    pub stream_server_port: std::sync::atomic::AtomicU16,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let db =
                services::database::init_db(app.handle()).expect("Failed to initialize database");

            let encryption_key = services::crypto::get_or_create_key(app.handle())
                .expect("Failed to initialize encryption key");

            let state = AppState {
                db: Mutex::new(db),
                encryption_key,
                stream_server_port: std::sync::atomic::AtomicU16::new(0),
            };
            app.manage(state);

            // Clean HLS cache from previous session
            services::stream_server::clean_streams_cache();

            // Start local stream proxy server in async context
            let app_handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                let port = services::stream_server::start_stream_server().await;
                eprintln!("Stream proxy server started on port {}", port);
                let state = app_handle.state::<AppState>();
                state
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
            // Live
            commands::live::get_live_categories,
            commands::live::get_live_streams,
            commands::live::search_live_streams,
            commands::live::get_live_player_streams,
            commands::live::get_live_stream_by_id,
            commands::live::get_live_stream_url,
            commands::live::get_short_epg,
            // VOD
            commands::vod::get_vod_categories,
            commands::vod::get_vod_streams,
            commands::vod::search_vod_streams,
            commands::vod::get_vod_stream_by_id,
            commands::vod::get_vod_info,
            commands::vod::get_vod_stream_url,
            // Series
            commands::series::get_series_categories,
            commands::series::get_series_list,
            commands::series::search_series,
            commands::series::get_series_info,
            commands::series::get_series_stream_url,
            // Sync
            commands::sync::sync_source,
            commands::sync::sync_source_active,
            commands::sync::needs_sync,
            commands::sync::get_source_stats,
            // Stream proxy
            commands::stream::get_proxy_url,
            commands::stream::prepare_stream,
            // TMDB
            commands::tmdb::save_tmdb_api_key,
            commands::tmdb::get_tmdb_api_key,
            commands::tmdb::test_tmdb_api_key,
            commands::tmdb::get_home_rows,
            commands::tmdb::get_tmdb_movie_detail,
            commands::tmdb::get_tmdb_tv_detail,
            commands::tmdb::get_tmdb_tv_season,
            commands::tmdb::get_sources_for_tmdb_id,
            commands::tmdb::get_tmdb_trailer,
            // Watchlist
            commands::watchlist::save_watch_progress,
            commands::watchlist::get_watch_progress,
            commands::watchlist::get_continue_watching,
            commands::watchlist::get_watch_again,
            commands::watchlist::toggle_favorite,
            commands::watchlist::is_favorite,
            commands::watchlist::get_favorites,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
