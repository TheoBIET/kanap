//! Local playback server on 127.0.0.1.
//!
//! - `/p/<token>`: streaming proxy to the provider. The token is the upstream
//!   URL sealed with a key that only lives in this process, so credentials
//!   never reach the WebView and any origin can be served without CORS
//!   trouble. HLS playlists are rewritten so every segment goes through the
//!   proxy too; `Range` requests are forwarded for direct files.
//! - `/files/...`: HLS produced by ffmpeg for containers the WebView cannot
//!   play (MKV, AVI…). Only one remux runs at a time; it is killed when
//!   playback stops or another one starts.

use crate::models::media::MediaTrack;
use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce,
};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD as B64, Engine};
use futures_util::TryStreamExt;
use rand::RngCore;
use serde::Deserialize;
use std::collections::HashMap;
use std::net::SocketAddr;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::{Mutex, OnceLock};
use std::time::Duration;
use tokio::process::{Child, Command};
use warp::http::{HeaderMap, HeaderValue, Response, StatusCode};
use warp::hyper::Body;
use warp::Filter;

// ---------------------------------------------------------------------------
// Paths
// ---------------------------------------------------------------------------

static STREAMS_DIR: OnceLock<PathBuf> = OnceLock::new();

/// Sets where remuxed HLS files go (the app cache dir). Call once at startup.
pub fn init_streams_dir(cache_dir: PathBuf) {
    let _ = STREAMS_DIR.set(cache_dir.join("streams"));
}

pub fn streams_dir() -> PathBuf {
    let dir = STREAMS_DIR
        .get()
        .cloned()
        .unwrap_or_else(|| std::env::temp_dir().join("xtreamify_streams"));
    let _ = std::fs::create_dir_all(&dir);
    dir
}

/// Removes HLS files left by a previous run.
pub fn clean_streams_cache() {
    let _ = std::fs::remove_dir_all(streams_dir());
}

// ---------------------------------------------------------------------------
// URL sealing
// ---------------------------------------------------------------------------

fn sealing_cipher() -> &'static Aes256Gcm {
    static CIPHER: OnceLock<Aes256Gcm> = OnceLock::new();
    CIPHER.get_or_init(|| {
        let mut key = [0u8; 32];
        rand::thread_rng().fill_bytes(&mut key);
        Aes256Gcm::new(&key.into())
    })
}

/// Opaque token for an upstream URL, valid until the app quits.
pub fn seal(url: &str) -> String {
    let mut nonce = [0u8; 12];
    rand::thread_rng().fill_bytes(&mut nonce);
    let ciphertext = sealing_cipher()
        .encrypt(Nonce::from_slice(&nonce), url.as_bytes())
        .expect("AES-GCM encryption of a short URL cannot fail");
    let mut out = nonce.to_vec();
    out.extend(ciphertext);
    B64.encode(out)
}

pub fn unseal(token: &str) -> Option<String> {
    let bytes = B64.decode(token).ok()?;
    if bytes.len() < 13 {
        return None;
    }
    let (nonce, ciphertext) = bytes.split_at(12);
    let plain = sealing_cipher()
        .decrypt(Nonce::from_slice(nonce), ciphertext)
        .ok()?;
    String::from_utf8(plain).ok()
}

pub fn proxy_url(port: u16, upstream: &str) -> String {
    format!("http://127.0.0.1:{}/p/{}", port, seal(upstream))
}

// ---------------------------------------------------------------------------
// HLS playlist rewriting
// ---------------------------------------------------------------------------

fn resolve(base: &reqwest::Url, reference: &str) -> Option<String> {
    base.join(reference.trim()).ok().map(|url| url.to_string())
}

/// Rewrites every URI of an HLS playlist (segments, variants, keys, maps)
/// to go through the proxy, resolving relative URIs against `base`.
pub fn rewrite_playlist(playlist: &str, base: &reqwest::Url, port: u16) -> String {
    let rewrite_attr = |line: &str| -> String {
        // URI="..." inside tags such as #EXT-X-KEY, #EXT-X-MEDIA, #EXT-X-MAP.
        let Some(start) = line.find("URI=\"") else {
            return line.to_string();
        };
        let value_start = start + 5;
        let Some(len) = line[value_start..].find('"') else {
            return line.to_string();
        };
        let reference = &line[value_start..value_start + len];
        match resolve(base, reference) {
            Some(url) => format!(
                "{}{}{}",
                &line[..value_start],
                proxy_url(port, &url),
                &line[value_start + len..]
            ),
            None => line.to_string(),
        }
    };

    playlist
        .lines()
        .map(|line| {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                line.to_string()
            } else if trimmed.starts_with('#') {
                rewrite_attr(line)
            } else {
                resolve(base, trimmed)
                    .map(|url| proxy_url(port, &url))
                    .unwrap_or_else(|| line.to_string())
            }
        })
        .collect::<Vec<_>>()
        .join("\n")
}

