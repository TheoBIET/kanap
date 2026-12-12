//! Watch progress, continue watching, watch again and favorites. Everything
//! is scoped to the profile's active source: ids differ between providers.

use crate::models::tmdb::{ContinueWatchingItem, FavoriteItem, WatchAgainItem};
use crate::AppState;
use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use tauri::State;

/// Below this many seconds a title counts as not started.
const STARTED_AFTER_SECS: f64 = 30.0;
/// Above this ratio a title counts as watched.
const WATCHED_RATIO: f64 = 0.92;
const ROW_LIMIT: usize = 20;

#[derive(Serialize)]
pub struct WatchProgress {
    pub progress: f64,
    pub duration: f64,
}

#[derive(Serialize)]
pub struct SeriesProgress {
    pub episode_id: i64,
    pub progress: f64,
    pub duration: f64,
}

fn parse_tmdb(value: Option<String>) -> i64 {
    value.and_then(|v| v.parse().ok()).unwrap_or(0)
}

pub fn save_progress(
    db: &Connection,
    profile_id: i64,
    source_id: i64,
    stream_type: &str,
    stream_id: i64,
    series_id: Option<i64>,
    progress: f64,
    duration: f64,
) -> rusqlite::Result<()> {
    // "series" + 0 means "start this series over": forget its episodes.
    if stream_type == "series" {
        if progress <= 0.0 {
            db.execute(
                "DELETE FROM watch_history WHERE profile_id = ?1 AND source_id = ?2 AND series_id = ?3",
                params![profile_id, source_id, stream_id],
            )?;
        }
        return Ok(());
    }
    db.execute(
        "INSERT INTO watch_history
            (profile_id, source_id, stream_type, stream_id, series_id, progress, duration, last_watched)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, datetime('now'))
         ON CONFLICT (profile_id, source_id, stream_type, stream_id) DO UPDATE SET
            series_id = COALESCE(excluded.series_id, series_id),
            progress = excluded.progress,
            duration = CASE WHEN excluded.duration > 0 THEN excluded.duration ELSE duration END,
            last_watched = excluded.last_watched",
        params![profile_id, source_id, stream_type, stream_id, series_id, progress, duration],
    )?;
    Ok(())
}

#[tauri::command(async)]
pub fn save_watch_progress(
    state: State<'_, AppState>,
    profile_id: i64,
    stream_id: i64,
    stream_type: String,
    progress: f64,
    duration: f64,
    series_id: Option<i64>,
) -> Result<(), String> {
    let source = state.active_source(profile_id)?;
    let db = state.conn()?;
    save_progress(
        &db,
        profile_id,
        source.id,
        &stream_type,
        stream_id,
        series_id,
        progress,
        duration,
    )
    .map_err(|e| e.to_string())
}

#[tauri::command(async)]
pub fn get_watch_progress(
    state: State<'_, AppState>,
    profile_id: i64,
    stream_id: i64,
    stream_type: String,
) -> Result<Option<WatchProgress>, String> {
    let source = state.active_source(profile_id)?;
    let db = state.conn()?;
    db.query_row(
        "SELECT progress, duration FROM watch_history
         WHERE profile_id = ?1 AND source_id = ?2 AND stream_id = ?3 AND stream_type = ?4",
        params![profile_id, source.id, stream_id, stream_type],
        |row| {
            Ok(WatchProgress {
                progress: row.get(0)?,
                duration: row.get(1)?,
            })
        },
    )
    .optional()
    .map_err(|e| e.to_string())
}

pub fn series_progress(
    db: &Connection,
    profile_id: i64,
    source_id: i64,
    series_id: i64,
) -> rusqlite::Result<Option<SeriesProgress>> {
    db.query_row(
        "SELECT stream_id, progress, duration FROM watch_history
         WHERE profile_id = ?1 AND source_id = ?2 AND series_id = ?3 AND stream_type = 'series_episode'
         ORDER BY last_watched DESC, id DESC LIMIT 1",
        params![profile_id, source_id, series_id],
        |row| {
            Ok(SeriesProgress {
                episode_id: row.get(0)?,
                progress: row.get(1)?,
                duration: row.get(2)?,
            })
        },
    )
    .optional()
}

/// The last episode watched in a series, to resume it.
#[tauri::command(async)]
pub fn get_series_progress(
    state: State<'_, AppState>,
    profile_id: i64,
    series_id: i64,
) -> Result<Option<SeriesProgress>, String> {
    let source = state.active_source(profile_id)?;
    let db = state.conn()?;
    series_progress(&db, profile_id, source.id, series_id).map_err(|e| e.to_string())
}

