use serde::{Deserialize, Deserializer, Serialize};
use std::collections::HashMap;

// --- Flexible deserializers for Xtream API inconsistencies ---

/// Lenient number parsing: providers send ints, floats, strings, bools or null.
/// A malformed value becomes 0 instead of failing the whole response.
fn value_to_f64(v: &serde_json::Value) -> f64 {
    match v {
        serde_json::Value::Number(n) => n.as_f64().unwrap_or(0.0),
        serde_json::Value::String(s) => s.trim().parse::<f64>().unwrap_or(0.0),
        serde_json::Value::Bool(b) => f64::from(u8::from(*b)),
        _ => 0.0,
    }
}

/// Deserializes an int, a string containing a number, or null → i64
fn flex_i64<'de, D: Deserializer<'de>>(deserializer: D) -> std::result::Result<i64, D::Error> {
    let v = serde_json::Value::deserialize(deserializer)?;
    Ok(match &v {
        serde_json::Value::Number(n) => n.as_i64().unwrap_or_else(|| value_to_f64(&v) as i64),
        serde_json::Value::String(s) => s
            .trim()
            .parse::<i64>()
            .unwrap_or_else(|_| value_to_f64(&v) as i64),
        _ => value_to_f64(&v) as i64,
    })
}

/// Deserializes a float, a string containing a number, or null → f64
fn flex_f64<'de, D: Deserializer<'de>>(deserializer: D) -> std::result::Result<f64, D::Error> {
    let v = serde_json::Value::deserialize(deserializer)?;
    let n = value_to_f64(&v);
    Ok(if n.is_finite() { n } else { 0.0 })
}

/// Deserializes category_ids: can be [1,2], 1, "1", [], or null → Vec<i64>
fn flex_vec_i64<'de, D: Deserializer<'de>>(
    deserializer: D,
) -> std::result::Result<Vec<i64>, D::Error> {
    let v = serde_json::Value::deserialize(deserializer)?;
    match &v {
        serde_json::Value::Array(arr) => Ok(arr
            .iter()
            .filter_map(|item| match item {
                serde_json::Value::Number(n) => n.as_i64(),
                serde_json::Value::String(s) => s.parse::<i64>().ok(),
                _ => None,
            })
            .collect()),
        serde_json::Value::Number(n) => Ok(vec![n.as_i64().unwrap_or(0)]),
        serde_json::Value::String(s) => {
            if s.is_empty() {
                return Ok(vec![]);
            }
            Ok(s.parse::<i64>().map(|v| vec![v]).unwrap_or_default())
        }
        serde_json::Value::Null => Ok(vec![]),
        _ => Ok(vec![]),
    }
}

/// Deserializes a value that can be anything → String
fn flex_string<'de, D: Deserializer<'de>>(
    deserializer: D,
) -> std::result::Result<String, D::Error> {
    let v = serde_json::Value::deserialize(deserializer)?;
    match &v {
        serde_json::Value::String(s) => Ok(s.clone()),
        serde_json::Value::Number(n) => Ok(n.to_string()),
        serde_json::Value::Null => Ok(String::new()),
        serde_json::Value::Bool(b) => Ok(b.to_string()),
        _ => Ok(v.to_string()),
    }
}

/// Deserializes backdrop_path: can be an array of strings, a single string, or null
fn flex_vec_string<'de, D: Deserializer<'de>>(
    deserializer: D,
) -> std::result::Result<Vec<String>, D::Error> {
    let v = serde_json::Value::deserialize(deserializer)?;
    match &v {
        serde_json::Value::Array(arr) => Ok(arr
            .iter()
            .filter_map(|item| item.as_str().map(|s| s.to_string()))
            .collect()),
        serde_json::Value::String(s) => {
            if s.is_empty() {
                Ok(vec![])
            } else {
                Ok(vec![s.clone()])
            }
        }
        serde_json::Value::Null => Ok(vec![]),
        _ => Ok(vec![]),
    }
}