fn is_playlist(url: &reqwest::Url, content_type: Option<&str>) -> bool {
    let content_type = content_type.unwrap_or_default().to_ascii_lowercase();
    content_type.contains("mpegurl") || url.path().to_ascii_lowercase().ends_with(".m3u8")
}

// ---------------------------------------------------------------------------
// Proxy handler
// ---------------------------------------------------------------------------

fn proxy_client() -> &'static reqwest::Client {
    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(15))
            // Some panels refuse requests without a player-like user agent.
            .user_agent("VLC/3.0.20 LibVLC/3.0.20")
            .build()
            .expect("static HTTP client configuration is valid")
    })
}

fn error_response(status: StatusCode, message: &str) -> Response<Body> {
    Response::builder()
        .status(status)
        .header("content-type", "text/plain")
        .body(Body::from(message.to_string()))
        .expect("static response is valid")
}

const FORWARDED_RESPONSE_HEADERS: [&str; 5] = [
    "content-type",
    "content-length",
    "content-range",
    "accept-ranges",
    "last-modified",
];

async fn proxy(
    token: String,
    method: warp::http::Method,
    headers: HeaderMap,
    port: u16,
) -> Response<Body> {
    let Some(upstream) = unseal(&token) else {
        return error_response(StatusCode::NOT_FOUND, "Unknown stream");
    };

    let mut request = proxy_client().request(
        if method == warp::http::Method::HEAD {
            reqwest::Method::HEAD
        } else {
            reqwest::Method::GET
        },
        &upstream,
    );
    if let Some(range) = headers.get("range").and_then(|v| v.to_str().ok()) {
        request = request.header("range", range);
    }

    let response = match request.send().await {
        Ok(response) => response,
        Err(e) => {
            eprintln!("[proxy] upstream error: {}", e.without_url());
            return error_response(StatusCode::BAD_GATEWAY, "Upstream unreachable");
        }
    };

    let status =
        StatusCode::from_u16(response.status().as_u16()).unwrap_or(StatusCode::BAD_GATEWAY);
    let final_url = response.url().clone();
    let content_type = response
        .headers()
        .get("content-type")
        .and_then(|v| v.to_str().ok())
        .map(str::to_string);

    if status.is_success() && is_playlist(&final_url, content_type.as_deref()) {
        let text = match response.text().await {
            Ok(text) => text,
            Err(_) => return error_response(StatusCode::BAD_GATEWAY, "Broken playlist"),
        };
        return Response::builder()
            .status(StatusCode::OK)
            .header("content-type", "application/vnd.apple.mpegurl")
            .header("cache-control", "no-cache")
            .body(Body::from(rewrite_playlist(&text, &final_url, port)))
            .expect("playlist response is valid");
    }

    let mut builder = Response::builder().status(status);
    for name in FORWARDED_RESPONSE_HEADERS {
        if let Some(value) = response.headers().get(name) {
            if let Ok(value) = HeaderValue::from_bytes(value.as_bytes()) {
                builder = builder.header(name, value);
            }
        }
    }
    // When the WebView closes the connection, hyper drops this stream and
    // with it the upstream request, freeing the provider connection.
    let body = Body::wrap_stream(response.bytes_stream().map_err(std::io::Error::other));
    builder
        .body(body)
        .unwrap_or_else(|_| error_response(StatusCode::BAD_GATEWAY, "Invalid upstream response"))
}

