use crate::models::media::MediaTrack;
use serde::Deserialize;
use std::collections::HashMap;
use std::net::SocketAddr;
use std::path::PathBuf;
use std::process::Stdio;
use std::time::Duration;
use tokio::process::Command;
use warp::Filter;

/// Returns the temp directory for stream files.
pub fn get_streams_dir() -> PathBuf {
    let dir = std::env::temp_dir().join("xtreamify_streams");
    std::fs::create_dir_all(&dir).ok();
    dir
}

/// Clean all cached HLS segments on startup.
pub fn clean_streams_cache() {
    let dir = get_streams_dir();
    if dir.exists() {
        if let Ok(entries) = std::fs::read_dir(&dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_dir() {
                    let _ = std::fs::remove_dir_all(&path);
                }
            }
        }
        eprintln!("[stream_server] Cleaned HLS cache");
    }
}

/// Start a local HTTP server that serves HLS segments and remuxed files.
/// Returns the port the server is listening on.
pub async fn start_stream_server() -> u16 {
    let streams_dir = get_streams_dir();

    // Health check
    let health = warp::path("health").map(|| "ok");

    // Serve HLS playlists + segments with Range support
    // Add no-cache headers so hls.js always gets the latest playlist
    let files =
        warp::path("files")
            .and(warp::fs::dir(streams_dir))
            .with(warp::reply::with::headers(
                vec![
                    ("cache-control", "no-cache, no-store, must-revalidate"),
                    ("pragma", "no-cache"),
                    ("expires", "0"),
                ]
                .into_iter()
                .collect::<std::collections::HashMap<&str, &str>>()
                .into_iter()
                .fold(warp::http::HeaderMap::new(), |mut map, (k, v)| {
                    map.insert(
                        warp::http::header::HeaderName::from_static(k),
                        warp::http::header::HeaderValue::from_static(v),
                    );
                    map
                }),
            ));

    let cors = warp::cors()
        .allow_any_origin()
        .allow_methods(vec!["GET", "HEAD", "OPTIONS"])
        .allow_headers(vec!["range", "content-type"]);

    let routes = health.or(files).with(cors);

    let (addr, server) = warp::serve(routes).bind_ephemeral(SocketAddr::from(([127, 0, 0, 1], 0)));

    let port = addr.port();
    eprintln!("[stream_server] Started on port {}", port);
    tokio::spawn(server);
    port
}

/// Hash a URL to a stable directory name.
fn hash_url(url: &str) -> String {
    use std::hash::{Hash, Hasher};
    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    url.hash(&mut hasher);
    format!("{:x}", hasher.finish())
}

fn base_stream_dir(remote_url: &str) -> PathBuf {
    get_streams_dir().join(hash_url(remote_url))
}

fn audio_variant_dir(
    remote_url: &str,
    selected_audio_track_index: Option<i64>,
    start_offset_seconds: Option<f64>,
) -> PathBuf {
    let variant = selected_audio_track_index
        .map(|index| format!("audio_{}", index))
        .unwrap_or_else(|| "audio_default".to_string());
    let offset = start_offset_seconds.unwrap_or(0.0).max(0.0).floor() as i64;
    base_stream_dir(remote_url)
        .join(format!("offset_{}", offset))
        .join(variant)
}

#[derive(Debug, Deserialize)]
struct ProbeResult {
    #[serde(default)]
    streams: Vec<ProbeStream>,
}

#[derive(Debug, Deserialize)]
struct ProbeStream {
    index: i64,
    #[serde(default)]
    codec_type: String,
    #[serde(default)]
    codec_name: Option<String>,
    #[serde(default)]
    channels: Option<i64>,
    #[serde(default)]
    disposition: Option<ProbeDisposition>,
    #[serde(default)]
    tags: Option<HashMap<String, String>>,
}

#[derive(Debug, Default, Deserialize)]
struct ProbeDisposition {
    #[serde(default)]
    default: i64,
    #[serde(default)]
    forced: i64,
}

fn build_track_label(stream: &ProbeStream) -> String {
    let tags = stream.tags.as_ref();
    let title = tags
        .and_then(|value| value.get("title"))
        .filter(|value| !value.trim().is_empty())
        .cloned();
    let language = tags
        .and_then(|value| value.get("language"))
        .filter(|value| !value.trim().is_empty())
        .cloned();
    let codec = stream
        .codec_name
        .as_deref()
        .unwrap_or("unknown")
        .to_uppercase();

    if let Some(title) = title {
        return title;
    }

    if stream.codec_type == "audio" {
        let channel_label = match stream.channels {
            Some(1) => "Mono".to_string(),
            Some(2) => "Stereo".to_string(),
            Some(channels) if channels > 2 => format!("{} ch", channels),
            _ => String::new(),
        };
        return match (language, channel_label.is_empty()) {
            (Some(language), false) => format!("{} ({}, {})", language, codec, channel_label),
            (Some(language), true) => format!("{} ({})", language, codec),
            (None, false) => format!("Audio {} ({})", stream.index, channel_label),
            (None, true) => format!("Audio {}", stream.index),
        };
    }

    match language {
        Some(language) => format!("{} ({})", language, codec),
        None => format!("Subtitle {}", stream.index),
    }
}

