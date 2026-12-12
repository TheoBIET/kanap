use serde::{Deserialize, Serialize};

// --- TMDB API Response Types ---

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TmdbPageResult<T> {
    pub page: i64,
    pub results: Vec<T>,
    pub total_pages: i64,
    pub total_results: i64,
}

/// Movie item from trending/discover endpoints
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TmdbMovie {
    pub id: i64,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub original_title: String,
    #[serde(default)]
    pub overview: String,
    #[serde(default)]
    pub poster_path: Option<String>,
    #[serde(default)]
    pub backdrop_path: Option<String>,
    #[serde(default)]
    pub vote_average: f64,
    #[serde(default)]
    pub vote_count: i64,
    #[serde(default)]
    pub genre_ids: Vec<i64>,
    #[serde(default)]
    pub release_date: String,
    #[serde(default)]
    pub popularity: f64,
}

/// TV show item from trending/discover endpoints
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TmdbTvShow {
    pub id: i64,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub original_name: String,
    #[serde(default)]
    pub overview: String,
    #[serde(default)]
    pub poster_path: Option<String>,
    #[serde(default)]
    pub backdrop_path: Option<String>,
    #[serde(default)]
    pub vote_average: f64,
    #[serde(default)]
    pub vote_count: i64,
    #[serde(default)]
    pub genre_ids: Vec<i64>,
    #[serde(default)]
    pub first_air_date: String,
    #[serde(default)]
    pub popularity: f64,
}

/// Multi-type item from /trending/all/week (can be movie or tv)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TmdbMultiItem {
    pub id: i64,
    #[serde(default)]
    pub media_type: String, // "movie" or "tv"
    // Movie fields
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub original_title: Option<String>,
    #[serde(default)]
    pub release_date: Option<String>,
    // TV fields
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub original_name: Option<String>,
    #[serde(default)]
    pub first_air_date: Option<String>,
    // Shared fields
    #[serde(default)]
    pub overview: String,
    #[serde(default)]
    pub poster_path: Option<String>,
    #[serde(default)]
    pub backdrop_path: Option<String>,
    #[serde(default)]
    pub vote_average: f64,
    #[serde(default)]
    pub genre_ids: Vec<i64>,
    #[serde(default)]
    pub popularity: f64,
}