/// Starts the server and returns its port.
pub async fn start_stream_server() -> u16 {
    let health = warp::path("health").map(|| "ok");

    let mut no_cache = HeaderMap::new();
    no_cache.insert(
        "cache-control",
        HeaderValue::from_static("no-cache, no-store"),
    );
    let files = warp::path("files")
        .and(warp::fs::dir(streams_dir()))
        .with(warp::reply::with::headers(no_cache));

    let port_cell = std::sync::Arc::new(std::sync::atomic::AtomicU16::new(0));
    let port_for_proxy = port_cell.clone();
    let proxy_route = warp::path!("p" / String)
        .and(warp::method())
        .and(warp::header::headers_cloned())
        .then(move |token, method, headers| {
            let port = port_for_proxy.load(std::sync::atomic::Ordering::Relaxed);
            proxy(token, method, headers, port)
        });

    let cors = warp::cors()
        .allow_any_origin()
        .allow_methods(vec!["GET", "HEAD", "OPTIONS"])
        .allow_headers(vec!["range", "content-type"])
        .expose_headers(vec!["content-length", "content-range", "accept-ranges"]);

    let routes = health.or(files).or(proxy_route).with(cors);
    let (addr, server) = warp::serve(routes).bind_ephemeral(SocketAddr::from(([127, 0, 0, 1], 0)));
    port_cell.store(addr.port(), std::sync::atomic::Ordering::Relaxed);
    tokio::spawn(server);
    addr.port()
}

// ---------------------------------------------------------------------------
// ffmpeg
// ---------------------------------------------------------------------------

/// Absolute path of a bundled or installed ffmpeg tool. Apps started from
/// the Finder do not inherit the shell PATH, so look in the usual places.
pub fn ffmpeg_tool(name: &str) -> Option<PathBuf> {
    if cfg!(any(target_os = "android", target_os = "ios")) {
        return None;
    }
    let exe = if cfg!(windows) {
        format!("{}.exe", name)
    } else {
        name.to_string()
    };
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(dir) = std::env::var("XTREAMIFY_FFMPEG_DIR") {
        candidates.push(PathBuf::from(dir).join(&exe));
    }
    if let Some(dir) = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(Path::to_path_buf))
    {
        candidates.push(dir.join(&exe));
    }
    for dir in ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"] {
        candidates.push(Path::new(dir).join(&exe));
    }
    if let Some(path) = std::env::var_os("PATH") {
        candidates.extend(std::env::split_paths(&path).map(|dir| dir.join(&exe)));
    }
    candidates.into_iter().find(|path| path.is_file())
}

pub fn ffmpeg_available() -> bool {
    static AVAILABLE: OnceLock<bool> = OnceLock::new();
    *AVAILABLE.get_or_init(|| ffmpeg_tool("ffmpeg").is_some())
}

#[derive(Debug, Default, Deserialize)]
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

fn track_label(stream: &ProbeStream) -> String {
    let tag = |key: &str| {
        stream
            .tags
            .as_ref()
            .and_then(|tags| tags.get(key))
            .filter(|value| !value.trim().is_empty())
            .cloned()
    };
    if let Some(title) = tag("title") {
        return title;
    }
    let codec = stream.codec_name.as_deref().unwrap_or("?").to_uppercase();
    let channels = match stream.channels {
        Some(1) => " Mono".to_string(),
        Some(2) => " Stereo".to_string(),
        Some(n) if n > 2 => format!(" {}.1", n - 1),
        _ => String::new(),
    };
    match tag("language") {
        Some(language) => format!("{} ({}{})", language.to_uppercase(), codec, channels),
        None => format!("Audio {} ({}{})", stream.index, codec, channels),
    }
}

/// What ffprobe found in a file.
#[derive(Debug, Default)]
pub struct Probe {
    pub video_codec: Option<String>,
    pub audio_tracks: Vec<MediaTrack>,
}

pub async fn probe(upstream: &str) -> Probe {
    let Some(ffprobe) = ffmpeg_tool("ffprobe") else {
        return Probe::default();
    };
    let output = Command::new(ffprobe)
        .args(["-v", "quiet", "-print_format", "json", "-show_streams"])
        .arg(upstream)
        .kill_on_drop(true)
        .output();
    let Ok(Ok(output)) = tokio::time::timeout(Duration::from_secs(20), output).await else {
        return Probe::default();
    };
    let parsed: ProbeResult = serde_json::from_slice(&output.stdout).unwrap_or_default();
    let video_codec = parsed
        .streams
        .iter()
        .find(|s| s.codec_type == "video")
        .and_then(|s| s.codec_name.clone());
    let audio_tracks = parsed
        .streams
        .iter()
        .filter(|s| s.codec_type == "audio")
        .map(|s| MediaTrack {
            id: format!("audio:{}", s.index),
            kind: "audio".to_string(),
            index: s.index,
            label: track_label(s),
            language: s
                .tags
                .as_ref()
                .and_then(|t| t.get("language"))
                .cloned()
                .unwrap_or_default(),
            codec: s.codec_name.clone().unwrap_or_default(),
            channels: s.channels,
            is_default: s.disposition.as_ref().is_some_and(|d| d.default > 0),
            is_forced: s.disposition.as_ref().is_some_and(|d| d.forced > 0),
            source: None,
            available: true,
        })
        .collect();
    Probe {
        video_codec,
        audio_tracks,
    }
}

