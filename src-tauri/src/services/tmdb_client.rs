use crate::errors::{AppError, Result};
use crate::models::tmdb::*;
use serde::de::DeserializeOwned;

const TMDB_BASE_URL: &str = "https://api.themoviedb.org/3";

pub struct TmdbClient {
    api_key: String,
    language: String,
    client: reqwest::Client,
}

impl TmdbClient {
    pub fn new(api_key: &str, language: &str) -> Result<Self> {
        let tmdb_language = match language {
            "fr" => "fr-FR",
            "en" => "en-US",
            _ => "fr-FR",
        };

        let client = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(30))
            .build()
            .map_err(|e| AppError::Tmdb(format!("Failed to create HTTP client: {}", e)))?;

        Ok(Self {
            api_key: api_key.to_string(),
            language: tmdb_language.to_string(),
            client,
        })
    }

    /// Generic GET with JSON deserialization and retry on 429
    async fn get_json<T: DeserializeOwned>(&self, path: &str, extra_params: &str) -> Result<T> {
        let url = format!(
            "{}{}?api_key={}&language={}{}",
            TMDB_BASE_URL,
            path,
            self.api_key,
            self.language,
            if extra_params.is_empty() {
                String::new()
            } else {
                format!("&{}", extra_params)
            }
        );

        let mut retries = 0;
        loop {
            let response = self
                .client
                .get(&url)
                .send()
                .await
                .map_err(|e| AppError::Tmdb(format!("Request failed: {}", e)))?;

            if response.status() == reqwest::StatusCode::TOO_MANY_REQUESTS {
                if retries >= 2 {
                    return Err(AppError::Tmdb(
                        "TMDB rate limit exceeded after retries".to_string(),
                    ));
                }
                let wait = response
                    .headers()
                    .get("retry-after")
                    .and_then(|v| v.to_str().ok())
                    .and_then(|v| v.parse::<u64>().ok())
                    .unwrap_or(2);
                tokio::time::sleep(std::time::Duration::from_secs(wait)).await;
                retries += 1;
                continue;
            }

            if !response.status().is_success() {
                return Err(AppError::Tmdb(format!(
                    "TMDB returned status: {}",
                    response.status()
                )));
            }

            let text = response
                .text()
                .await
                .map_err(|e| AppError::Tmdb(format!("Failed to read response: {}", e)))?;

            return serde_json::from_str::<T>(&text)
                .map_err(|e| AppError::Tmdb(format!("Failed to parse TMDB response: {}", e)));
        }
    }

    // --- List endpoints ---

    pub async fn trending_all_week(&self) -> Result<TmdbPageResult<TmdbMultiItem>> {
        self.get_json("/trending/all/week", "").await
    }

    pub async fn trending_movies_week(&self) -> Result<TmdbPageResult<TmdbMovie>> {
        self.get_json("/trending/movie/week", "").await
    }

    pub async fn trending_tv_week(&self) -> Result<TmdbPageResult<TmdbTvShow>> {
        self.get_json("/trending/tv/week", "").await
    }

    pub async fn discover_movies(
        &self,
        genre_id: i64,
        sort_by: &str,
    ) -> Result<TmdbPageResult<TmdbMovie>> {
        self.get_json(
            "/discover/movie",
            &format!(
                "with_genres={}&sort_by={}&vote_count.gte=100",
                genre_id, sort_by
            ),
        )
        .await
    }

    pub async fn discover_tv(
        &self,
        genre_id: Option<i64>,
        sort_by: &str,
    ) -> Result<TmdbPageResult<TmdbTvShow>> {
        let params = match genre_id {
            Some(g) => format!("with_genres={}&sort_by={}&vote_count.gte=100", g, sort_by),
            None => format!("sort_by={}&vote_count.gte=100", sort_by),
        };
        self.get_json("/discover/tv", &params).await
    }

    // --- Detail endpoints ---

    pub async fn movie_videos(&self, tmdb_id: i64) -> Result<TmdbVideosResponse> {
        self.get_json(&format!("/movie/{}/videos", tmdb_id), "")
            .await
    }

    pub async fn tv_videos(&self, tmdb_id: i64) -> Result<TmdbVideosResponse> {
        self.get_json(&format!("/tv/{}/videos", tmdb_id), "").await
    }

    pub async fn movie_details(&self, tmdb_id: i64) -> Result<TmdbMovieDetailRaw> {
        self.get_json(&format!("/movie/{}", tmdb_id), "").await
    }

    pub async fn movie_credits(&self, tmdb_id: i64) -> Result<TmdbCredits> {
        self.get_json(&format!("/movie/{}/credits", tmdb_id), "")
            .await
    }

    pub async fn movie_similar(&self, tmdb_id: i64) -> Result<TmdbPageResult<TmdbMovie>> {
        self.get_json(&format!("/movie/{}/similar", tmdb_id), "")
            .await
    }

    pub async fn tv_details(&self, tmdb_id: i64) -> Result<TmdbTvDetailRaw> {
        self.get_json(&format!("/tv/{}", tmdb_id), "").await
    }

    pub async fn tv_credits(&self, tmdb_id: i64) -> Result<TmdbCredits> {
        self.get_json(&format!("/tv/{}/credits", tmdb_id), "").await
    }

    pub async fn tv_season(&self, tmdb_id: i64, season_number: i64) -> Result<TmdbSeason> {
        self.get_json(&format!("/tv/{}/season/{}", tmdb_id, season_number), "")
            .await
    }

    pub async fn tv_similar(&self, tmdb_id: i64) -> Result<TmdbPageResult<TmdbTvShow>> {
        self.get_json(&format!("/tv/{}/similar", tmdb_id), "").await
    }

    /// Test the API key by calling /configuration
    pub async fn test_connection(&self) -> Result<bool> {
        let result: std::result::Result<serde_json::Value, _> =
            self.get_json("/configuration", "").await;
        Ok(result.is_ok())
    }
}
