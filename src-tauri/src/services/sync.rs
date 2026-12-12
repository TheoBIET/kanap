use crate::models;
use crate::services::xtream_client::XtreamClient;
use crate::AppState;
use rusqlite::params;
use serde::Serialize;
use std::time::Instant;
use tauri::{AppHandle, Emitter, Manager};

#[derive(Serialize, Clone, Debug)]
pub struct SyncProgress {
    pub source_id: i64,
    pub step: u8,
    pub total_steps: u8,
    pub step_label: String,
    pub items_count: Option<u64>,
}

#[derive(Serialize, Clone, Debug)]
pub struct SyncComplete {
    pub source_id: i64,
    pub live_count: u64,
    pub vod_count: u64,
    pub series_count: u64,
    pub vod_tmdb_percent: f64,
    pub series_tmdb_percent: f64,
    pub duration_ms: u64,
}

#[derive(Serialize, Clone, Debug)]
pub struct SyncError {
    pub source_id: i64,
    pub step: u8,
    pub error: String,
}

const TOTAL_STEPS: u8 = 6;

/// Tauri-specific sync: fetches data per-category to avoid server connection drops.
pub async fn run_sync(app_handle: &AppHandle, source_id: i64) -> Result<(), String> {
    let (url, username, password) = {
        let state = app_handle.state::<AppState>();
        let db = state.db.lock().map_err(|e| e.to_string())?;
        let source = models::source::get_by_id(&db, source_id).map_err(|e| e.to_string())?;
        let password =
            models::source::get_decrypted_password(&db, source.id, &state.encryption_key)
                .map_err(|e| e.to_string())?;
        (source.url, source.username, password)
    };

    let client = XtreamClient::new(&url, &username, &password);
    let start = Instant::now();

    let emit = |step: u8, label: &str, count: Option<u64>| {
        let _ = app_handle.emit(
            "sync:progress",
            SyncProgress {
                source_id,
                step,
                total_steps: TOTAL_STEPS,
                step_label: label.to_string(),
                items_count: count,
            },
        );
    };
    let emit_err = |step: u8, error: &str| {
        let _ = app_handle.emit(
            "sync:error",
            SyncError {
                source_id,
                step,
                error: error.to_string(),
            },
        );
    };

    // ── Step 1: Live categories ──
    emit(1, "sync.step.live_categories", Some(0));
    let live_cats = client.get_live_categories().await.map_err(|e| {
        emit_err(1, &e.to_string());
        e.to_string()
    })?;
    emit(1, "sync.step.live_categories", Some(live_cats.len() as u64));

    // ── Step 2: Live streams (per-category to avoid server drops) ──
    emit(2, "sync.step.live_streams", Some(0));
    let mut all_live_streams = Vec::new();
    for cat in &live_cats {
        match client.get_live_streams(Some(&cat.category_id)).await {
            Ok(streams) => {
                all_live_streams.extend(streams);
                emit(
                    2,
                    "sync.step.live_streams",
                    Some(all_live_streams.len() as u64),
                );
            }
            Err(e) => {
                // Log but continue — some categories may be empty or broken
                eprintln!(
                    "Warning: failed to fetch live streams for category {}: {}",
                    cat.category_name, e
                );
            }
        }
    }

    // ── Step 3: VOD categories ──
    emit(3, "sync.step.vod_categories", Some(0));
    let vod_cats = client.get_vod_categories().await.map_err(|e| {
        emit_err(3, &e.to_string());
        e.to_string()
    })?;
    emit(3, "sync.step.vod_categories", Some(vod_cats.len() as u64));

    // ── Step 4: VOD streams (per-category) ──
    emit(4, "sync.step.vod_streams", Some(0));
    let mut all_vod_streams = Vec::new();
    for cat in &vod_cats {
        match client.get_vod_streams(Some(&cat.category_id)).await {
            Ok(streams) => {
                all_vod_streams.extend(streams);
                emit(
                    4,
                    "sync.step.vod_streams",
                    Some(all_vod_streams.len() as u64),
                );
            }
            Err(e) => {
                eprintln!(
                    "Warning: failed to fetch VOD streams for category {}: {}",
                    cat.category_name, e
                );
            }
        }
    }

    // ── Step 5: Series categories ──
    emit(5, "sync.step.series_categories", Some(0));
    let series_cats = client.get_series_categories().await.map_err(|e| {
        emit_err(5, &e.to_string());
        e.to_string()
    })?;
    emit(
        5,
        "sync.step.series_categories",
        Some(series_cats.len() as u64),
    );

    // ── Step 6: Series list (per-category) ──
    emit(6, "sync.step.series_list", Some(0));
    let mut all_series = Vec::new();
    for cat in &series_cats {
        match client.get_series(Some(&cat.category_id)).await {
            Ok(series) => {
                all_series.extend(series);
                emit(6, "sync.step.series_list", Some(all_series.len() as u64));
            }
            Err(e) => {
                eprintln!(
                    "Warning: failed to fetch series for category {}: {}",
                    cat.category_name, e
                );
            }
        }
    }

    // ── Write everything to DB ──
    {
        let state = app_handle.state::<AppState>();
        let db = state.db.lock().map_err(|e| e.to_string())?;

        // Live categories
        db.execute(
            "DELETE FROM live_categories WHERE source_id = ?",
            params![source_id],
        )
        .map_err(|e| e.to_string())?;
        for cat in &live_cats {
            db.execute(
                "INSERT OR REPLACE INTO live_categories (source_id, category_id, category_name, parent_id) VALUES (?, ?, ?, ?)",
                params![source_id, cat.category_id, cat.category_name, cat.parent_id],
            ).map_err(|e| e.to_string())?;
        }

        // Live streams
        db.execute(
            "DELETE FROM live_streams WHERE source_id = ?",
            params![source_id],
        )
        .map_err(|e| e.to_string())?;
        for s in &all_live_streams {
            let data_json = serde_json::to_string(s).map_err(|e| e.to_string())?;
            db.execute(
                "INSERT OR REPLACE INTO live_streams (source_id, stream_id, name, stream_icon, epg_channel_id, is_adult, category_id, tv_archive, data_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                params![source_id, s.stream_id, s.name, s.stream_icon, s.epg_channel_id, s.is_adult, s.category_id, s.tv_archive, data_json],
            ).map_err(|e| e.to_string())?;
        }

        // VOD categories
        db.execute(
            "DELETE FROM vod_categories WHERE source_id = ?",
            params![source_id],
        )
        .map_err(|e| e.to_string())?;
        for cat in &vod_cats {
            db.execute(
                "INSERT OR REPLACE INTO vod_categories (source_id, category_id, category_name, parent_id) VALUES (?, ?, ?, ?)",
                params![source_id, cat.category_id, cat.category_name, cat.parent_id],
            ).map_err(|e| e.to_string())?;
        }

        // VOD streams
        db.execute(
            "DELETE FROM vod_streams WHERE source_id = ?",
            params![source_id],
        )
        .map_err(|e| e.to_string())?;
        for s in &all_vod_streams {
            let data_json = serde_json::to_string(s).map_err(|e| e.to_string())?;
            db.execute(
                "INSERT OR REPLACE INTO vod_streams (source_id, stream_id, name, stream_icon, rating, tmdb, container_extension, category_id, data_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                params![source_id, s.stream_id, s.name, s.stream_icon, s.rating, s.tmdb, s.container_extension, s.category_id, data_json],
            ).map_err(|e| e.to_string())?;
        }

        // Series categories
        db.execute(
            "DELETE FROM series_categories WHERE source_id = ?",
            params![source_id],
        )
        .map_err(|e| e.to_string())?;
        for cat in &series_cats {
            db.execute(
                "INSERT OR REPLACE INTO series_categories (source_id, category_id, category_name, parent_id) VALUES (?, ?, ?, ?)",
                params![source_id, cat.category_id, cat.category_name, cat.parent_id],
            ).map_err(|e| e.to_string())?;
        }

        // Series list
        db.execute(
            "DELETE FROM series_list WHERE source_id = ?",
            params![source_id],
        )
        .map_err(|e| e.to_string())?;
        for s in &all_series {
            let data_json = serde_json::to_string(s).map_err(|e| e.to_string())?;
            db.execute(
                "INSERT OR REPLACE INTO series_list (source_id, series_id, name, cover, rating, tmdb, category_id, data_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                params![source_id, s.series_id, s.name, s.cover, s.rating, s.tmdb, s.category_id, data_json],
            ).map_err(|e| e.to_string())?;
        }

        // Compute stats
        let live_count = all_live_streams.len() as u64;
        let vod_count = all_vod_streams.len() as u64;
        let series_count = all_series.len() as u64;
        let vod_tmdb_count = all_vod_streams
            .iter()
            .filter(|v| !v.tmdb.is_empty() && v.tmdb != "0")
            .count() as u64;
        let series_tmdb_count = all_series
            .iter()
            .filter(|s| !s.tmdb.is_empty() && s.tmdb != "0")
            .count() as u64;
        let vod_tmdb_percent = if vod_count > 0 {
            (vod_tmdb_count as f64 / vod_count as f64) * 100.0
        } else {
            0.0
        };
        let series_tmdb_percent = if series_count > 0 {
            (series_tmdb_count as f64 / series_count as f64) * 100.0
        } else {
            0.0
        };

        db.execute(
            "UPDATE sources SET last_sync_at = datetime('now'), live_count = ?, vod_count = ?, series_count = ?, vod_tmdb_count = ?, series_tmdb_count = ? WHERE id = ?",
            params![live_count, vod_count, series_count, vod_tmdb_count, series_tmdb_count, source_id],
        ).map_err(|e| e.to_string())?;

        let _ = app_handle.emit(
            "sync:complete",
            SyncComplete {
                source_id,
                live_count,
                vod_count,
                series_count,
                vod_tmdb_percent,
                series_tmdb_percent,
                duration_ms: start.elapsed().as_millis() as u64,
            },
        );
    }

    Ok(())
}

