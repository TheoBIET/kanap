use crate::models;
use crate::models::tmdb::*;
use crate::services::crypto;
use crate::services::tmdb_client::TmdbClient;
use crate::AppState;
use rusqlite::{params, OptionalExtension};
use std::collections::HashMap;
use tauri::State;

// --- API Key Management ---

#[tauri::command(async)]
pub fn save_tmdb_api_key(state: State<'_, AppState>, api_key: String) -> Result<(), String> {
    let db = state.conn()?;
    let encrypted = crypto::encrypt(&api_key, &state.encryption_key).map_err(|e| e.to_string())?;
    db.execute(
        "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('tmdb_api_key', ?1)",
        params![encrypted],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command(async)]
pub fn get_tmdb_api_key(state: State<'_, AppState>) -> Result<Option<String>, String> {
    let db = state.conn()?;
    let encrypted: Option<String> = db
        .query_row(
            "SELECT value FROM app_settings WHERE key = 'tmdb_api_key'",
            [],
            |row| row.get(0),
        )
        .ok();

    match encrypted {
        Some(enc) => {
            let decrypted =
                crypto::decrypt(&enc, &state.encryption_key).map_err(|e| e.to_string())?;
            Ok(Some(decrypted))
        }
        None => Ok(None),
    }
}

/// The stored TMDB key, decrypted, if one is configured.
fn stored_api_key(state: &AppState) -> Result<Option<String>, String> {
    let db = state.conn()?;
    let encrypted: Option<String> = db
        .query_row(
            "SELECT value FROM app_settings WHERE key = 'tmdb_api_key'",
            [],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;
    encrypted
        .filter(|value| !value.is_empty())
        .map(|value| crypto::decrypt(&value, &state.encryption_key).map_err(|e| e.to_string()))
        .transpose()
}

fn required_api_key(state: &AppState) -> Result<String, String> {
    stored_api_key(state)?.ok_or_else(|| "TMDB API key not configured".to_string())
}

#[tauri::command(async)]
pub fn has_tmdb_api_key(state: State<'_, AppState>) -> Result<bool, String> {
    Ok(stored_api_key(&state)?.is_some())
}

#[tauri::command]
pub async fn test_tmdb_api_key(api_key: String) -> Result<bool, String> {
    let client = TmdbClient::new(&api_key, "fr").map_err(|e| e.to_string())?;
    client.test_connection().await.map_err(|e| e.to_string())
}

// --- Home Page Data ---

/// TTL in seconds for list cache (6 hours)
const LIST_CACHE_TTL: i64 = 6 * 3600;
/// TTL in seconds for detail cache (7 days)
const DETAIL_CACHE_TTL: i64 = 7 * 24 * 3600;

struct RowConfig {
    title_key: &'static str,
    media_type: &'static str, // "movie" or "tv"
    genre_id: Option<i64>,
    trending: bool,
}

const HOME_ROWS: &[RowConfig] = &[
    RowConfig {
        title_key: "home.trending_movies",
        media_type: "movie",
        genre_id: None,
        trending: true,
    },
    RowConfig {
        title_key: "home.trending_series",
        media_type: "tv",
        genre_id: None,
        trending: true,
    },
    RowConfig {
        title_key: "home.top_action",
        media_type: "movie",
        genre_id: Some(28),
        trending: false,
    },
    RowConfig {
        title_key: "home.top_drama",
        media_type: "movie",
        genre_id: Some(18),
        trending: false,
    },
    RowConfig {
        title_key: "home.top_animation",
        media_type: "movie",
        genre_id: Some(16),
        trending: false,
    },
    RowConfig {
        title_key: "home.best_tv",
        media_type: "tv",
        genre_id: None,
        trending: false,
    },
    RowConfig {
        title_key: "home.action_series",
        media_type: "tv",
        genre_id: Some(10759),
        trending: false,
    },
];

#[derive(Debug, Clone)]
struct StreamSource {
    stream_id: i64,
    stream_type: String,
    name: String,
}

/// Build a lookup of TMDB ID → Vec<StreamSource> from synced Xtream data (multi-source aware)
fn build_tmdb_lookup(
    db: &rusqlite::Connection,
    source_id: i64,
    hide_adult: bool,
) -> Result<HashMap<i64, Vec<StreamSource>>, String> {
    let mut map: HashMap<i64, Vec<StreamSource>> = HashMap::new();

    // VOD streams
    let mut stmt = db
        .prepare(
            "SELECT v.stream_id, v.tmdb, v.name FROM vod_streams v
             WHERE v.source_id = ?1 AND v.tmdb NOT IN ('', '0')
               AND (?2 = 0 OR v.category_id NOT IN
                    (SELECT category_id FROM vod_categories WHERE source_id = ?1 AND is_adult = 1))",
        )
        .map_err(|e| e.to_string())?;
    let vod_rows = stmt
        .query_map(params![source_id, hide_adult], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
            ))
        })
        .map_err(|e| e.to_string())?;
    for row in vod_rows.flatten() {
        if let Ok(tmdb_id) = row.1.parse::<i64>() {
            if tmdb_id > 0 {
                map.entry(tmdb_id).or_default().push(StreamSource {
                    stream_id: row.0,
                    stream_type: "vod".to_string(),
                    name: row.2,
                });
            }
        }
    }

    // Series
    let mut stmt = db
        .prepare(
            "SELECT s.series_id, s.tmdb, s.name FROM series_list s
             WHERE s.source_id = ?1 AND s.tmdb NOT IN ('', '0')
               AND (?2 = 0 OR s.category_id NOT IN
                    (SELECT category_id FROM series_categories WHERE source_id = ?1 AND is_adult = 1))",
        )
        .map_err(|e| e.to_string())?;
    let series_rows = stmt
        .query_map(params![source_id, hide_adult], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
            ))
        })
        .map_err(|e| e.to_string())?;
    for row in series_rows.flatten() {
        if let Ok(tmdb_id) = row.1.parse::<i64>() {
            if tmdb_id > 0 {
                map.entry(tmdb_id).or_default().push(StreamSource {
                    stream_id: row.0,
                    stream_type: "series".to_string(),
                    name: row.2,
                });
            }
        }
    }

    Ok(map)
}