pub async fn probe_media_tracks(remote_url: &str) -> Result<Vec<MediaTrack>, String> {
    let output = Command::new("ffprobe")
        .args([
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_streams",
            remote_url,
        ])
        .output()
        .await
        .map_err(|e| format!("Failed to start ffprobe: {}. Is ffprobe installed?", e))?;

    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }

    let parsed: ProbeResult = serde_json::from_slice(&output.stdout).map_err(|e| e.to_string())?;

    let tracks = parsed
        .streams
        .into_iter()
        .filter(|stream| stream.codec_type == "audio" || stream.codec_type == "subtitle")
        .map(|stream| {
            let disposition = stream.disposition.as_ref();
            MediaTrack {
                id: format!("{}:{}", stream.codec_type, stream.index),
                kind: stream.codec_type.clone(),
                index: stream.index,
                label: build_track_label(&stream),
                language: stream
                    .tags
                    .as_ref()
                    .and_then(|value| value.get("language"))
                    .cloned()
                    .unwrap_or_default(),
                codec: stream.codec_name.unwrap_or_default(),
                channels: stream.channels,
                is_default: disposition.map(|value| value.default > 0).unwrap_or(false),
                is_forced: disposition.map(|value| value.forced > 0).unwrap_or(false),
                source: None,
                available: true,
            }
        })
        .collect();

    Ok(tracks)
}

pub async fn extract_subtitle_tracks(
    remote_url: &str,
    subtitle_track_indexes: &[i64],
) -> HashMap<i64, String> {
    let mut extracted = HashMap::new();

    if subtitle_track_indexes.is_empty() {
        return extracted;
    }

    let base_dir = base_stream_dir(remote_url);
    if std::fs::create_dir_all(&base_dir).is_err() {
        return extracted;
    }

    let hash = hash_url(remote_url);

    for subtitle_index in subtitle_track_indexes {
        let subtitle_path = base_dir.join(format!("subtitle_{}.vtt", subtitle_index));

        if !subtitle_path.exists() {
            let status = Command::new("ffmpeg")
                .args([
                    "-y",
                    "-i",
                    remote_url,
                    "-map",
                    &format!("0:{}?", subtitle_index),
                    "-c:s",
                    "webvtt",
                    subtitle_path.to_string_lossy().as_ref(),
                ])
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status()
                .await;

            if status
                .as_ref()
                .map(|value| !value.success())
                .unwrap_or(true)
            {
                continue;
            }
        }

        extracted.insert(
            *subtitle_index,
            format!("{}/subtitle_{}.vtt", hash, subtitle_index),
        );
    }

    extracted
}