// --- Detail Types ---

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TmdbGenre {
    pub id: i64,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TmdbMovieDetailRaw {
    pub id: i64,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub original_title: String,
    #[serde(default)]
    pub overview: String,
    #[serde(default)]
    pub poster_path: Option<String>,
    #[serde(default)]
    pub backdrop_path: Option<String>,
    #[serde(default)]
    pub release_date: String,
    #[serde(default)]
    pub vote_average: f64,
    #[serde(default)]
    pub runtime: Option<i64>,
    #[serde(default)]
    pub tagline: String,
    #[serde(default)]
    pub genres: Vec<TmdbGenre>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TmdbTvDetailRaw {
    pub id: i64,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub original_name: String,
    #[serde(default)]
    pub overview: String,
    #[serde(default)]
    pub poster_path: Option<String>,
    #[serde(default)]
    pub backdrop_path: Option<String>,
    #[serde(default)]
    pub first_air_date: String,
    #[serde(default)]
    pub vote_average: f64,
    #[serde(default)]
    pub number_of_seasons: i64,
    #[serde(default)]
    pub number_of_episodes: i64,
    #[serde(default)]
    pub genres: Vec<TmdbGenre>,
    #[serde(default)]
    pub seasons: Vec<TmdbSeasonSummary>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TmdbSeasonSummary {
    #[serde(default)]
    pub season_number: i64,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub episode_count: i64,
    #[serde(default)]
    pub poster_path: Option<String>,
    #[serde(default)]
    pub air_date: Option<String>,
}

// --- Credits ---

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TmdbCredits {
    #[serde(default)]
    pub cast: Vec<TmdbCastMember>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TmdbCastMember {
    pub id: i64,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub character: String,
    #[serde(default)]
    pub profile_path: Option<String>,
    #[serde(default)]
    pub order: i64,
}

// --- Season / Episode ---

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TmdbSeason {
    #[serde(default)]
    pub season_number: i64,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub overview: String,
    #[serde(default)]
    pub poster_path: Option<String>,
    #[serde(default)]
    pub air_date: Option<String>,
    #[serde(default)]
    pub episodes: Vec<TmdbEpisode>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TmdbEpisode {
    pub id: i64,
    #[serde(default)]
    pub episode_number: i64,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub overview: String,
    #[serde(default)]
    pub still_path: Option<String>,
    #[serde(default)]
    pub air_date: Option<String>,
    #[serde(default)]
    pub vote_average: f64,
    #[serde(default)]
    pub runtime: Option<i64>,
}

// --- Videos ---

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TmdbVideosResponse {
    #[serde(default)]
    pub results: Vec<TmdbVideo>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TmdbVideo {
    #[serde(default)]
    pub key: String,
    #[serde(default)]
    pub site: String,
    #[serde(default)]
    pub r#type: String,
    #[serde(default)]
    pub official: bool,
    #[serde(default)]
    pub name: String,
}

// --- Frontend-facing types ---

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StreamSourceInfo {
    pub stream_id: i64,
    pub stream_type: String,
    pub name: String,
    pub is_recommended: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HomeRowItem {
    pub tmdb_id: i64,
    pub media_type: String, // "movie" or "tv"
    pub title: String,
    pub poster_path: Option<String>,
    pub backdrop_path: Option<String>,
    pub vote_average: f64,
    pub release_date: String,
    pub overview: String,
    pub stream_id: i64,      // Xtream stream_id for navigation (best/recommended)
    pub stream_type: String, // "vod" or "series"
    #[serde(skip_serializing_if = "Option::is_none")]
    pub available_sources: Option<Vec<StreamSourceInfo>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HomeRow {
    pub title_key: String, // i18n key
    pub items: Vec<HomeRowItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HomeData {
    pub featured: Vec<HomeRowItem>,
    pub rows: Vec<HomeRow>,
}

/// Enriched movie detail returned to frontend
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TmdbMovieDetail {
    pub id: i64,
    pub title: String,
    pub original_title: String,
    pub overview: String,
    pub poster_path: Option<String>,
    pub backdrop_path: Option<String>,
    pub release_date: String,
    pub vote_average: f64,
    pub runtime: Option<i64>,
    pub tagline: String,
    pub genres: Vec<TmdbGenre>,
    pub cast: Vec<TmdbCastMember>,
    pub similar: Vec<HomeRowItem>,
}

/// Enriched TV detail returned to frontend
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TmdbTvDetail {
    pub id: i64,
    pub name: String,
    pub overview: String,
    pub poster_path: Option<String>,
    pub backdrop_path: Option<String>,
    pub first_air_date: String,
    pub vote_average: f64,
    pub number_of_seasons: i64,
    pub genres: Vec<TmdbGenre>,
    pub cast: Vec<TmdbCastMember>,
    pub seasons: Vec<TmdbSeasonSummary>,
    pub similar: Vec<HomeRowItem>,
}

// --- Watchlist types ---

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContinueWatchingItem {
    /// Film id, or series id for series.
    pub stream_id: i64,
    /// "vod" or "series".
    pub stream_type: String,
    pub name: String,
    pub poster_path: String,
    pub tmdb_id: i64,
    pub progress: f64,
    pub duration: f64,
    /// For series: the episode to resume.
    pub episode_id: Option<i64>,
    pub last_watched: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WatchAgainItem {
    pub stream_id: i64,
    pub stream_type: String,
    pub name: String,
    pub poster_path: String,
    pub tmdb_id: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FavoriteItem {
    pub stream_id: i64,
    pub stream_type: String,
    pub name: String,
    pub poster_path: String,
    pub tmdb_id: i64,
}
