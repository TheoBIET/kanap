use crate::errors::{AppError, Result};
use rusqlite::Connection;
use std::fs;
use tauri::Manager;

pub fn init_db(app_handle: &tauri::AppHandle) -> Result<Connection> {
    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| AppError::Database(format!("Failed to get app data dir: {}", e)))?;

    fs::create_dir_all(&app_data_dir)
        .map_err(|e| AppError::Database(format!("Failed to create app data dir: {}", e)))?;

    // Migrate data from old "xtreamed" app directory if present
    migrate_from_xtreamed(&app_data_dir);

    let db_path = app_data_dir.join("xtreamify.db");
    let conn = Connection::open(db_path)?;

    // Enable WAL mode for better concurrent read performance
    conn.execute_batch("PRAGMA journal_mode=WAL;")?;

    // Enable foreign keys
    conn.execute_batch("PRAGMA foreign_keys=ON;")?;

    run_migrations(&conn)?;

    Ok(conn)
}

/// Migrate data from the old "xtreamed" app directory to the new "xtreamify" directory.
/// Copies DB and encryption key if they exist in the old location and not yet in the new one.
fn migrate_from_xtreamed(new_data_dir: &std::path::Path) {
    let new_db = new_data_dir.join("xtreamify.db");
    // Skip if new DB already has data (non-empty file)
    if new_db.exists() && fs::metadata(&new_db).map(|m| m.len() > 0).unwrap_or(false) {
        return;
    }

    // Derive old directory path: replace "com.thbiet.xtreamify" with "com.thbiet.xtreamed"
    let old_data_dir = new_data_dir.parent().map(|p| p.join("com.thbiet.xtreamed"));

    let old_data_dir = match old_data_dir {
        Some(d) if d.exists() => d,
        _ => return,
    };

    eprintln!("Migrating data from old xtreamed directory...");

    // Copy database files
    for filename in &["xtreamed.db", "xtreamed.db-shm", "xtreamed.db-wal"] {
        let old_file = old_data_dir.join(filename);
        if old_file.exists() {
            let new_filename = filename.replace("xtreamed", "xtreamify");
            let new_file = new_data_dir.join(&new_filename);
            if let Err(e) = fs::copy(&old_file, &new_file) {
                eprintln!("Warning: failed to copy {}: {}", filename, e);
            }
        }
    }

    // Copy encryption key
    let old_key = old_data_dir.join(".encryption_key");
    let new_key = new_data_dir.join(".encryption_key");
    if old_key.exists() && !new_key.exists() {
        if let Err(e) = fs::copy(&old_key, &new_key) {
            eprintln!("Warning: failed to copy encryption key: {}", e);
        }
    }
}