pub fn continue_watching(
    db: &Connection,
    profile_id: i64,
    source_id: i64,
) -> rusqlite::Result<Vec<ContinueWatchingItem>> {
    let sql = "
        SELECT 'vod', wh.stream_id, NULL, wh.progress, wh.duration, wh.last_watched,
               v.name, v.stream_icon, v.tmdb
        FROM watch_history wh
        JOIN vod_streams v ON v.source_id = wh.source_id AND v.stream_id = wh.stream_id
        WHERE wh.profile_id = ?1 AND wh.source_id = ?2 AND wh.stream_type = 'vod'
          AND wh.progress > ?3 AND wh.duration > 0 AND wh.progress / wh.duration < ?4
        UNION ALL
        SELECT 'series', latest.series_id, latest.stream_id, latest.progress, latest.duration,
               latest.last_watched, s.name, s.cover, s.tmdb
        FROM (
            SELECT wh.*, ROW_NUMBER() OVER (
                PARTITION BY wh.series_id ORDER BY wh.last_watched DESC, wh.id DESC
            ) AS rank
            FROM watch_history wh
            WHERE wh.profile_id = ?1 AND wh.source_id = ?2
              AND wh.stream_type = 'series_episode' AND wh.series_id IS NOT NULL
        ) latest
        JOIN series_list s ON s.source_id = latest.source_id AND s.series_id = latest.series_id
        WHERE latest.rank = 1 AND latest.progress > ?3 AND latest.duration > 0
          AND latest.progress / latest.duration < ?4
        ORDER BY 6 DESC
        LIMIT ?5";
    let mut stmt = db.prepare(sql)?;
    let rows = stmt.query_map(
        params![
            profile_id,
            source_id,
            STARTED_AFTER_SECS,
            WATCHED_RATIO,
            ROW_LIMIT
        ],
        |row| {
            Ok(ContinueWatchingItem {
                stream_type: row.get(0)?,
                stream_id: row.get(1)?,
                episode_id: row.get(2)?,
                progress: row.get(3)?,
                duration: row.get(4)?,
                last_watched: row.get(5)?,
                name: row.get(6)?,
                poster_path: row.get::<_, Option<String>>(7)?.unwrap_or_default(),
                tmdb_id: parse_tmdb(row.get(8)?),
            })
        },
    )?;
    rows.collect()
}

#[tauri::command(async)]
pub fn get_continue_watching(
    state: State<'_, AppState>,
    profile_id: i64,
) -> Result<Vec<ContinueWatchingItem>, String> {
    let source = state.active_source(profile_id)?;
    let db = state.conn()?;
    continue_watching(&db, profile_id, source.id).map_err(|e| e.to_string())
}

/// Films watched to the end and series with a finished episode, most recent first.
#[tauri::command(async)]
pub fn get_watch_again(
    state: State<'_, AppState>,
    profile_id: i64,
) -> Result<Vec<WatchAgainItem>, String> {
    let source = state.active_source(profile_id)?;
    let db = state.conn()?;
    let sql = "
        SELECT 'vod', v.stream_id, v.name, v.stream_icon, v.tmdb, wh.last_watched
        FROM watch_history wh
        JOIN vod_streams v ON v.source_id = wh.source_id AND v.stream_id = wh.stream_id
        WHERE wh.profile_id = ?1 AND wh.source_id = ?2 AND wh.stream_type = 'vod'
          AND wh.duration > 0 AND wh.progress / wh.duration >= ?3
        UNION ALL
        SELECT 'series', s.series_id, s.name, s.cover, s.tmdb, MAX(wh.last_watched)
        FROM watch_history wh
        JOIN series_list s ON s.source_id = wh.source_id AND s.series_id = wh.series_id
        WHERE wh.profile_id = ?1 AND wh.source_id = ?2 AND wh.stream_type = 'series_episode'
          AND wh.duration > 0 AND wh.progress / wh.duration >= ?3
        GROUP BY s.series_id
        ORDER BY 6 DESC
        LIMIT ?4";
    let mut stmt = db.prepare(sql).map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(
            params![profile_id, source.id, WATCHED_RATIO, ROW_LIMIT],
            |row| {
                Ok(WatchAgainItem {
                    stream_type: row.get(0)?,
                    stream_id: row.get(1)?,
                    name: row.get(2)?,
                    poster_path: row.get::<_, Option<String>>(3)?.unwrap_or_default(),
                    tmdb_id: parse_tmdb(row.get(4)?),
                })
            },
        )
        .map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<_>>()
        .map_err(|e| e.to_string())
}

#[tauri::command(async)]
pub fn toggle_favorite(
    state: State<'_, AppState>,
    profile_id: i64,
    stream_id: i64,
    stream_type: String,
) -> Result<bool, String> {
    let source = state.active_source(profile_id)?;
    let db = state.conn()?;
    let removed = db
        .execute(
            "DELETE FROM favorites
             WHERE profile_id = ?1 AND source_id = ?2 AND stream_id = ?3 AND stream_type = ?4",
            params![profile_id, source.id, stream_id, stream_type],
        )
        .map_err(|e| e.to_string())?;
    if removed > 0 {
        return Ok(false);
    }
    db.execute(
        "INSERT OR IGNORE INTO favorites (profile_id, source_id, stream_id, stream_type)
         VALUES (?1, ?2, ?3, ?4)",
        params![profile_id, source.id, stream_id, stream_type],
    )
    .map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command(async)]
