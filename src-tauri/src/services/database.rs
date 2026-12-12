use crate::errors::{AppError, Result};
use rusqlite::Connection;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::Manager;

/// Opens the app database and brings its schema up to date.
pub fn init_db(app_handle: &tauri::AppHandle) -> Result<(Connection, PathBuf)> {
    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| AppError::Database(format!("Failed to get app data dir: {}", e)))?;

    fs::create_dir_all(&app_data_dir)
        .map_err(|e| AppError::Database(format!("Failed to create app data dir: {}", e)))?;

    import_legacy_data(&app_data_dir);

    let db_path = app_data_dir.join(DB_FILE);
    let mut conn = open_connection(&db_path)?;
    run_migrations(&mut conn)?;
    Ok((conn, db_path))
}

/// Opens a connection with the pragmas every connection needs.
pub fn open_connection(path: &Path) -> Result<Connection> {
    let conn = Connection::open(path)?;
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA foreign_keys = ON;
         PRAGMA synchronous = NORMAL;
         PRAGMA busy_timeout = 10000;",
    )?;
    Ok(conn)
}

const DB_FILE: &str = "kanap.db";

/// Data directories and database names of the app's earlier names, newest
/// first: Kanap was called Xtreamify, and Xtreamed before that.
const LEGACY_LOCATIONS: &[(&str, &str)] = &[
    ("com.thbiet.xtreamify", "xtreamify.db"),
    ("com.thbiet.xtreamed", "xtreamed.db"),
];

/// On first launch under the new name, copies the database and encryption
/// key of the most recent earlier install. The old files are left in place,
/// so going back to an old build still works.
fn import_legacy_data(data_dir: &Path) {
    let db = data_dir.join(DB_FILE);
    if fs::metadata(&db).map(|m| m.len() > 0).unwrap_or(false) {
        return;
    }
    let Some(parent) = data_dir.parent() else {
        return;
    };
    let Some((old_dir, old_db)) = LEGACY_LOCATIONS
        .iter()
        .map(|(dir, file)| (parent.join(dir), *file))
        .find(|(dir, file)| dir.join(file).exists())
    else {
        return;
    };

    eprintln!("Importing data from {}", old_dir.display());
    for suffix in ["", "-wal", "-shm"] {
        let from = old_dir.join(format!("{old_db}{suffix}"));
        if from.exists() {
            if let Err(e) = fs::copy(&from, data_dir.join(format!("{DB_FILE}{suffix}"))) {
                eprintln!("Warning: failed to copy {}: {e}", from.display());
            }
        }
    }
    // The key decrypts the stored provider passwords: without it they are lost.
    let (old_key, key) = (
        old_dir.join(".encryption_key"),
        data_dir.join(".encryption_key"),
    );
    if old_key.exists() && !key.exists() {
        if let Err(e) = fs::copy(&old_key, &key) {
            eprintln!("Warning: failed to copy the encryption key: {e}");
        }
    }
}

/// Ordered schema migrations; `PRAGMA user_version` records how many ran.
/// Never edit a released migration: append a new one.
const MIGRATIONS: &[fn(&Connection) -> Result<()>] = &[migration_1_base, migration_2_revamp];

pub fn run_migrations(conn: &mut Connection) -> Result<()> {
    let current: usize = conn.query_row("PRAGMA user_version", [], |row| row.get(0))?;
    for (index, migration) in MIGRATIONS.iter().enumerate().skip(current) {
        // Each migration and its version bump commit together or not at all.
        let tx = conn.transaction()?;
        migration(&tx)?;
        tx.execute_batch(&format!("PRAGMA user_version = {}", index + 1))?;
        tx.commit()?;
    }
    Ok(())
}

/// Adds a column unless it exists (databases created before versioning).
fn add_column(conn: &Connection, table: &str, definition: &str) -> Result<()> {
    let column = definition.split_whitespace().next().unwrap_or_default();
    let exists: bool = conn.query_row(
        &format!("SELECT COUNT(*) > 0 FROM pragma_table_info('{table}') WHERE name = ?1"),
        [column],
        |row| row.get(0),
    )?;
    if !exists {
        conn.execute_batch(&format!("ALTER TABLE {table} ADD COLUMN {definition}"))?;
    }
    Ok(())
}