/// Extract country prefix from locale (e.g., "fr-FR" → "FR", "en" → "EN")
fn locale_to_country(locale: &str) -> String {
    if let Some(country) = locale.split('-').nth(1) {
        country.to_uppercase()
    } else {
        locale.to_uppercase()
    }
}

/// Pick the best source from multiple options based on user locale
fn pick_best_source<'a>(sources: &'a [StreamSource], locale: &str) -> (usize, &'a StreamSource) {
    let country = locale_to_country(locale);
    // Try to find a source whose name starts with the country prefix (e.g., "FR -", "EN -")
    for (i, source) in sources.iter().enumerate() {
        let name_upper = source.name.to_uppercase();
        if name_upper.starts_with(&format!("{} -", country))
            || name_upper.starts_with(&format!("{}.", country))
            || name_upper.starts_with(&format!("{} |", country))
        {
            return (i, source);
        }
    }
    (0, &sources[0])
}

/// Build available_sources field (None if single source, Some if multiple)
fn build_available_sources(
    sources: &[StreamSource],
    locale: &str,
) -> Option<Vec<StreamSourceInfo>> {
    if sources.len() <= 1 {
        return None;
    }
    let (best_idx, _) = pick_best_source(sources, locale);
    Some(
        sources
            .iter()
            .enumerate()
            .map(|(i, s)| StreamSourceInfo {
                stream_id: s.stream_id,
                stream_type: s.stream_type.clone(),
                name: s.name.clone(),
                is_recommended: i == best_idx,
            })
            .collect(),
    )
}

/// Check if a cached list is still valid
fn get_cached_list(db: &rusqlite::Connection, cache_key: &str) -> Option<String> {
    db.query_row(
        "SELECT data_json FROM tmdb_list_cache WHERE cache_key = ?1 AND (strftime('%s', 'now') - strftime('%s', fetched_at)) < ?2",
        params![cache_key, LIST_CACHE_TTL],
        |row| row.get::<_, String>(0),
    )
    .ok()
}