/// Selective sync: fetches ALL categories but only streams for active categories.
pub async fn run_sync_active(app_handle: &AppHandle, source_id: i64) -> Result<(), String> {
    let (url, username, password) = {
        let state = app_handle.state::<AppState>();
        let db = state.db.lock().map_err(|e| e.to_string())?;
        let source = models::source::get_by_id(&db, source_id).map_err(|e| e.to_string())?;
        let password =
            models::source::get_decrypted_password(&db, source.id, &state.encryption_key)
                .map_err(|e| e.to_string())?;
        (source.url, source.username, password)
    };

    let client = XtreamClient::new(&url, &username, &password);
    let start = Instant::now();

    let emit = |step: u8, label: &str, count: Option<u64>| {
        let _ = app_handle.emit(
            "sync:progress",
            SyncProgress {
                source_id,
                step,
                total_steps: 3,
                step_label: label.to_string(),
                items_count: count,
            },
        );
    };
    let emit_err = |step: u8, error: &str| {
        let _ = app_handle.emit(
            "sync:error",
            SyncError {
                source_id,
                step,
                error: error.to_string(),
            },
        );
    };

    // Fetch ALL categories from API (to store in DB for future admin use)
    let live_cats = client.get_live_categories().await.map_err(|e| {
        emit_err(1, &e.to_string());
        e.to_string()
    })?;
    let vod_cats = client.get_vod_categories().await.map_err(|e| {
        emit_err(1, &e.to_string());
        e.to_string()
    })?;
    let series_cats = client.get_series_categories().await.map_err(|e| {
        emit_err(1, &e.to_string());
        e.to_string()
    })?;

    // Read active category IDs from DB
    let (active_live, active_vod, active_series) = {
        let state = app_handle.state::<AppState>();
        let db = state.db.lock().map_err(|e| e.to_string())?;
        let get_active = |cat_type: &str| -> Result<std::collections::HashSet<String>, String> {
            let mut stmt = db.prepare(
                "SELECT category_id FROM active_categories WHERE source_id = ? AND category_type = ?"
            ).map_err(|e| e.to_string())?;
            let ids: std::collections::HashSet<String> = stmt
                .query_map(params![source_id, cat_type], |row| row.get(0))
                .map_err(|e| e.to_string())?
                .filter_map(|r| r.ok())
                .collect();
            Ok(ids)
        };
        (
            get_active("live")?,
            get_active("vod")?,
            get_active("series")?,
        )
    };

    // Step 1: Live streams (only active categories)
    emit(1, "sync.step.live_streams", Some(0));
    let mut all_live_streams = Vec::new();
    let active_live_cats: Vec<_> = live_cats
        .iter()
        .filter(|c| active_live.contains(&c.category_id))
        .collect();
    for cat in &active_live_cats {
        match client.get_live_streams(Some(&cat.category_id)).await {
            Ok(streams) => {
                all_live_streams.extend(streams);
                emit(
                    1,
                    "sync.step.live_streams",
                    Some(all_live_streams.len() as u64),
                );
            }
            Err(e) => {
                eprintln!(
                    "Warning: failed to fetch live streams for category {}: {}",
                    cat.category_name, e
                );
            }
        }
    }

    // Step 2: VOD streams (only active categories)
    emit(2, "sync.step.vod_streams", Some(0));
    let mut all_vod_streams = Vec::new();
    let active_vod_cats: Vec<_> = vod_cats
        .iter()
        .filter(|c| active_vod.contains(&c.category_id))
        .collect();
    for cat in &active_vod_cats {
        match client.get_vod_streams(Some(&cat.category_id)).await {
            Ok(streams) => {
                all_vod_streams.extend(streams);
                emit(
                    2,
                    "sync.step.vod_streams",
                    Some(all_vod_streams.len() as u64),
                );
            }
            Err(e) => {
                eprintln!(
                    "Warning: failed to fetch VOD streams for category {}: {}",
                    cat.category_name, e
                );
            }
        }
    }

    // Step 3: Series (only active categories)
    emit(3, "sync.step.series_list", Some(0));
    let mut all_series = Vec::new();
    let active_series_cats: Vec<_> = series_cats
        .iter()
        .filter(|c| active_series.contains(&c.category_id))
        .collect();
    for cat in &active_series_cats {
        match client.get_series(Some(&cat.category_id)).await {
            Ok(series) => {
                all_series.extend(series);
                emit(3, "sync.step.series_list", Some(all_series.len() as u64));
            }
            Err(e) => {
                eprintln!(
                    "Warning: failed to fetch series for category {}: {}",
                    cat.category_name, e
                );
            }
        }
    }

    // Write everything to DB (ALL categories, but only active streams)
    {
        let state = app_handle.state::<AppState>();
        let db = state.db.lock().map_err(|e| e.to_string())?;

        // Store ALL categories (for future admin category management)
        db.execute(
            "DELETE FROM live_categories WHERE source_id = ?",
            params![source_id],
        )
        .map_err(|e| e.to_string())?;
        for cat in &live_cats {
            db.execute(
                "INSERT OR REPLACE INTO live_categories (source_id, category_id, category_name, parent_id) VALUES (?, ?, ?, ?)",
                params![source_id, cat.category_id, cat.category_name, cat.parent_id],
            ).map_err(|e| e.to_string())?;
        }

        db.execute(
            "DELETE FROM vod_categories WHERE source_id = ?",
            params![source_id],
        )
        .map_err(|e| e.to_string())?;
        for cat in &vod_cats {
            db.execute(
                "INSERT OR REPLACE INTO vod_categories (source_id, category_id, category_name, parent_id) VALUES (?, ?, ?, ?)",
                params![source_id, cat.category_id, cat.category_name, cat.parent_id],
            ).map_err(|e| e.to_string())?;
        }

        db.execute(
            "DELETE FROM series_categories WHERE source_id = ?",
            params![source_id],
        )
        .map_err(|e| e.to_string())?;
        for cat in &series_cats {
            db.execute(
                "INSERT OR REPLACE INTO series_categories (source_id, category_id, category_name, parent_id) VALUES (?, ?, ?, ?)",
                params![source_id, cat.category_id, cat.category_name, cat.parent_id],
            ).map_err(|e| e.to_string())?;
        }

        // Store only active streams
        db.execute(
            "DELETE FROM live_streams WHERE source_id = ?",
            params![source_id],
        )
        .map_err(|e| e.to_string())?;
        for s in &all_live_streams {
            let data_json = serde_json::to_string(s).map_err(|e| e.to_string())?;
            db.execute(
                "INSERT OR REPLACE INTO live_streams (source_id, stream_id, name, stream_icon, epg_channel_id, is_adult, category_id, tv_archive, data_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                params![source_id, s.stream_id, s.name, s.stream_icon, s.epg_channel_id, s.is_adult, s.category_id, s.tv_archive, data_json],
            ).map_err(|e| e.to_string())?;
        }

        db.execute(
            "DELETE FROM vod_streams WHERE source_id = ?",
            params![source_id],
        )
        .map_err(|e| e.to_string())?;
        for s in &all_vod_streams {
            let data_json = serde_json::to_string(s).map_err(|e| e.to_string())?;
            db.execute(
                "INSERT OR REPLACE INTO vod_streams (source_id, stream_id, name, stream_icon, rating, tmdb, container_extension, category_id, data_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                params![source_id, s.stream_id, s.name, s.stream_icon, s.rating, s.tmdb, s.container_extension, s.category_id, data_json],
            ).map_err(|e| e.to_string())?;
        }

        db.execute(
            "DELETE FROM series_list WHERE source_id = ?",
            params![source_id],
        )
        .map_err(|e| e.to_string())?;
        for s in &all_series {
            let data_json = serde_json::to_string(s).map_err(|e| e.to_string())?;
            db.execute(
                "INSERT OR REPLACE INTO series_list (source_id, series_id, name, cover, rating, tmdb, category_id, data_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                params![source_id, s.series_id, s.name, s.cover, s.rating, s.tmdb, s.category_id, data_json],
            ).map_err(|e| e.to_string())?;
        }

        // Compute stats
        let live_count = all_live_streams.len() as u64;
        let vod_count = all_vod_streams.len() as u64;
        let series_count = all_series.len() as u64;
        let vod_tmdb_count = all_vod_streams
            .iter()
            .filter(|v| !v.tmdb.is_empty() && v.tmdb != "0")
            .count() as u64;
        let series_tmdb_count = all_series
            .iter()
            .filter(|s| !s.tmdb.is_empty() && s.tmdb != "0")
            .count() as u64;
        let vod_tmdb_percent = if vod_count > 0 {
            (vod_tmdb_count as f64 / vod_count as f64) * 100.0
        } else {
            0.0
        };
        let series_tmdb_percent = if series_count > 0 {
            (series_tmdb_count as f64 / series_count as f64) * 100.0
        } else {
            0.0
        };

        db.execute(
            "UPDATE sources SET last_sync_at = datetime('now'), live_count = ?, vod_count = ?, series_count = ?, vod_tmdb_count = ?, series_tmdb_count = ? WHERE id = ?",
            params![live_count, vod_count, series_count, vod_tmdb_count, series_tmdb_count, source_id],
        ).map_err(|e| e.to_string())?;

        let _ = app_handle.emit(
            "sync:complete",
            SyncComplete {
                source_id,
                live_count,
                vod_count,
                series_count,
                vod_tmdb_percent,
                series_tmdb_percent,
                duration_ms: start.elapsed().as_millis() as u64,
            },
        );
    }

    Ok(())
}