// Category (shared by live, vod, series)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct XtreamCategory {
    #[serde(default, deserialize_with = "flex_string")]
    pub category_id: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub category_name: String,
    #[serde(default, deserialize_with = "flex_i64")]
    pub parent_id: i64,
}

// Live Stream
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LiveStream {
    #[serde(default, deserialize_with = "flex_i64")]
    pub num: i64,
    #[serde(default, deserialize_with = "flex_string")]
    pub name: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub stream_type: String,
    #[serde(default, deserialize_with = "flex_i64")]
    pub stream_id: i64,
    #[serde(default, deserialize_with = "flex_string")]
    pub stream_icon: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub epg_channel_id: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub added: String,
    #[serde(default, deserialize_with = "flex_i64")]
    pub is_adult: i64,
    #[serde(default, deserialize_with = "flex_string")]
    pub category_id: String,
    #[serde(default, deserialize_with = "flex_vec_i64")]
    pub category_ids: Vec<i64>,
    #[serde(default, deserialize_with = "flex_i64")]
    pub tv_archive: i64,
    #[serde(default, deserialize_with = "flex_i64")]
    pub tv_archive_duration: i64,
    #[serde(default, deserialize_with = "flex_string")]
    pub custom_sid: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub direct_source: String,
}

// VOD Stream
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VodStream {
    #[serde(default, deserialize_with = "flex_i64")]
    pub num: i64,
    #[serde(default, deserialize_with = "flex_string")]
    pub name: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub stream_type: String,
    #[serde(default, deserialize_with = "flex_i64")]
    pub stream_id: i64,
    #[serde(default, deserialize_with = "flex_string")]
    pub stream_icon: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub rating: String,
    #[serde(default, deserialize_with = "flex_f64")]
    pub rating_5based: f64,
    #[serde(default, deserialize_with = "flex_string")]
    pub tmdb: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub trailer: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub added: String,
    #[serde(default, deserialize_with = "flex_i64")]
    pub is_adult: i64,
    #[serde(default, deserialize_with = "flex_string")]
    pub category_id: String,
    #[serde(default, deserialize_with = "flex_vec_i64")]
    pub category_ids: Vec<i64>,
    #[serde(default, deserialize_with = "flex_string")]
    pub container_extension: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub custom_sid: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub direct_source: String,
}

// VOD Info (detailed movie info)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VodInfo {
    #[serde(default)]
    pub info: VodInfoDetails,
    #[serde(default)]
    pub movie_data: Option<serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct VodInfoDetails {
    #[serde(default, deserialize_with = "flex_string")]
    pub tmdb_id: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub name: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub o_name: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub cover_big: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub movie_image: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub releasedate: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub youtube_trailer: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub director: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub actors: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub cast: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub description: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub plot: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub genre: String,
    #[serde(default, deserialize_with = "flex_vec_string")]
    pub backdrop_path: Vec<String>,
    #[serde(default, deserialize_with = "flex_i64")]
    pub duration_secs: i64,
    #[serde(default, deserialize_with = "flex_string")]
    pub duration: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub country: String,
}

// Series
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Series {
    #[serde(default, deserialize_with = "flex_i64")]
    pub num: i64,
    #[serde(default, deserialize_with = "flex_string")]
    pub name: String,
    #[serde(default, deserialize_with = "flex_i64")]
    pub series_id: i64,
    #[serde(default, deserialize_with = "flex_string")]
    pub cover: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub plot: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub cast: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub director: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub genre: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub release_date: String,
    #[serde(default, rename = "releaseDate", deserialize_with = "flex_string")]
    pub release_date_alt: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub rating: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub rating_5based: String,
    #[serde(default, deserialize_with = "flex_vec_string")]
    pub backdrop_path: Vec<String>,
    #[serde(default, deserialize_with = "flex_string")]
    pub youtube_trailer: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub tmdb: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub episode_run_time: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub category_id: String,
    #[serde(default, deserialize_with = "flex_vec_i64")]
    pub category_ids: Vec<i64>,
    #[serde(default, deserialize_with = "flex_string")]
    pub last_modified: String,
}

