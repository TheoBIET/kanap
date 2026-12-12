//! Source synchronisation: downloads a provider's catalogue category by
//! category, then replaces the cached copy in one transaction.

use crate::models::xtream::XtreamCategory;
use crate::services::catalog::{self, FetchedCatalog, FetchedKind, Kind};
use crate::services::database;
use crate::services::xtream_client::XtreamClient;
use crate::AppState;
use rusqlite::params;
use serde::Serialize;
use std::collections::HashSet;
use std::future::Future;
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
    /// Categories that could not be downloaded; their previous content was kept.
    pub failed_categories: u32,
}

#[derive(Serialize, Clone, Debug)]
pub struct SyncError {
    pub source_id: i64,
    pub step: u8,
    pub error: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SyncMode {
    /// Every category of the source.
    Full,
    /// Only the categories selected for the source (all when none is selected).
    ActiveOnly,
}

const TOTAL_STEPS: u8 = 6;
const CATEGORY_ATTEMPTS: usize = 2;

fn percent(part: u64, total: u64) -> f64 {
    if total == 0 {
        0.0
    } else {
        part as f64 / total as f64 * 100.0
    }
}

/// Removes the source from the "syncing" set when the sync ends, even on error.
struct SyncGuard<'a> {
    state: &'a AppState,
    source_id: i64,
}

impl Drop for SyncGuard<'_> {
    fn drop(&mut self) {
        if let Ok(mut syncing) = self.state.syncing.lock() {
            syncing.remove(&self.source_id);
        }
    }
}

struct Progress<'a> {
    app: &'a AppHandle,
    source_id: i64,
}

impl Progress<'_> {
    fn step(&self, step: u8, label: &str, count: u64) {
        let _ = self.app.emit(
            "sync:progress",
            SyncProgress {
                source_id: self.source_id,
                step,
                total_steps: TOTAL_STEPS,
                step_label: label.to_string(),
                items_count: Some(count),
            },
        );
    }

    fn error(&self, step: u8, error: &str) {
        let _ = self.app.emit(
            "sync:error",
            SyncError {
                source_id: self.source_id,
                step,
                error: error.to_string(),
            },
        );
    }
}

/// Downloads the items of the selected categories one category at a time
/// (big panels drop all-in-one requests), retrying a failed category once.
async fn fetch_items<T, F, Fut>(
    categories: &[XtreamCategory],
    selected: &HashSet<String>,
    progress: &Progress<'_>,
    step: u8,
    label: &str,
    fetch: F,
) -> (FetchedKind<T>, u32)
where
    F: Fn(String) -> Fut,
    Fut: Future<Output = crate::errors::Result<Vec<T>>>,
{
    let wanted: Vec<&XtreamCategory> = categories
        .iter()
        .filter(|c| selected.is_empty() || selected.contains(&c.category_id))
        .collect();
    let mut items = Vec::new();
    let mut fetched = HashSet::new();
    let mut failed = 0u32;

    progress.step(step, label, 0);
    for category in &wanted {
        let mut result = Err(crate::errors::AppError::Xtream(String::new()));
        for _ in 0..CATEGORY_ATTEMPTS {
            result = fetch(category.category_id.clone()).await;
            if result.is_ok() {
                break;
            }
        }
        match result {
            Ok(batch) => {
                items.extend(batch);
                fetched.insert(category.category_id.clone());
            }
            Err(e) => {
                failed += 1;
                eprintln!("sync: category '{}' failed: {}", category.category_name, e);
            }
        }
        progress.step(step, label, items.len() as u64);
    }

    let kept = wanted.iter().map(|c| c.category_id.clone()).collect();
    (
        FetchedKind {
            categories: categories.to_vec(),
            items,
            fetched_categories: fetched,
            kept_categories: kept,
        },
        failed,
    )
}

fn active_selection(
    state: &AppState,
    source_id: i64,
    kind: Kind,
) -> Result<HashSet<String>, String> {
    let db = state.conn()?;
    let mut stmt = db
        .prepare(
            "SELECT category_id FROM active_categories WHERE source_id = ?1 AND category_type = ?2",
        )
        .map_err(|e| e.to_string())?;
    let ids = stmt
        .query_map(params![source_id, kind.key()], |row| row.get(0))
        .map_err(|e| e.to_string())?
        .collect::<rusqlite::Result<HashSet<String>>>()
        .map_err(|e| e.to_string())?;
    Ok(ids)
}