fn store_list_cache(
    db: &rusqlite::Connection,
    cache_key: &str,
    data_json: &str,
) -> Result<(), String> {
    db.execute(
        "INSERT OR REPLACE INTO tmdb_list_cache (cache_key, data_json, fetched_at) VALUES (?1, ?2, datetime('now'))",
        params![cache_key, data_json],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

async fn fetch_home_row(client: &TmdbClient, config: &RowConfig) -> Result<String, String> {
    let json = if config.trending {
        if config.media_type == "movie" {
            let result = client
                .trending_movies_week()
                .await
                .map_err(|e| e.to_string())?;
            serde_json::to_string(&result.results)
        } else {
            let result = client.trending_tv_week().await.map_err(|e| e.to_string())?;
            serde_json::to_string(&result.results)
        }
    } else if config.media_type == "movie" {
        let result = client
            .discover_movies(config.genre_id.unwrap_or(0), "vote_average.desc")
            .await
            .map_err(|e| e.to_string())?;
        serde_json::to_string(&result.results)
    } else {
        let result = client
            .discover_tv(config.genre_id, "vote_average.desc")
            .await
            .map_err(|e| e.to_string())?;
        serde_json::to_string(&result.results)
    };
    json.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_home_rows(
    state: State<'_, AppState>,
    profile_id: i64,
    language: String,
) -> Result<HomeData, String> {
    // Preferred country of a stream ("FR - …") follows the app language.
    let locale = language.clone();

    let (api_key, _source_id, tmdb_lookup) = {
        let db = state.conn()?;

        let encrypted: Option<String> = db
            .query_row(
                "SELECT value FROM app_settings WHERE key = 'tmdb_api_key'",
                [],
                |row| row.get(0),
            )
            .ok();

        let api_key = match encrypted {
            Some(enc) => crypto::decrypt(&enc, &state.encryption_key).map_err(|e| e.to_string())?,
            None => {
                return Ok(HomeData {
                    featured: vec![],
                    rows: vec![],
                })
            }
        };

        let source = models::profile_source::get_active_source(&db, profile_id)
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "No active source for this profile".to_string())?;

        let lookup = build_tmdb_lookup(
            &db,
            source.id,
            crate::services::catalog::hide_adult(&db, profile_id),
        )?;

        (api_key, source.id, lookup)
    };

    if tmdb_lookup.is_empty() {
        return Ok(HomeData {
            featured: vec![],
            rows: vec![],
        });
    }

    let client = TmdbClient::new(&api_key, &language).map_err(|e| e.to_string())?;

    let mut rows = Vec::new();
    let mut featured: Vec<HomeRowItem> = Vec::new();

    for config in HOME_ROWS {
        let cache_key = if config.trending {
            format!("trending/{}/week:{}", config.media_type, language)
        } else {
            match config.genre_id {
                Some(g) => format!("discover/{}?genres={}:{}", config.media_type, g, language),
                None => format!("discover/{}?top:{}", config.media_type, language),
            }
        };

        // Check cache
        let json = {
            let db = state.conn()?;
            get_cached_list(&db, &cache_key)
        };

        let items_json = match json {
            Some(cached) => cached,
            None => {
                // One failing row (network, rate limit) must not blank the page.
                let fetched = match fetch_home_row(&client, config).await {
                    Ok(json) => json,
                    Err(e) => {
                        eprintln!("tmdb: row {} failed: {}", config.title_key, e);
                        continue;
                    }
                };
                let db = state.conn()?;
                let _ = store_list_cache(&db, &cache_key, &fetched);
                fetched
            }
        };

        // Parse and filter by Xtream availability
        let filtered_items = if config.media_type == "movie" {
            let items: Vec<TmdbMovie> = serde_json::from_str(&items_json).unwrap_or_default();
            items
                .into_iter()
                .filter_map(|item| {
                    let sources = tmdb_lookup.get(&item.id)?;
                    let (best_idx, best) = pick_best_source(sources, &locale);
                    let _ = best_idx;
                    Some(HomeRowItem {
                        tmdb_id: item.id,
                        media_type: "movie".to_string(),
                        title: item.title,
                        poster_path: item.poster_path,
                        backdrop_path: item.backdrop_path,
                        vote_average: item.vote_average,
                        release_date: item.release_date,
                        overview: item.overview,
                        stream_id: best.stream_id,
                        stream_type: best.stream_type.clone(),
                        available_sources: build_available_sources(sources, &locale),
                    })
                })
                .collect::<Vec<_>>()
        } else {
            let items: Vec<TmdbTvShow> = serde_json::from_str(&items_json).unwrap_or_default();
            items
                .into_iter()
                .filter_map(|item| {
                    let sources = tmdb_lookup.get(&item.id)?;
                    let (_, best) = pick_best_source(sources, &locale);
                    Some(HomeRowItem {
                        tmdb_id: item.id,
                        media_type: "tv".to_string(),
                        title: item.name,
                        poster_path: item.poster_path,
                        backdrop_path: item.backdrop_path,
                        vote_average: item.vote_average,
                        release_date: item.first_air_date,
                        overview: item.overview,
                        stream_id: best.stream_id,
                        stream_type: best.stream_type.clone(),
                        available_sources: build_available_sources(sources, &locale),
                    })
                })
                .collect::<Vec<_>>()
        };

        if filtered_items.is_empty() {
            continue;
        }

        // Collect featured items from trending movies (with backdrops, up to 8)
        if featured.len() < 8 && config.title_key == "home.trending_movies" {
            for item in &filtered_items {
                if item.backdrop_path.is_some() && featured.len() < 8 {
                    featured.push(item.clone());
                }
            }
        }

        rows.push(HomeRow {
            title_key: config.title_key.to_string(),
            items: filtered_items,
        });
    }

    Ok(HomeData { featured, rows })
}

// --- Detail Enrichment ---

fn get_cached_detail(
    db: &rusqlite::Connection,
    tmdb_id: i64,
    media_type: &str,
    endpoint: &str,
    language: &str,
    ttl: i64,
) -> Option<String> {
    let endpoint = format!("{}:{}", endpoint, language);
    db.query_row(
        "SELECT data_json FROM tmdb_cache WHERE tmdb_id = ?1 AND media_type = ?2 AND endpoint = ?3 AND (strftime('%s', 'now') - strftime('%s', fetched_at)) < ?4",
        params![tmdb_id, media_type, endpoint, ttl],
        |row| row.get::<_, String>(0),
    )
    .ok()
}

fn store_detail_cache(
    db: &rusqlite::Connection,
    tmdb_id: i64,
    media_type: &str,
    endpoint: &str,
    language: &str,
    data_json: &str,
) -> Result<(), String> {
    let endpoint = format!("{}:{}", endpoint, language);
    db.execute(
        "INSERT OR REPLACE INTO tmdb_cache (tmdb_id, media_type, endpoint, data_json, fetched_at) VALUES (?1, ?2, ?3, ?4, datetime('now'))",
        params![tmdb_id, media_type, endpoint, data_json],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn get_tmdb_movie_detail(
    state: State<'_, AppState>,
    profile_id: i64,
    tmdb_id: i64,
    language: String,
) -> Result<TmdbMovieDetail, String> {
    let (api_key, source_id) = {
        let db = state.conn()?;
        let api_key = required_api_key(&state)?;
        let source = models::profile_source::get_active_source(&db, profile_id)
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "No active source".to_string())?;
        (api_key, source.id)
    };

    let client = TmdbClient::new(&api_key, &language).map_err(|e| e.to_string())?;

    // Fetch details (with cache)
    let details: TmdbMovieDetailRaw = {
        let cached = {
            let db = state.conn()?;
            get_cached_detail(
                &db,
                tmdb_id,
                "movie",
                "details",
                &language,
                DETAIL_CACHE_TTL,
            )
        };
        match cached {
            Some(json) => serde_json::from_str(&json).map_err(|e| e.to_string())?,
            None => {
                let detail = client
                    .movie_details(tmdb_id)
                    .await
                    .map_err(|e| e.to_string())?;
                let json = serde_json::to_string(&detail).map_err(|e| e.to_string())?;
                let db = state.conn()?;
                let _ = store_detail_cache(&db, tmdb_id, "movie", "details", &language, &json);
                detail
            }
        }
    };

    // Fetch credits (with cache)
    let credits: TmdbCredits = {
        let cached = {
            let db = state.conn()?;
            get_cached_detail(
                &db,
                tmdb_id,
                "movie",
                "credits",
                &language,
                DETAIL_CACHE_TTL,
            )
        };
        match cached {
            Some(json) => serde_json::from_str(&json).map_err(|e| e.to_string())?,
            None => {
                let cred = client
                    .movie_credits(tmdb_id)
                    .await
                    .map_err(|e| e.to_string())?;
                let json = serde_json::to_string(&cred).map_err(|e| e.to_string())?;
                let db = state.conn()?;
                let _ = store_detail_cache(&db, tmdb_id, "movie", "credits", &language, &json);
                cred
            }
        }
    };

    // Fetch similar and filter by Xtream availability
    let similar: Vec<HomeRowItem> = {
        let cached = {
            let db = state.conn()?;
            get_cached_detail(
                &db,
                tmdb_id,
                "movie",
                "similar",
                &language,
                DETAIL_CACHE_TTL,
            )
        };
        let similar_movies: Vec<TmdbMovie> = match cached {
            Some(json) => serde_json::from_str(&json).unwrap_or_default(),
            None => match client.movie_similar(tmdb_id).await {
                Ok(result) => {
                    let json = serde_json::to_string(&result.results).map_err(|e| e.to_string())?;
                    let db = state.conn()?;
                    let _ = store_detail_cache(&db, tmdb_id, "movie", "similar", &language, &json);
                    result.results
                }
                Err(_) => vec![],
            },
        };

        let db = state.conn()?;
        let lookup = build_tmdb_lookup(
            &db,
            source_id,
            crate::services::catalog::hide_adult(&db, profile_id),
        )?;

        let locale = language.clone();
        similar_movies
            .into_iter()
            .filter_map(|m| {
                let sources = lookup.get(&m.id)?;
                let (_, best) = pick_best_source(sources, &locale);
                Some(HomeRowItem {
                    tmdb_id: m.id,
                    media_type: "movie".to_string(),
                    title: m.title,
                    poster_path: m.poster_path,
                    backdrop_path: m.backdrop_path,
                    vote_average: m.vote_average,
                    release_date: m.release_date,
                    overview: m.overview,
                    stream_id: best.stream_id,
                    stream_type: best.stream_type.clone(),
                    available_sources: build_available_sources(sources, &locale),
                })
            })
            .collect()
    };

    // Limit cast to top 10
    let cast: Vec<TmdbCastMember> = credits.cast.into_iter().take(10).collect();

    Ok(TmdbMovieDetail {
        id: details.id,
        title: details.title,
        original_title: details.original_title,
        overview: details.overview,
        poster_path: details.poster_path,
        backdrop_path: details.backdrop_path,
        release_date: details.release_date,
        vote_average: details.vote_average,
        runtime: details.runtime,
        tagline: details.tagline,
        genres: details.genres,
        cast,
        similar,
    })
}

#[tauri::command]
pub async fn get_tmdb_tv_detail(
    state: State<'_, AppState>,
    profile_id: i64,
    tmdb_id: i64,
    language: String,
) -> Result<TmdbTvDetail, String> {
    let (api_key, source_id) = {
        let db = state.conn()?;
        let api_key = required_api_key(&state)?;
        let source = models::profile_source::get_active_source(&db, profile_id)
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "No active source".to_string())?;
        (api_key, source.id)
    };

    let client = TmdbClient::new(&api_key, &language).map_err(|e| e.to_string())?;

    // Fetch details
    let details: TmdbTvDetailRaw = {
        let cached = {
            let db = state.conn()?;
            get_cached_detail(&db, tmdb_id, "tv", "details", &language, DETAIL_CACHE_TTL)
        };
        match cached {
            Some(json) => serde_json::from_str(&json).map_err(|e| e.to_string())?,
            None => {
                let detail = client
                    .tv_details(tmdb_id)
                    .await
                    .map_err(|e| e.to_string())?;
                let json = serde_json::to_string(&detail).map_err(|e| e.to_string())?;
                let db = state.conn()?;
                let _ = store_detail_cache(&db, tmdb_id, "tv", "details", &language, &json);
                detail
            }
        }
    };

    // Fetch credits
    let credits: TmdbCredits = {
        let cached = {
            let db = state.conn()?;
            get_cached_detail(&db, tmdb_id, "tv", "credits", &language, DETAIL_CACHE_TTL)
        };
        match cached {
            Some(json) => serde_json::from_str(&json).map_err(|e| e.to_string())?,
            None => {
                let cred = client
                    .tv_credits(tmdb_id)
                    .await
                    .map_err(|e| e.to_string())?;
                let json = serde_json::to_string(&cred).map_err(|e| e.to_string())?;
                let db = state.conn()?;
                let _ = store_detail_cache(&db, tmdb_id, "tv", "credits", &language, &json);
                cred
            }
        }
    };

    // Fetch similar
    let similar: Vec<HomeRowItem> = {
        let cached = {
            let db = state.conn()?;
            get_cached_detail(&db, tmdb_id, "tv", "similar", &language, DETAIL_CACHE_TTL)
        };
        let similar_shows: Vec<TmdbTvShow> = match cached {
            Some(json) => serde_json::from_str(&json).unwrap_or_default(),
            None => match client.tv_similar(tmdb_id).await {
                Ok(result) => {
                    let json = serde_json::to_string(&result.results).map_err(|e| e.to_string())?;
                    let db = state.conn()?;
                    let _ = store_detail_cache(&db, tmdb_id, "tv", "similar", &language, &json);
                    result.results
                }
                Err(_) => vec![],
            },
        };

        let db = state.conn()?;
        let lookup = build_tmdb_lookup(
            &db,
            source_id,
            crate::services::catalog::hide_adult(&db, profile_id),
        )?;

        let locale = language.clone();
        similar_shows
            .into_iter()
            .filter_map(|s| {
                let sources = lookup.get(&s.id)?;
                let (_, best) = pick_best_source(sources, &locale);
                Some(HomeRowItem {
                    tmdb_id: s.id,
                    media_type: "tv".to_string(),
                    title: s.name,
                    poster_path: s.poster_path,
                    backdrop_path: s.backdrop_path,
                    vote_average: s.vote_average,
                    release_date: s.first_air_date,
                    overview: s.overview,
                    stream_id: best.stream_id,
                    stream_type: best.stream_type.clone(),
                    available_sources: build_available_sources(sources, &locale),
                })
            })
            .collect()
    };

    let cast: Vec<TmdbCastMember> = credits.cast.into_iter().take(10).collect();

    Ok(TmdbTvDetail {
        id: details.id,
        name: details.name,
        overview: details.overview,
        poster_path: details.poster_path,
        backdrop_path: details.backdrop_path,
        first_air_date: details.first_air_date,
        vote_average: details.vote_average,
        number_of_seasons: details.number_of_seasons,
        genres: details.genres,
        cast,
        seasons: details.seasons,
        similar,
    })
}

/// Get all available sources for a given TMDB ID (for source picker)
#[tauri::command(async)]
pub fn get_sources_for_tmdb_id(
    state: State<'_, AppState>,
    profile_id: i64,
    tmdb_id: i64,
    media_type: String,
    language: Option<String>,
) -> Result<Vec<StreamSourceInfo>, String> {
    let db = state.conn()?;
    let source = models::profile_source::get_active_source(&db, profile_id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "No active source".to_string())?;

    let locale = language
        .or_else(sys_locale::get_locale)
        .unwrap_or_else(|| "en".to_string());
    let tmdb_str = tmdb_id.to_string();

    let mut sources: Vec<StreamSource> = Vec::new();

    if media_type == "movie" || media_type == "vod" {
        let mut stmt = db
            .prepare("SELECT stream_id, name FROM vod_streams WHERE source_id = ?1 AND tmdb = ?2")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![source.id, tmdb_str], |row| {
                Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?))
            })
            .map_err(|e| e.to_string())?;
        for row in rows.flatten() {
            sources.push(StreamSource {
                stream_id: row.0,
                stream_type: "vod".to_string(),
                name: row.1,
            });
        }
    }

    if media_type == "tv" || media_type == "series" {
        let mut stmt = db
            .prepare("SELECT series_id, name FROM series_list WHERE source_id = ?1 AND tmdb = ?2")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![source.id, tmdb_str], |row| {
                Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?))
            })
            .map_err(|e| e.to_string())?;
        for row in rows.flatten() {
            sources.push(StreamSource {
                stream_id: row.0,
                stream_type: "series".to_string(),
                name: row.1,
            });
        }
    }

    if sources.len() <= 1 {
        return Ok(vec![]);
    }

    let (best_idx, _) = pick_best_source(&sources, &locale);
    Ok(sources
        .iter()
        .enumerate()
        .map(|(i, s)| StreamSourceInfo {
            stream_id: s.stream_id,
            stream_type: s.stream_type.clone(),
            name: s.name.clone(),
            is_recommended: i == best_idx,
        })
        .collect())
}