impl Series {
    /// Get the release date, preferring release_date over releaseDate
    pub fn get_release_date(&self) -> &str {
        if !self.release_date.is_empty() {
            &self.release_date
        } else {
            &self.release_date_alt
        }
    }
}

// Series Info (with episodes)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SeriesInfo {
    #[serde(default)]
    pub seasons: Vec<serde_json::Value>,
    #[serde(default)]
    pub info: SeriesInfoDetails,
    #[serde(default)]
    pub episodes: HashMap<String, Vec<Episode>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct SeriesInfoDetails {
    #[serde(default, deserialize_with = "flex_string")]
    pub name: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub cover: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub plot: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub cast: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub director: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub genre: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub release_date: String,
    #[serde(default, rename = "releaseDate", deserialize_with = "flex_string")]
    pub release_date_alt: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub rating: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub rating_5based: String,
    #[serde(default, deserialize_with = "flex_vec_string")]
    pub backdrop_path: Vec<String>,
    #[serde(default, deserialize_with = "flex_string")]
    pub youtube_trailer: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub tmdb: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub episode_run_time: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub category_id: String,
    #[serde(default, deserialize_with = "flex_vec_i64")]
    pub category_ids: Vec<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Episode {
    #[serde(default, deserialize_with = "flex_string")]
    pub id: String,
    #[serde(default, deserialize_with = "flex_i64")]
    pub episode_num: i64,
    #[serde(default, deserialize_with = "flex_string")]
    pub title: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub container_extension: String,
    #[serde(default)]
    pub info: EpisodeInfo,
    #[serde(default, deserialize_with = "flex_i64")]
    pub season: i64,
    #[serde(default, deserialize_with = "flex_string")]
    pub added: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub custom_sid: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub direct_source: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct EpisodeInfo {
    #[serde(default, deserialize_with = "flex_string")]
    pub air_date: String,
    #[serde(default, deserialize_with = "flex_f64")]
    pub rating: f64,
    #[serde(default, deserialize_with = "flex_i64")]
    pub duration_secs: i64,
    #[serde(default, deserialize_with = "flex_string")]
    pub duration: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub movie_image: String,
    #[serde(default, deserialize_with = "flex_i64")]
    pub bitrate: i64,
}

// EPG
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EpgListing {
    #[serde(default, deserialize_with = "flex_string")]
    pub id: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub epg_id: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub title: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub lang: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub start: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub end: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub description: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub channel_id: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub start_timestamp: String,
    #[serde(default, deserialize_with = "flex_string")]
    pub stop_timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShortEpgResponse {
    #[serde(default)]
    pub epg_listings: Vec<EpgListing>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tolerates_inconsistent_provider_values() {
        let json = r#"[
            {"num": "3", "name": 12, "stream_id": "1001", "is_adult": "1", "category_id": 5},
            {"num": 4.0, "name": "Chaîne", "stream_id": 1002, "is_adult": null, "category_id": null},
            {"num": "n/a", "name": null, "stream_id": "1003", "is_adult": true}
        ]"#;
        let streams: Vec<LiveStream> = serde_json::from_str(json).unwrap();
        assert_eq!(streams.len(), 3);
        assert_eq!(streams[0].stream_id, 1001);
        assert_eq!(streams[0].name, "12");
        assert_eq!(streams[0].is_adult, 1);
        assert_eq!(streams[0].category_id, "5");
        assert_eq!(streams[1].num, 4);
        assert_eq!(streams[2].num, 0);
        assert_eq!(streams[2].name, "");
        assert_eq!(streams[2].is_adult, 1);
    }
}
