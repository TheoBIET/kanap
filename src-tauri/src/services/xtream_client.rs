use crate::errors::{AppError, Result};
use crate::models::xtream::*;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone)]
pub struct XtreamClient {
    pub base_url: String,
    pub username: String,
    pub password: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct XtreamAuthResponse {
    pub user_info: serde_json::Value,
    pub server_info: serde_json::Value,
}

impl XtreamClient {
    pub fn new(base_url: &str, username: &str, password: &str) -> Self {
        // Normalize URL: remove trailing slash
        let base_url = base_url.trim_end_matches('/').to_string();

        Self {
            base_url,
            username: username.to_string(),
            password: password.to_string(),
        }
    }

    pub async fn authenticate(&self) -> Result<XtreamAuthResponse> {
        let url = format!(
            "{}/player_api.php?username={}&password={}",
            self.base_url, self.username, self.password
        );

        let client = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(60))
            .no_gzip()
            .no_brotli()
            .no_deflate()
            .build()
            .map_err(|e| AppError::Xtream(format!("Failed to create HTTP client: {}", e)))?;
        let response = client
            .get(&url)
            .send()
            .await
            .map_err(|e| AppError::Xtream(format!("Connection failed: {}", e)))?;

        if !response.status().is_success() {
            return Err(AppError::Xtream(format!(
                "Server returned status: {}",
                response.status()
            )));
        }

        let bytes = response
            .bytes()
            .await
            .map_err(|e| AppError::Xtream(format!("Failed to read response body: {}", e)))?;
        let text = String::from_utf8_lossy(&bytes);
        let auth_response: XtreamAuthResponse = serde_json::from_str(&text)
            .map_err(|e| AppError::Xtream(format!("Failed to parse response: {}", e)))?;

        // Check if authentication was successful by looking at user_info
        if let Some(auth) = auth_response.user_info.get("auth") {
            if auth.as_i64() == Some(0) || auth.as_str() == Some("0") {
                return Err(AppError::Unauthorized("Invalid credentials".to_string()));
            }
        }

        Ok(auth_response)
    }

    /// Build a player_api.php URL with the given action and optional extra query params.
    fn api_url(&self, action: &str) -> String {
        format!(
            "{}/player_api.php?username={}&password={}&action={}",
            self.base_url, self.username, self.password, action
        )
    }

    /// Generic GET request that deserializes JSON response.
    /// Streams response in chunks to handle massive payloads from Xtream servers.
    async fn get_json<T: serde::de::DeserializeOwned>(&self, url: &str) -> Result<T> {
        use futures_util::StreamExt;

        let client = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(300))
            .build()
            .map_err(|e| AppError::Xtream(format!("Failed to create HTTP client: {}", e)))?;

        let response = client
            .get(url)
            .header("Accept-Encoding", "identity") // Explicitly ask for no compression
            .send()
            .await
            .map_err(|e| AppError::Xtream(format!("Connection failed: {}", e)))?;

        if !response.status().is_success() {
            return Err(AppError::Xtream(format!(
                "Server returned status: {}",
                response.status()
            )));
        }

        // Stream the response body in chunks to handle huge payloads
        let mut body = Vec::new();
        let mut stream = response.bytes_stream();
        while let Some(chunk_result) = stream.next().await {
            let chunk = chunk_result
                .map_err(|e| AppError::Xtream(format!("Error reading response chunk: {}", e)))?;
            body.extend_from_slice(&chunk);
        }

        let text = String::from_utf8_lossy(&body).into_owned();

        match serde_json::from_str::<T>(&text) {
            Ok(result) => Ok(result),
            Err(serde_err) => {
                // Check if it's valid JSON at all
                let detail = match serde_json::from_str::<serde_json::Value>(&text) {
                    Ok(_) => {
                        let snippet = if text.len() > 500 {
                            &text[..500]
                        } else {
                            &text
                        };
                        format!(
                            "Valid JSON but deserialization failed: {} | Response snippet: {}",
                            serde_err, snippet
                        )
                    }
                    Err(_) => {
                        let snippet = if text.len() > 200 {
                            &text[..200]
                        } else {
                            &text
                        };
                        format!(
                            "Response is not valid JSON: {} | Raw snippet: {}",
                            serde_err, snippet
                        )
                    }
                };
                Err(AppError::Xtream(detail))
            }
        }
    }

    // --- Categories ---

    pub async fn get_live_categories(&self) -> Result<Vec<XtreamCategory>> {
        let url = self.api_url("get_live_categories");
        self.get_json(&url).await
    }

    pub async fn get_vod_categories(&self) -> Result<Vec<XtreamCategory>> {
        let url = self.api_url("get_vod_categories");
        self.get_json(&url).await
    }

    pub async fn get_series_categories(&self) -> Result<Vec<XtreamCategory>> {
        let url = self.api_url("get_series_categories");
        self.get_json(&url).await
    }

    // --- Streams ---

    pub async fn get_live_streams(&self, category_id: Option<&str>) -> Result<Vec<LiveStream>> {
        let mut url = self.api_url("get_live_streams");
        if let Some(cat_id) = category_id {
            url.push_str(&format!("&category_id={}", cat_id));
        }
        self.get_json(&url).await
    }

    pub async fn get_vod_streams(&self, category_id: Option<&str>) -> Result<Vec<VodStream>> {
        let mut url = self.api_url("get_vod_streams");
        if let Some(cat_id) = category_id {
            url.push_str(&format!("&category_id={}", cat_id));
        }
        self.get_json(&url).await
    }

    pub async fn get_vod_info(&self, vod_id: i64) -> Result<VodInfo> {
        let mut url = self.api_url("get_vod_info");
        url.push_str(&format!("&vod_id={}", vod_id));
        self.get_json(&url).await
    }

    pub async fn get_series(&self, category_id: Option<&str>) -> Result<Vec<Series>> {
        let mut url = self.api_url("get_series");
        if let Some(cat_id) = category_id {
            url.push_str(&format!("&category_id={}", cat_id));
        }
        self.get_json(&url).await
    }

    pub async fn get_series_info(&self, series_id: i64) -> Result<SeriesInfo> {
        let mut url = self.api_url("get_series_info");
        url.push_str(&format!("&series_id={}", series_id));
        self.get_json(&url).await
    }

    // --- EPG ---

    pub async fn get_short_epg(
        &self,
        stream_id: i64,
        limit: Option<i32>,
    ) -> Result<ShortEpgResponse> {
        let mut url = self.api_url("get_short_epg");
        url.push_str(&format!("&stream_id={}", stream_id));
        if let Some(limit) = limit {
            url.push_str(&format!("&limit={}", limit));
        }
        self.get_json(&url).await
    }

    // --- Stream URLs (no HTTP call, just build URLs) ---

    pub fn get_live_stream_url(&self, stream_id: i64, extension: &str) -> String {
        format!(
            "{}/live/{}/{}/{}.{}",
            self.base_url, self.username, self.password, stream_id, extension
        )
    }

    pub fn get_vod_stream_url(&self, stream_id: i64, extension: &str) -> String {
        format!(
            "{}/movie/{}/{}/{}.{}",
            self.base_url, self.username, self.password, stream_id, extension
        )
    }

    pub fn get_series_stream_url(&self, episode_id: i64, extension: &str) -> String {
        format!(
            "{}/series/{}/{}/{}.{}",
            self.base_url, self.username, self.password, episode_id, extension
        )
    }
}