/// Remux a remote MKV to local HLS segments via ffmpeg.
/// Returns immediately once the first segment is ready.
/// ffmpeg continues running in background to produce remaining segments.
/// Uses a lock file to prevent duplicate remuxes (React StrictMode calls effects twice).
pub async fn start_hls_remux(
    remote_url: &str,
    selected_audio_track_index: Option<i64>,
    start_offset_seconds: Option<f64>,
) -> Result<String, String> {
    let hash = hash_url(remote_url);
    let normalized_start_offset = start_offset_seconds.unwrap_or(0.0).max(0.0);
    let stream_dir = audio_variant_dir(
        remote_url,
        selected_audio_track_index,
        Some(normalized_start_offset),
    );
    std::fs::create_dir_all(&stream_dir).map_err(|e| e.to_string())?;

    let playlist_path = stream_dir.join("playlist.m3u8");
    let lock_path = stream_dir.join(".lock");

    // If a remux is already in progress (lock exists) or done (playlist has segments),
    // just wait for segments to appear — don't start a second ffmpeg
    let already_running = lock_path.exists();
    let already_done = playlist_path.exists() && {
        std::fs::read_to_string(&playlist_path)
            .unwrap_or_default()
            .contains(".ts")
    };

    if already_done {
        eprintln!("[stream_server] HLS cache hit: {}", hash);
        let variant = stream_dir
            .strip_prefix(get_streams_dir())
            .map_err(|e| e.to_string())?;
        return Ok(format!("{}/playlist.m3u8", variant.display()));
    }

    if !already_running {
        // Acquire lock
        std::fs::write(&lock_path, "").ok();

        eprintln!(
            "[stream_server] Starting HLS remux: {} → {}",
            remote_url,
            stream_dir.display()
        );

        let audio_map = selected_audio_track_index
            .map(|index| format!("0:{}?", index))
            .unwrap_or_else(|| "0:a:0?".to_string());

        // Spawn ffmpeg: MKV → HLS segments (mpegts)
        // No -tag:v flag — mpegts handles both H.264 and HEVC natively
        let mut ffmpeg_args = vec![
            "-y".to_string(),
            "-probesize".to_string(),
            "10M".to_string(),
            "-analyzeduration".to_string(),
            "10M".to_string(),
        ];
        if normalized_start_offset > 0.0 {
            ffmpeg_args.push("-ss".to_string());
            ffmpeg_args.push(format!("{:.3}", normalized_start_offset));
        }
        ffmpeg_args.extend([
            "-i".to_string(),
            remote_url.to_string(),
            "-map".to_string(),
            "0:v:0".to_string(),
            "-map".to_string(),
            audio_map,
            "-c:v".to_string(),
            "copy".to_string(),
            "-c:a".to_string(),
            "aac".to_string(),
            "-ac".to_string(),
            "2".to_string(),
            "-b:a".to_string(),
            "192k".to_string(),
            "-f".to_string(),
            "hls".to_string(),
            "-hls_time".to_string(),
            "6".to_string(),
            "-hls_list_size".to_string(),
            "0".to_string(),
            "-hls_segment_type".to_string(),
            "mpegts".to_string(),
            "-hls_flags".to_string(),
            "append_list".to_string(),
            "-loglevel".to_string(),
            "warning".to_string(),
            playlist_path.to_str().unwrap().to_string(),
        ]);

        let mut child = Command::new("ffmpeg")
            .args(ffmpeg_args)
            .stdout(Stdio::null())
            .stderr(Stdio::piped())
            .kill_on_drop(false)
            .spawn()
            .map_err(|e| format!("Failed to start ffmpeg: {}. Is ffmpeg installed?", e))?;

        // Log stderr in background
        if let Some(stderr) = child.stderr.take() {
            tokio::spawn(async move {
                use tokio::io::AsyncReadExt;
                let mut buf = String::new();
                let mut reader = tokio::io::BufReader::new(stderr);
                let _ = reader.read_to_string(&mut buf).await;
                if !buf.is_empty() {
                    eprintln!("[stream_server] ffmpeg HLS: {}", buf);
                }
            });
        }

        // Let ffmpeg run in background, clean up lock when done
        let lock_path_clone = lock_path.clone();
        let hash_clone = hash.clone();
        tokio::spawn(async move {
            let _ = child.wait().await;
            let _ = std::fs::remove_file(&lock_path_clone);
            eprintln!(
                "[stream_server] ffmpeg HLS finished for hash {}",
                hash_clone
            );
        });
    } else {
        eprintln!(
            "[stream_server] HLS remux already in progress for {}, waiting...",
            hash
        );
    }

    // Wait for enough segments (~1 min of content) before starting playback
    // This avoids buffering stalls when hls.js catches up to the remux frontier
    let min_segments = 10; // 10 × 6s = ~60s of buffer
    for _ in 0..120 {
        // poll every 1s, max 2 min
        tokio::time::sleep(Duration::from_millis(1000)).await;
        if playlist_path.exists() {
            let content = tokio::fs::read_to_string(&playlist_path)
                .await
                .unwrap_or_default();
            let segment_count = content.matches(".ts").count();
            if segment_count >= min_segments {
                eprintln!(
                    "[stream_server] {} HLS segments ready (~{}s of content)",
                    segment_count,
                    segment_count * 6
                );
                let variant = stream_dir
                    .strip_prefix(get_streams_dir())
                    .map_err(|e| e.to_string())?;
                return Ok(format!("{}/playlist.m3u8", variant.display()));
            }
            // If ffmpeg already finished (ENDLIST present), start with whatever we have
            if content.contains("#EXT-X-ENDLIST") && segment_count > 0 {
                eprintln!(
                    "[stream_server] Remux complete, {} segments total",
                    segment_count
                );
                let variant = stream_dir
                    .strip_prefix(get_streams_dir())
                    .map_err(|e| e.to_string())?;
                return Ok(format!("{}/playlist.m3u8", variant.display()));
            }
        }
    }

    // Timeout — start anyway if we have at least 1 segment
    if playlist_path.exists() {
        let content = tokio::fs::read_to_string(&playlist_path)
            .await
            .unwrap_or_default();
        if content.contains(".ts") {
            eprintln!("[stream_server] Timeout but segments available, starting anyway");
            let variant = stream_dir
                .strip_prefix(get_streams_dir())
                .map_err(|e| e.to_string())?;
            return Ok(format!("{}/playlist.m3u8", variant.display()));
        }
    }

    Err("Timeout waiting for HLS segments".to_string())
}