pub fn run_migrations(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS profiles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            avatar TEXT,
            is_admin INTEGER NOT NULL DEFAULT 0,
            pin TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS sources (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            url TEXT NOT NULL,
            username TEXT NOT NULL,
            password_encrypted TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS profile_sources (
            profile_id INTEGER NOT NULL,
            source_id INTEGER NOT NULL,
            is_active INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY (profile_id, source_id),
            FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE,
            FOREIGN KEY (source_id) REFERENCES sources(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS favorites (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            profile_id INTEGER NOT NULL,
            stream_id INTEGER NOT NULL,
            stream_type TEXT NOT NULL,
            added_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS watch_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            profile_id INTEGER NOT NULL,
            stream_id INTEGER NOT NULL,
            stream_type TEXT NOT NULL,
            progress REAL NOT NULL DEFAULT 0,
            duration REAL NOT NULL DEFAULT 0,
            last_watched TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
        );
        ",
    )?;

    // Add sync-related columns to sources table
    let alter_statements = [
        "ALTER TABLE sources ADD COLUMN last_sync_at TEXT",
        "ALTER TABLE sources ADD COLUMN live_count INTEGER DEFAULT 0",
        "ALTER TABLE sources ADD COLUMN vod_count INTEGER DEFAULT 0",
        "ALTER TABLE sources ADD COLUMN series_count INTEGER DEFAULT 0",
        "ALTER TABLE sources ADD COLUMN vod_tmdb_count INTEGER DEFAULT 0",
        "ALTER TABLE sources ADD COLUMN series_tmdb_count INTEGER DEFAULT 0",
    ];
    for stmt in &alter_statements {
        let _ = conn.execute(stmt, []); // ignore if column already exists
    }

    // Add new profile columns
    let profile_alter_statements = [
        "ALTER TABLE profiles ADD COLUMN avatar_style TEXT DEFAULT 'adventurer'",
        "ALTER TABLE profiles ADD COLUMN avatar_seed TEXT",
        "ALTER TABLE profiles ADD COLUMN hide_adult INTEGER DEFAULT 0",
        "ALTER TABLE profiles ADD COLUMN accent_color TEXT DEFAULT '#E50914'",
    ];
    for stmt in &profile_alter_statements {
        let _ = conn.execute(stmt, []);
    }
    // Backfill avatar_seed with name for existing profiles
    let _ = conn.execute(
        "UPDATE profiles SET avatar_seed = name WHERE avatar_seed IS NULL",
        [],
    );

    // Cache tables for synced data
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS live_categories (
            source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
            category_id TEXT NOT NULL,
            category_name TEXT NOT NULL,
            parent_id INTEGER DEFAULT 0,
            PRIMARY KEY (source_id, category_id)
        );

        CREATE TABLE IF NOT EXISTS live_streams (
            source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
            stream_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            stream_icon TEXT DEFAULT '',
            epg_channel_id TEXT DEFAULT '',
            is_adult INTEGER DEFAULT 0,
            category_id TEXT DEFAULT '',
            tv_archive INTEGER DEFAULT 0,
            data_json TEXT NOT NULL,
            PRIMARY KEY (source_id, stream_id)
        );

        CREATE TABLE IF NOT EXISTS vod_categories (
            source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
            category_id TEXT NOT NULL,
            category_name TEXT NOT NULL,
            parent_id INTEGER DEFAULT 0,
            PRIMARY KEY (source_id, category_id)
        );

        CREATE TABLE IF NOT EXISTS vod_streams (
            source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
            stream_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            stream_icon TEXT DEFAULT '',
            rating TEXT DEFAULT '',
            tmdb TEXT DEFAULT '',
            container_extension TEXT DEFAULT '',
            category_id TEXT DEFAULT '',
            data_json TEXT NOT NULL,
            PRIMARY KEY (source_id, stream_id)
        );

        CREATE TABLE IF NOT EXISTS series_categories (
            source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
            category_id TEXT NOT NULL,
            category_name TEXT NOT NULL,
            parent_id INTEGER DEFAULT 0,
            PRIMARY KEY (source_id, category_id)
        );

        CREATE TABLE IF NOT EXISTS series_list (
            source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
            series_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            cover TEXT DEFAULT '',
            rating TEXT DEFAULT '',
            tmdb TEXT DEFAULT '',
            category_id TEXT DEFAULT '',
            data_json TEXT NOT NULL,
            PRIMARY KEY (source_id, series_id)
        );

        CREATE TABLE IF NOT EXISTS app_settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS active_categories (
            source_id INTEGER NOT NULL,
            category_type TEXT NOT NULL CHECK(category_type IN ('live', 'vod', 'series')),
            category_id TEXT NOT NULL,
            PRIMARY KEY (source_id, category_type, category_id),
            FOREIGN KEY (source_id) REFERENCES sources(id) ON DELETE CASCADE
        );
        ",
    )?;

    // TMDB cache tables
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS tmdb_cache (
            tmdb_id INTEGER NOT NULL,
            media_type TEXT NOT NULL CHECK(media_type IN ('movie', 'tv')),
            endpoint TEXT NOT NULL,
            data_json TEXT NOT NULL,
            fetched_at TEXT NOT NULL DEFAULT (datetime('now')),
            PRIMARY KEY (tmdb_id, media_type, endpoint)
        );

        CREATE TABLE IF NOT EXISTS tmdb_list_cache (
            cache_key TEXT PRIMARY KEY,
            data_json TEXT NOT NULL,
            fetched_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        ",
    )?;

    Ok(())
}
