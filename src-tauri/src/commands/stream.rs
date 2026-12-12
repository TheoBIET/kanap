use crate::models::media::PreparedStream;
use crate::services::stream_server;
use crate::AppState;
use tauri::State;

/// Prepares a stream for playback.
/// - MP4: returns the direct remote URL (no processing needed)
/// - MKV/other: starts HLS remux in background, returns local HLS URL once first segment is ready
#[tauri::command]
pub async fn prepare_stream(
    state: State<'_, AppState>,
    remote_url: String,
    container_extension: String,
    selected_audio_track_index: Option<i64>,
    start_offset_seconds: Option<f64>,
) -> Result<PreparedStream, String> {
    let selected_audio_track_id =
        selected_audio_track_index.map(|index| format!("audio:{}", index));
    let normalized_start_offset_seconds = start_offset_seconds.unwrap_or(0.0).max(0.0);

    // If already MP4, use the remote URL directly — no remux needed
    if container_extension == "mp4" {
        eprintln!("[stream] Direct MP4: {}", remote_url);
        return Ok(PreparedStream {
            playback_url: remote_url,
            stream_kind: "direct".to_string(),
            media_tracks: vec![],
            selected_audio_track_id: None,
            start_offset_seconds: 0.0,
        });
    }

    let port = state
        .stream_server_port
        .load(std::sync::atomic::Ordering::Relaxed);
    if port == 0 {
        return Err("Stream server not ready yet".to_string());
    }

    // Start HLS remux (returns once first segment is ready, ffmpeg continues in background)
    let relative_path = stream_server::start_hls_remux(
        &remote_url,
        selected_audio_track_index,
        Some(normalized_start_offset_seconds),
    )
    .await?;
    Ok(PreparedStream {
        playback_url: format!("http://127.0.0.1:{}/files/{}", port, relative_path),
        stream_kind: "hls".to_string(),
        media_tracks: vec![],
        selected_audio_track_id,
        start_offset_seconds: normalized_start_offset_seconds,
    })
}

/// Returns a local proxy URL (legacy, kept for compatibility).
#[tauri::command]
pub fn get_proxy_url(state: State<'_, AppState>, remote_url: String) -> Result<String, String> {
    let port = state
        .stream_server_port
        .load(std::sync::atomic::Ordering::Relaxed);
    if port == 0 {
        return Err("Stream proxy server not ready yet".to_string());
    }
    let encoded = urlencoding::encode(&remote_url);
    Ok(format!("http://127.0.0.1:{}/stream?url={}", port, encoded))
}
