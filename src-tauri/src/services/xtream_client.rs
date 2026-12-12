use crate::errors::{AppError, Result};
use crate::models::xtream::*;
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;
use std::time::Duration;

/// Shared HTTP client: one connection pool for every Xtream request.
pub fn http_client() -> &'static reqwest::Client {
    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(15))
            .timeout(Duration::from_secs(300))
            .user_agent(concat!("Xtreamify/", env!("CARGO_PKG_VERSION")))
            .build()
            .expect("static HTTP client configuration is valid")
    })
}

/// Turns a reqwest error into a message that never contains the request URL,
/// since Xtream URLs carry the account's credentials.
fn http_error(context: &str, error: reqwest::Error) -> AppError {
    AppError::Xtream(format!("{}: {}", context, error.without_url()))
}

/// First `max` characters of `text`, cut on a character boundary.
fn snippet(text: &str, max: usize) -> String {
    let mut out: String = text.chars().take(max).collect();
    if text.chars().nth(max).is_some() {
        out.push('…');
    }
    out
}

#[derive(Debug, Clone)]
pub struct XtreamClient {
    base_url: String,
    username: String,
    password: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct XtreamAuthResponse {
    pub user_info: serde_json::Value,
    pub server_info: serde_json::Value,
}

impl XtreamClient {
    pub fn new(base_url: &str, username: &str, password: &str) -> Self {
        Self {
            base_url: base_url.trim().trim_end_matches('/').to_string(),
            username: username.trim().to_string(),
            password: password.to_string(),
        }
    }

    fn credentials_query(&self) -> String {
        format!(
            "username={}&password={}",
            urlencoding::encode(&self.username),
            urlencoding::encode(&self.password)
        )
    }

    /// Build a player_api.php URL for `action` with extra query parameters.
    fn api_url(&self, action: Option<&str>, params: &[(&str, &str)]) -> String {
        let mut url = format!(
            "{}/player_api.php?{}",
            self.base_url,
            self.credentials_query()
        );
        if let Some(action) = action {
            url.push_str("&action=");
            url.push_str(&urlencoding::encode(action));
        }
        for (key, value) in params {
            url.push('&');
            url.push_str(key);
            url.push('=');
            url.push_str(&urlencoding::encode(value));
        }
        url
    }

    async fn get_text(&self, url: &str) -> Result<String> {
        let response = http_client()
            .get(url)
            // Some panels send broken compressed bodies: ask for the raw payload.
            .header(reqwest::header::ACCEPT_ENCODING, "identity")
            .send()
            .await
            .map_err(|e| http_error("Connection failed", e))?;

        let status = response.status();
        if !status.is_success() {
            return Err(AppError::Xtream(format!(
                "Server returned status: {}",
                status
            )));
        }

        let bytes = response
            .bytes()
            .await
            .map_err(|e| http_error("Failed to read response", e))?;
        Ok(String::from_utf8_lossy(&bytes).into_owned())
    }

    async fn get_json<T: serde::de::DeserializeOwned>(&self, url: &str) -> Result<T> {
        let text = self.get_text(url).await?;
        serde_json::from_str::<T>(&text).map_err(|err| {
            let detail = if serde_json::from_str::<serde_json::Value>(&text).is_ok() {
                format!(
                    "Unexpected response format: {} | {}",
                    err,
                    snippet(&text, 300)
                )
            } else {
                format!(
                    "Response is not valid JSON: {} | {}",
                    err,
                    snippet(&text, 200)
                )
            };
            AppError::Xtream(detail)
        })
    }

    pub async fn authenticate(&self) -> Result<XtreamAuthResponse> {
        let url = self.api_url(None, &[]);
        let auth_response: XtreamAuthResponse = self.get_json(&url).await?;

        if let Some(auth) = auth_response.user_info.get("auth") {
            if auth.as_i64() == Some(0) || auth.as_str() == Some("0") {
                return Err(AppError::Unauthorized("Invalid credentials".to_string()));
            }
        }
        Ok(auth_response)
    }

    // --- Categories ---

    pub async fn get_live_categories(&self) -> Result<Vec<XtreamCategory>> {
        self.get_json(&self.api_url(Some("get_live_categories"), &[]))
            .await
    }