/// Get YouTube trailer key for a TMDB item. Returns the best trailer key or None.
#[tauri::command]
pub async fn get_tmdb_trailer(
    state: State<'_, AppState>,
    tmdb_id: i64,
    media_type: String,
    language: String,
) -> Result<Option<String>, String> {
    let api_key = required_api_key(&state)?;

    let endpoint = "videos";

    // Check cache
    let cached = {
        let db = state.conn()?;
        get_cached_detail(
            &db,
            tmdb_id,
            &media_type,
            endpoint,
            &language,
            DETAIL_CACHE_TTL,
        )
    };

    if let Some(json) = cached {
        // Extract trailer key from cached data
        if let Ok(videos) = serde_json::from_str::<Vec<crate::models::tmdb::TmdbVideo>>(&json) {
            return Ok(find_best_trailer(&videos));
        }
    }

    let client = TmdbClient::new(&api_key, &language).map_err(|e| e.to_string())?;

    let videos = if media_type == "movie" {
        client.movie_videos(tmdb_id).await
    } else {
        client.tv_videos(tmdb_id).await
    }
    .map_err(|e| e.to_string())?;

    // Cache the response
    let json = serde_json::to_string(&videos.results).map_err(|e| e.to_string())?;
    let db = state.conn()?;
    let _ = store_detail_cache(&db, tmdb_id, &media_type, endpoint, &language, &json);

    Ok(find_best_trailer(&videos.results))
}

fn find_best_trailer(videos: &[crate::models::tmdb::TmdbVideo]) -> Option<String> {
    // Priority: official YouTube trailer > any YouTube trailer > any YouTube video
    let youtube_videos: Vec<_> = videos
        .iter()
        .filter(|v| v.site.eq_ignore_ascii_case("youtube") && !v.key.is_empty())
        .collect();

    // Official trailer
    if let Some(v) = youtube_videos
        .iter()
        .find(|v| v.r#type.eq_ignore_ascii_case("trailer") && v.official)
    {
        return Some(v.key.clone());
    }

    // Any trailer
    if let Some(v) = youtube_videos
        .iter()
        .find(|v| v.r#type.eq_ignore_ascii_case("trailer"))
    {
        return Some(v.key.clone());
    }

    // Any teaser
    if let Some(v) = youtube_videos
        .iter()
        .find(|v| v.r#type.eq_ignore_ascii_case("teaser"))
    {
        return Some(v.key.clone());
    }

    None
}
