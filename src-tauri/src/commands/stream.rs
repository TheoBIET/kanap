use crate::models::media::PreparedStream;
use crate::services::stream_server::{self, RemuxRequest};
use crate::AppState;
use tauri::State;

/// Containers every WebView plays natively: streamed through the proxy as is.
const NATIVE_CONTAINERS: [&str; 4] = ["mp4", "m4v", "mov", "webm"];
/// Video codecs every WebView decodes; others are re-encoded to H.264.
const NATIVE_VIDEO_CODECS: [&str; 2] = ["h264", "vp9"];

fn wait_for_port(state: &AppState) -> Result<u16, String> {
    match state.stream_port() {
        0 => Err("Stream server not ready yet".to_string()),
        port => Ok(port),
    }
}

/// Prepares playback of a live channel ("live"), a film ("movie") or an
/// episode ("episode"). The returned URL points to the local server: the
/// provider URL and its credentials never leave the backend.
#[tauri::command]
pub async fn prepare_playback(
    state: State<'_, AppState>,
    profile_id: i64,
    kind: String,
    id: i64,
    extension: Option<String>,
    start_seconds: Option<f64>,
    audio_stream_index: Option<i64>,
) -> Result<PreparedStream, String> {
    let port = wait_for_port(&state)?;
    let (_, client) = state.active_client(profile_id)?;
    // A new playback always replaces the previous one.
    state.streams.stop_all();

    let extension = extension
        .map(|e| e.trim().trim_start_matches('.').to_ascii_lowercase())
        .filter(|e| !e.is_empty());

    let upstream = match kind.as_str() {
        "live" => {
            let url = client.get_live_stream_url(id, "m3u8");
            return Ok(PreparedStream {
                playback_url: stream_server::proxy_url(port, &url),
                stream_kind: "hls".into(),
                media_tracks: vec![],
                selected_audio_track_id: None,
                start_offset_seconds: 0.0,
            });
        }
        "movie" => client.get_vod_stream_url(id, extension.as_deref().unwrap_or("mp4")),
        "episode" => client.get_series_stream_url(id, extension.as_deref().unwrap_or("mp4")),
        other => return Err(format!("Unknown playback kind: {}", other)),
    };

    let native = extension
        .as_deref()
        .is_some_and(|ext| NATIVE_CONTAINERS.contains(&ext));
    if native || !stream_server::ffmpeg_available() {
        // Without ffmpeg (Android, or not installed) the WebView gets the file
        // as is; it plays what its decoders support.
        return Ok(PreparedStream {
            playback_url: stream_server::proxy_url(port, &upstream),
            stream_kind: "direct".into(),
            media_tracks: vec![],
            selected_audio_track_id: None,
            start_offset_seconds: 0.0,
        });
    }

    let probe = stream_server::probe(&upstream).await;
    let transcode_video = probe
        .video_codec
        .as_deref()
        .is_some_and(|codec| !NATIVE_VIDEO_CODECS.contains(&codec));
    let audio_stream_index = audio_stream_index.or_else(|| {
        probe
            .audio_tracks
            .iter()
            .find(|t| t.is_default)
            .or(probe.audio_tracks.first())
            .map(|t| t.index)
    });
    // Start a little before the resume point: ffmpeg cuts on keyframes.
    let start = start_seconds.unwrap_or(0.0).max(0.0);
    let start = if start > 15.0 { start - 10.0 } else { 0.0 };

    let relative = stream_server::start_remux(
        &state.streams,
        RemuxRequest {
            upstream: &upstream,
            start_seconds: start,
            audio_stream_index,
            transcode_video,
        },
    )
    .await?;

    Ok(PreparedStream {
        playback_url: format!("http://127.0.0.1:{}/files/{}", port, relative),
        stream_kind: "hls".into(),
        media_tracks: probe.audio_tracks,
        selected_audio_track_id: audio_stream_index.map(|index| format!("audio:{}", index)),
        start_offset_seconds: start,
    })
}

/// Stops the running remux, if any (player closed).
#[tauri::command]
pub fn stop_playback(state: State<'_, AppState>) {
    state.streams.stop_all();
}
