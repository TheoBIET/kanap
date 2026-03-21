use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
pub struct MediaTrack {
    pub id: String,
    pub kind: String,
    pub index: i64,
    pub label: String,
    pub language: String,
    pub codec: String,
    pub channels: Option<i64>,
    pub is_default: bool,
    pub is_forced: bool,
    pub source: Option<String>,
    pub available: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct PreparedStream {
    pub playback_url: String,
    pub stream_kind: String,
    pub media_tracks: Vec<MediaTrack>,
    pub selected_audio_track_id: Option<String>,
    pub start_offset_seconds: f64,
}