struct RemuxJob {
    child: Child,
    dir: PathBuf,
}

/// The remux currently running (at most one: one player at a time).
#[derive(Default)]
pub struct StreamJobs {
    current: Mutex<Option<RemuxJob>>,
}

impl StreamJobs {
    fn replace(&self, job: Option<RemuxJob>) {
        let previous = {
            let mut current = self.current.lock().unwrap_or_else(|p| p.into_inner());
            std::mem::replace(&mut *current, job)
        };
        if let Some(mut previous) = previous {
            let _ = previous.child.start_kill();
            let _ = std::fs::remove_dir_all(&previous.dir);
        }
    }

    /// Stops the running remux and frees its provider connection.
    pub fn stop_all(&self) {
        self.replace(None);
    }

    fn exit_status(&self, dir: &Path) -> Option<std::process::ExitStatus> {
        let mut current = self.current.lock().unwrap_or_else(|p| p.into_inner());
        match current.as_mut() {
            Some(job) if job.dir == dir => job.child.try_wait().ok().flatten(),
            // Replaced or stopped meanwhile: report it as a failure.
            _ => std::process::ExitStatus::default().into(),
        }
    }
}

/// Segments to wait for before playback starts (6 s each).
const MIN_SEGMENTS: usize = 3;
const START_TIMEOUT: Duration = Duration::from_secs(45);

pub struct RemuxRequest<'a> {
    pub upstream: &'a str,
    pub start_seconds: f64,
    pub audio_stream_index: Option<i64>,
    /// Re-encode video to H.264 (codecs the WebView cannot decode).
    pub transcode_video: bool,
}

fn remux_args(request: &RemuxRequest, playlist: &Path) -> Vec<String> {
    let mut args: Vec<String> = vec![
        "-hide_banner".into(),
        "-loglevel".into(),
        "error".into(),
        "-nostdin".into(),
        "-reconnect".into(),
        "1".into(),
        "-reconnect_streamed".into(),
        "1".into(),
        "-reconnect_delay_max".into(),
        "5".into(),
        "-probesize".into(),
        "10M".into(),
        "-analyzeduration".into(),
        "10M".into(),
    ];
    if request.start_seconds > 0.0 {
        args.extend(["-ss".into(), format!("{:.3}", request.start_seconds)]);
    }
    let audio_map = request
        .audio_stream_index
        .map(|index| format!("0:{}?", index))
        .unwrap_or_else(|| "0:a:0?".into());
    args.extend([
        "-i".into(),
        request.upstream.into(),
        "-map".into(),
        "0:v:0".into(),
        "-map".into(),
        audio_map,
    ]);
    if request.transcode_video {
        if cfg!(target_os = "macos") {
            args.extend([
                "-c:v".into(),
                "h264_videotoolbox".into(),
                "-b:v".into(),
                "8M".into(),
            ]);
        } else {
            args.extend([
                "-c:v".into(),
                "libx264".into(),
                "-preset".into(),
                "veryfast".into(),
                "-crf".into(),
                "21".into(),
            ]);
        }
        args.extend(["-pix_fmt".into(), "yuv420p".into()]);
    } else {
        args.extend(["-c:v".into(), "copy".into()]);
    }
    args.extend([
        "-c:a".into(),
        "aac".into(),
        "-ac".into(),
        "2".into(),
        "-b:a".into(),
        "192k".into(),
        "-f".into(),
        "hls".into(),
        "-hls_time".into(),
        "6".into(),
        "-hls_list_size".into(),
        "0".into(),
        "-hls_playlist_type".into(),
        "event".into(),
        "-hls_segment_type".into(),
        "mpegts".into(),
        playlist.to_string_lossy().into_owned(),
    ]);
    args
}