pub fn is_favorite(
    state: State<'_, AppState>,
    profile_id: i64,
    stream_id: i64,
    stream_type: String,
) -> Result<bool, String> {
    let source = state.active_source(profile_id)?;
    let db = state.conn()?;
    db.query_row(
        "SELECT COUNT(*) > 0 FROM favorites
         WHERE profile_id = ?1 AND source_id = ?2 AND stream_id = ?3 AND stream_type = ?4",
        params![profile_id, source.id, stream_id, stream_type],
        |row| row.get(0),
    )
    .map_err(|e| e.to_string())
}

#[tauri::command(async)]
pub fn get_favorites(
    state: State<'_, AppState>,
    profile_id: i64,
) -> Result<Vec<FavoriteItem>, String> {
    let source = state.active_source(profile_id)?;
    let db = state.conn()?;
    let sql = "
        SELECT f.stream_type, f.stream_id, COALESCE(v.name, s.name),
               COALESCE(v.stream_icon, s.cover), COALESCE(v.tmdb, s.tmdb)
        FROM favorites f
        LEFT JOIN vod_streams v
          ON f.stream_type = 'vod' AND v.source_id = f.source_id AND v.stream_id = f.stream_id
        LEFT JOIN series_list s
          ON f.stream_type = 'series' AND s.source_id = f.source_id AND s.series_id = f.stream_id
        WHERE f.profile_id = ?1 AND f.source_id = ?2
          AND (v.stream_id IS NOT NULL OR s.series_id IS NOT NULL)
        ORDER BY f.added_at DESC, f.id DESC";
    let mut stmt = db.prepare(sql).map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![profile_id, source.id], |row| {
            Ok(FavoriteItem {
                stream_type: row.get(0)?,
                stream_id: row.get(1)?,
                name: row.get(2)?,
                poster_path: row.get::<_, Option<String>>(3)?.unwrap_or_default(),
                tmdb_id: parse_tmdb(row.get(4)?),
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<rusqlite::Result<_>>()
        .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::database::run_migrations;

    fn db() -> Connection {
        let mut conn = Connection::open_in_memory().unwrap();
        run_migrations(&mut conn).unwrap();
        conn.execute_batch(
            "INSERT INTO profiles (id, name) VALUES (1, 'p');
             INSERT INTO sources (id, name, url, username, password_encrypted) VALUES (1, 's', 'u', 'n', 'x');
             INSERT INTO vod_streams (source_id, stream_id, name, data_json) VALUES (1, 100, 'Film', '{}');
             INSERT INTO series_list (source_id, series_id, name, data_json) VALUES (1, 7, 'Show', '{}');",
        )
        .unwrap();
        conn
    }

    #[test]
    fn series_resume_the_last_episode_watched() {
        let conn = db();
        save_progress(&conn, 1, 1, "series_episode", 701, Some(7), 1200.0, 1500.0).unwrap();
        conn.execute("UPDATE watch_history SET last_watched = '2020-01-01'", [])
            .unwrap();
        save_progress(&conn, 1, 1, "series_episode", 702, Some(7), 300.0, 1500.0).unwrap();
        save_progress(&conn, 1, 1, "vod", 100, None, 600.0, 6000.0).unwrap();

        let items = continue_watching(&conn, 1, 1).unwrap();
        assert_eq!(items.len(), 2);
        let series = items.iter().find(|i| i.stream_type == "series").unwrap();
        assert_eq!(series.stream_id, 7);
        assert_eq!(series.episode_id, Some(702));
        assert_eq!(
            series_progress(&conn, 1, 1, 7).unwrap().unwrap().episode_id,
            702
        );
    }

    #[test]
    fn saving_twice_updates_the_same_row_and_restart_clears_a_series() {
        let conn = db();
        save_progress(&conn, 1, 1, "series_episode", 701, Some(7), 100.0, 1500.0).unwrap();
        save_progress(&conn, 1, 1, "series_episode", 701, None, 200.0, 0.0).unwrap();
        let (count, progress, duration, series): (i64, f64, f64, i64) = conn
            .query_row(
                "SELECT COUNT(*), progress, duration, series_id FROM watch_history",
                [],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
            )
            .unwrap();
        assert_eq!((count, progress, duration, series), (1, 200.0, 1500.0, 7));

        save_progress(&conn, 1, 1, "series", 7, None, 0.0, 0.0).unwrap();
        assert!(series_progress(&conn, 1, 1, 7).unwrap().is_none());
    }
}