/// Schema as it was before migrations were versioned. Idempotent, so it
/// also upgrades databases created by any earlier build.
fn migration_1_base(conn: &Connection) -> Result<()> {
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

        CREATE TABLE IF NOT EXISTS tmdb_list_cache (
            cache_key TEXT PRIMARY KEY,
            data_json TEXT NOT NULL,
            fetched_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        ",
    )?;

    for definition in [
        "last_sync_at TEXT",
        "live_count INTEGER DEFAULT 0",
        "vod_count INTEGER DEFAULT 0",
        "series_count INTEGER DEFAULT 0",
        "vod_tmdb_count INTEGER DEFAULT 0",
        "series_tmdb_count INTEGER DEFAULT 0",
    ] {
        add_column(conn, "sources", definition)?;
    }
    for definition in [
        "avatar_style TEXT DEFAULT 'adventurer'",
        "avatar_seed TEXT",
        "hide_adult INTEGER DEFAULT 0",
        "accent_color TEXT DEFAULT '#E50914'",
    ] {
        add_column(conn, "profiles", definition)?;
    }
    conn.execute(
        "UPDATE profiles SET avatar_seed = name WHERE avatar_seed IS NULL",
        [],
    )?;
    Ok(())
}

/// Source-scoped watch history and favorites, search and adult columns,
/// indexes, and a language-aware TMDB cache.
fn migration_2_revamp(conn: &Connection) -> Result<()> {
    for table in ["live_streams", "vod_streams", "series_list"] {
        add_column(conn, table, "search_name TEXT NOT NULL DEFAULT ''")?;
    }
    for table in ["live_categories", "vod_categories", "series_categories"] {
        add_column(conn, table, "is_adult INTEGER NOT NULL DEFAULT 0")?;
    }

    conn.execute_batch(
        "
        -- Watch history: one row per (profile, source, item). Episodes keep
        -- their series so a series can be resumed at the right episode.
        CREATE TABLE watch_history_v2 (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
            source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
            stream_type TEXT NOT NULL,
            stream_id INTEGER NOT NULL,
            series_id INTEGER,
            progress REAL NOT NULL DEFAULT 0,
            duration REAL NOT NULL DEFAULT 0,
            last_watched TEXT NOT NULL DEFAULT (datetime('now')),
            UNIQUE (profile_id, source_id, stream_type, stream_id)
        );
        INSERT OR IGNORE INTO watch_history_v2
            (profile_id, source_id, stream_type, stream_id, progress, duration, last_watched)
        SELECT wh.profile_id, ps.source_id, wh.stream_type, wh.stream_id, wh.progress, wh.duration, wh.last_watched
        FROM watch_history wh
        JOIN profile_sources ps ON ps.profile_id = wh.profile_id AND ps.is_active = 1
        WHERE wh.stream_type IN ('vod', 'series_episode')
        ORDER BY wh.last_watched DESC;
        DROP TABLE watch_history;
        ALTER TABLE watch_history_v2 RENAME TO watch_history;
        CREATE INDEX idx_watch_history_recent ON watch_history (profile_id, source_id, last_watched DESC);
        CREATE INDEX idx_watch_history_series ON watch_history (profile_id, source_id, series_id);

        CREATE TABLE favorites_v2 (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
            source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
            stream_type TEXT NOT NULL,
            stream_id INTEGER NOT NULL,
            added_at TEXT NOT NULL DEFAULT (datetime('now')),
            UNIQUE (profile_id, source_id, stream_type, stream_id)
        );
        INSERT OR IGNORE INTO favorites_v2 (profile_id, source_id, stream_type, stream_id, added_at)
        SELECT f.profile_id, ps.source_id, f.stream_type, f.stream_id, f.added_at
        FROM favorites f
        JOIN profile_sources ps ON ps.profile_id = f.profile_id AND ps.is_active = 1;
        DROP TABLE favorites;
        ALTER TABLE favorites_v2 RENAME TO favorites;

        -- The detail cache was keyed without language and rejected some media
        -- types: it is only a cache, rebuild it.
        DROP TABLE IF EXISTS tmdb_cache;
        CREATE TABLE tmdb_cache (
            tmdb_id INTEGER NOT NULL,
            media_type TEXT NOT NULL,
            endpoint TEXT NOT NULL,
            data_json TEXT NOT NULL,
            fetched_at TEXT NOT NULL DEFAULT (datetime('now')),
            PRIMARY KEY (tmdb_id, media_type, endpoint)
        );
        DELETE FROM tmdb_list_cache;

        CREATE INDEX IF NOT EXISTS idx_live_streams_category ON live_streams (source_id, category_id);
        CREATE INDEX IF NOT EXISTS idx_vod_streams_category ON vod_streams (source_id, category_id);
        CREATE INDEX IF NOT EXISTS idx_vod_streams_tmdb ON vod_streams (source_id, tmdb);
        CREATE INDEX IF NOT EXISTS idx_series_list_category ON series_list (source_id, category_id);
        CREATE INDEX IF NOT EXISTS idx_series_list_tmdb ON series_list (source_id, tmdb);
        ",
    )?;

    crate::services::catalog::backfill_derived_columns(conn)
        .map_err(|e| AppError::Database(e.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn imports_the_newest_legacy_install_once() {
        let root = std::env::temp_dir().join(format!("kanap-import-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        let (xtreamed, xtreamify, kanap) = (
            root.join("com.thbiet.xtreamed"),
            root.join("com.thbiet.xtreamify"),
            root.join("dev.theobiet.kanap"),
        );
        for dir in [&xtreamed, &xtreamify, &kanap] {
            fs::create_dir_all(dir).unwrap();
        }
        fs::write(xtreamed.join("xtreamed.db"), b"old").unwrap();
        fs::write(xtreamify.join("xtreamify.db"), b"newer").unwrap();
        fs::write(xtreamify.join(".encryption_key"), b"key").unwrap();

        import_legacy_data(&kanap);
        assert_eq!(fs::read(kanap.join(DB_FILE)).unwrap(), b"newer");
        assert_eq!(fs::read(kanap.join(".encryption_key")).unwrap(), b"key");

        // An existing database is never overwritten.
        fs::write(kanap.join(DB_FILE), b"mine").unwrap();
        import_legacy_data(&kanap);
        assert_eq!(fs::read(kanap.join(DB_FILE)).unwrap(), b"mine");
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn migrates_a_legacy_database() {
        let mut conn = Connection::open_in_memory().unwrap();
        migration_1_base(&conn).unwrap();
        conn.execute_batch(
            "INSERT INTO profiles (id, name) VALUES (1, 'Théo');
             INSERT INTO sources (id, name, url, username, password_encrypted) VALUES (7, 's', 'u', 'n', 'p');
             INSERT INTO profile_sources VALUES (1, 7, 1);
             INSERT INTO watch_history (profile_id, stream_id, stream_type, progress, duration) VALUES (1, 10, 'vod', 50, 100);
             INSERT INTO watch_history (profile_id, stream_id, stream_type, progress, duration) VALUES (1, 10, 'vod', 60, 100);
             INSERT INTO favorites (profile_id, stream_id, stream_type) VALUES (1, 3, 'series');
             INSERT INTO vod_streams (source_id, stream_id, name, data_json) VALUES (7, 10, 'Amélie', '{}');",
        )
        .unwrap();

        run_migrations(&mut conn).unwrap();

        let version: i64 = conn
            .query_row("PRAGMA user_version", [], |r| r.get(0))
            .unwrap();
        assert_eq!(version, MIGRATIONS.len() as i64);
        let history: (i64, i64) = conn
            .query_row(
                "SELECT COUNT(*), MIN(source_id) FROM watch_history",
                [],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .unwrap();
        assert_eq!(history, (1, 7));
        let favorite_source: i64 = conn
            .query_row("SELECT source_id FROM favorites", [], |r| r.get(0))
            .unwrap();
        assert_eq!(favorite_source, 7);
        let search_name: String = conn
            .query_row("SELECT search_name FROM vod_streams", [], |r| r.get(0))
            .unwrap();
        assert_eq!(search_name, "amelie");

        // Running again is a no-op.
        run_migrations(&mut conn).unwrap();
    }

    /// Runs the migrations on a copy of a real database:
    /// `KANAP_DB_COPY=/path/copy.db cargo test real_database -- --ignored`
    #[test]
    #[ignore]
    fn real_database_copy_migrates() {
        let path = std::env::var("KANAP_DB_COPY").expect("KANAP_DB_COPY");
        let mut conn = open_connection(Path::new(&path)).unwrap();
        run_migrations(&mut conn).unwrap();
        let version: i64 = conn
            .query_row("PRAGMA user_version", [], |r| r.get(0))
            .unwrap();
        assert_eq!(version, MIGRATIONS.len() as i64);
    }
}