/// Starts ffmpeg and waits until enough HLS segments exist. Returns the
/// playlist path relative to `/files/`.
pub async fn start_remux(jobs: &StreamJobs, request: RemuxRequest<'_>) -> Result<String, String> {
    let ffmpeg = ffmpeg_tool("ffmpeg").ok_or_else(|| "FFMPEG_MISSING".to_string())?;

    let mut id = [0u8; 12];
    rand::thread_rng().fill_bytes(&mut id);
    let session = B64.encode(id);
    let dir = streams_dir().join(&session);
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let playlist = dir.join("playlist.m3u8");

    let mut child = Command::new(ffmpeg)
        .args(remux_args(&request, &playlist))
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .kill_on_drop(true)
        .spawn()
        .map_err(|e| format!("Failed to start ffmpeg: {}", e))?;

    // Keep the last error lines for diagnostics without blocking ffmpeg.
    let stderr_tail = std::sync::Arc::new(Mutex::new(String::new()));
    if let Some(stderr) = child.stderr.take() {
        let tail = stderr_tail.clone();
        tokio::spawn(async move {
            use tokio::io::{AsyncBufReadExt, BufReader};
            let mut lines = BufReader::new(stderr).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                let mut tail = tail.lock().unwrap_or_else(|p| p.into_inner());
                if tail.len() < 2000 {
                    tail.push_str(&line);
                    tail.push('\n');
                }
            }
        });
    }

    jobs.replace(Some(RemuxJob {
        child,
        dir: dir.clone(),
    }));

    let deadline = tokio::time::Instant::now() + START_TIMEOUT;
    loop {
        tokio::time::sleep(Duration::from_millis(400)).await;
        let content = tokio::fs::read_to_string(&playlist)
            .await
            .unwrap_or_default();
        let segments = content.lines().filter(|l| l.ends_with(".ts")).count();
        let finished = content.contains("#EXT-X-ENDLIST");
        if segments >= MIN_SEGMENTS || (finished && segments > 0) {
            return Ok(format!("{}/playlist.m3u8", session));
        }
        if let Some(status) = jobs.exit_status(&dir) {
            if segments > 0 {
                return Ok(format!("{}/playlist.m3u8", session));
            }
            let detail = stderr_tail
                .lock()
                .map(|t| t.trim().to_string())
                .unwrap_or_default();
            eprintln!("[remux] ffmpeg exited ({}): {}", status, detail);
            return Err("STREAM_UNAVAILABLE".to_string());
        }
        if tokio::time::Instant::now() >= deadline {
            if segments > 0 {
                return Ok(format!("{}/playlist.m3u8", session));
            }
            jobs.stop_all();
            return Err("STREAM_TIMEOUT".to_string());
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sealed_tokens_round_trip_and_hide_the_url() {
        let url = "http://host/live/user/secret/1.m3u8";
        let token = seal(url);
        assert!(!token.contains("secret"));
        assert_eq!(unseal(&token).as_deref(), Some(url));
        assert!(unseal("garbage").is_none());
    }

    #[test]
    fn rewrites_segments_keys_and_variants() {
        let base = reqwest::Url::parse("http://cdn.example/hls/user/pass/1/index.m3u8").unwrap();
        let playlist = "#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI=\"key.bin\"\n#EXTINF:6,\nseg1.ts\n#EXTINF:6,\nhttp://other/seg2.ts\n";
        let out = rewrite_playlist(playlist, &base, 9000);
        let lines: Vec<&str> = out.lines().collect();
        assert_eq!(lines[0], "#EXTM3U");
        assert!(lines[1].starts_with("#EXT-X-KEY:METHOD=AES-128,URI=\"http://127.0.0.1:9000/p/"));
        assert!(!out.contains("pass"));

        let token = lines[3].rsplit('/').next().unwrap();
        assert_eq!(
            unseal(token).as_deref(),
            Some("http://cdn.example/hls/user/pass/1/seg1.ts")
        );
        let token = lines[5].rsplit('/').next().unwrap();
        assert_eq!(unseal(token).as_deref(), Some("http://other/seg2.ts"));
    }

    #[test]
    fn remux_starts_at_the_requested_offset() {
        let args = remux_args(
            &RemuxRequest {
                upstream: "http://x/1.mkv",
                start_seconds: 90.0,
                audio_stream_index: Some(2),
                transcode_video: false,
            },
            Path::new("/tmp/p.m3u8"),
        );
        let joined = args.join(" ");
        assert!(joined.contains("-ss 90.000 -i http://x/1.mkv"));
        assert!(joined.contains("-map 0:2?"));
        assert!(joined.contains("-c:v copy"));
        assert!(joined.contains("-hls_playlist_type event"));
    }
}