    pub async fn get_vod_categories(&self) -> Result<Vec<XtreamCategory>> {
        self.get_json(&self.api_url(Some("get_vod_categories"), &[]))
            .await
    }

    pub async fn get_series_categories(&self) -> Result<Vec<XtreamCategory>> {
        self.get_json(&self.api_url(Some("get_series_categories"), &[]))
            .await
    }

    // --- Streams ---

    fn category_params(category_id: Option<&str>) -> Vec<(&'static str, &str)> {
        category_id
            .map(|id| vec![("category_id", id)])
            .unwrap_or_default()
    }

    pub async fn get_live_streams(&self, category_id: Option<&str>) -> Result<Vec<LiveStream>> {
        let params = Self::category_params(category_id);
        self.get_json(&self.api_url(Some("get_live_streams"), &params))
            .await
    }

    pub async fn get_vod_streams(&self, category_id: Option<&str>) -> Result<Vec<VodStream>> {
        let params = Self::category_params(category_id);
        self.get_json(&self.api_url(Some("get_vod_streams"), &params))
            .await
    }

    pub async fn get_series(&self, category_id: Option<&str>) -> Result<Vec<Series>> {
        let params = Self::category_params(category_id);
        self.get_json(&self.api_url(Some("get_series"), &params))
            .await
    }

    pub async fn get_vod_info(&self, vod_id: i64) -> Result<VodInfo> {
        let id = vod_id.to_string();
        self.get_json(&self.api_url(Some("get_vod_info"), &[("vod_id", &id)]))
            .await
    }

    pub async fn get_series_info(&self, series_id: i64) -> Result<SeriesInfo> {
        let id = series_id.to_string();
        self.get_json(&self.api_url(Some("get_series_info"), &[("series_id", &id)]))
            .await
    }

    // --- EPG ---

    pub async fn get_short_epg(
        &self,
        stream_id: i64,
        limit: Option<i32>,
    ) -> Result<ShortEpgResponse> {
        let id = stream_id.to_string();
        let limit = limit.map(|l| l.to_string());
        let mut params = vec![("stream_id", id.as_str())];
        if let Some(limit) = &limit {
            params.push(("limit", limit.as_str()));
        }
        self.get_json(&self.api_url(Some("get_short_epg"), &params))
            .await
    }

    // --- Stream URLs (no HTTP call). They contain credentials: never send
    // them to the frontend or to logs. ---

    fn stream_url(&self, kind: &str, id: i64, extension: &str) -> String {
        let prefix = if kind.is_empty() {
            String::new()
        } else {
            format!("/{}", kind)
        };
        format!(
            "{}{}/{}/{}/{}.{}",
            self.base_url,
            prefix,
            urlencoding::encode(&self.username),
            urlencoding::encode(&self.password),
            id,
            extension.trim_start_matches('.')
        )
    }

    pub fn get_live_stream_url(&self, stream_id: i64, extension: &str) -> String {
        self.stream_url("live", stream_id, extension)
    }

    pub fn get_vod_stream_url(&self, stream_id: i64, extension: &str) -> String {
        self.stream_url("movie", stream_id, extension)
    }

    pub fn get_series_stream_url(&self, episode_id: i64, extension: &str) -> String {
        self.stream_url("series", episode_id, extension)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_credentials_in_api_urls() {
        let client = XtreamClient::new("http://host:8080/", "user", "p&ss#1+");
        let url = client.api_url(Some("get_vod_streams"), &[("category_id", "12")]);
        assert_eq!(
            url,
            "http://host:8080/player_api.php?username=user&password=p%26ss%231%2B&action=get_vod_streams&category_id=12"
        );
    }

    #[test]
    fn encodes_credentials_in_stream_urls() {
        let client = XtreamClient::new("http://host", "us er", "p/w");
        assert_eq!(
            client.get_vod_stream_url(42, "mkv"),
            "http://host/movie/us%20er/p%2Fw/42.mkv"
        );
        assert_eq!(
            client.get_live_stream_url(7, ".m3u8"),
            "http://host/live/us%20er/p%2Fw/7.m3u8"
        );
    }

    #[test]
    fn snippet_never_splits_a_character() {
        let text = "é".repeat(600);
        let cut = snippet(&text, 500);
        assert_eq!(cut.chars().count(), 501);
        assert!(cut.ends_with('…'));
        assert_eq!(snippet("short", 500), "short");
    }
}