pub async fn run_sync(app: &AppHandle, source_id: i64, mode: SyncMode) -> Result<(), String> {
    let state = app.state::<AppState>();
    {
        let mut syncing = state.syncing.lock().map_err(|e| e.to_string())?;
        if !syncing.insert(source_id) {
            return Err("A sync of this source is already running".to_string());
        }
    }
    let _guard = SyncGuard {
        state: &state,
        source_id,
    };

    let progress = Progress { app, source_id };
    let result = sync_inner(&state, &progress, source_id, mode).await;
    if let Err(error) = &result {
        progress.error(0, error);
    }
    result
}

async fn sync_inner(
    state: &AppState,
    progress: &Progress<'_>,
    source_id: i64,
    mode: SyncMode,
) -> Result<(), String> {
    let client: XtreamClient = state.source_client(source_id)?;
    let start = Instant::now();

    let selection = |kind| -> Result<HashSet<String>, String> {
        match mode {
            SyncMode::Full => Ok(HashSet::new()),
            SyncMode::ActiveOnly => active_selection(state, source_id, kind),
        }
    };

    progress.step(1, "sync.step.live_categories", 0);
    let live_categories = client
        .get_live_categories()
        .await
        .map_err(|e| e.to_string())?;
    progress.step(1, "sync.step.live_categories", live_categories.len() as u64);
    let (live, live_failed) = fetch_items(
        &live_categories,
        &selection(Kind::Live)?,
        progress,
        2,
        "sync.step.live_streams",
        |id| {
            let client = client.clone();
            async move { client.get_live_streams(Some(&id)).await }
        },
    )
    .await;

    progress.step(3, "sync.step.vod_categories", 0);
    let vod_categories = client
        .get_vod_categories()
        .await
        .map_err(|e| e.to_string())?;
    progress.step(3, "sync.step.vod_categories", vod_categories.len() as u64);
    let (vod, vod_failed) = fetch_items(
        &vod_categories,
        &selection(Kind::Vod)?,
        progress,
        4,
        "sync.step.vod_streams",
        |id| {
            let client = client.clone();
            async move { client.get_vod_streams(Some(&id)).await }
        },
    )
    .await;

    progress.step(5, "sync.step.series_categories", 0);
    let series_categories = client
        .get_series_categories()
        .await
        .map_err(|e| e.to_string())?;
    progress.step(
        5,
        "sync.step.series_categories",
        series_categories.len() as u64,
    );
    let (series, series_failed) = fetch_items(
        &series_categories,
        &selection(Kind::Series)?,
        progress,
        6,
        "sync.step.series_list",
        |id| {
            let client = client.clone();
            async move { client.get_series(Some(&id)).await }
        },
    )
    .await;

    let failed_categories = live_failed + vod_failed + series_failed;
    let attempted =
        live.kept_categories.len() + vod.kept_categories.len() + series.kept_categories.len();
    if attempted > 0 && failed_categories as usize == attempted {
        return Err("The provider did not answer for any category".to_string());
    }

    let catalog = FetchedCatalog { live, vod, series };
    // Write on a dedicated connection off the async runtime: the UI keeps
    // reading the previous catalogue until the transaction commits.
    let db_path = state.db_path.clone();
    let stats = tauri::async_runtime::spawn_blocking(move || {
        let mut conn = database::open_connection(&db_path).map_err(|e| e.to_string())?;
        catalog::write_catalog(&mut conn, source_id, &catalog).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())??;

    let _ = progress.app.emit(
        "sync:complete",
        SyncComplete {
            source_id,
            live_count: stats.live_count,
            vod_count: stats.vod_count,
            series_count: stats.series_count,
            vod_tmdb_percent: percent(stats.vod_tmdb_count, stats.vod_count),
            series_tmdb_percent: percent(stats.series_tmdb_count, stats.series_count),
            duration_ms: start.elapsed().as_millis() as u64,
            failed_categories,
        },
    );
    Ok(())
}
