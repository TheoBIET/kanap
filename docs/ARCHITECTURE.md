# Architecture

Kanap is a "heavy backend" Tauri app: the Rust side owns credentials, provider calls, caching and streaming; the React
side displays what commands return.

```mermaid
flowchart LR
  UI["React UI<br/>(TanStack Query)"] -- "invoke()" --> CMD["Tauri commands"]
  CMD --> SVC["services/"]
  SVC --> DB[("SQLite<br/>kanap.db")]
  SVC --> XT["Xtream provider"]
  SVC --> TMDB["TMDB API"]
  UI -- "video" --> PROXY["Local stream server<br/>127.0.0.1:port"]
  PROXY --> XT
  PROXY --> FF["ffmpeg remux<br/>(desktop)"]
```

## Data

- **Profiles** (`models/profile.rs`): one admin at least; optional PIN (salted SHA-256), adult-content filter, accent
  colour. Each profile has sources assigned and exactly one active source (`models/profile_source.rs`).
- **Sources** (`models/source.rs`): Xtream Codes accounts. Passwords are encrypted with AES-256-GCM; the key lives in
  the app data folder (`.encryption_key`, mode 0600).
- **Catalogue** (`services/catalog.rs`): live channels, movies and series of a source, cached in SQLite. Listing and
  search filter on the profile's active categories and adult filter; search is accent-insensitive through a
  pre-computed `search_name` column.
- **Watch history and favourites** (`commands/watchlist.rs`): per profile **and** source, so two sources never mix.
  Episodes record their series, which drives "continue watching" (latest episode per series) and series resume.
- **Schema**: `PRAGMA user_version` counts the migrations applied from `MIGRATIONS` in `services/database.rs`; each
  runs in a transaction with its version bump.
- **Earlier names**: on first launch, the database and key of an Xtreamify or Xtreamed install are copied over
  (`import_legacy_data`).

## Sync

`services/sync.rs` downloads a source's categories and items in six steps and reports progress with Tauri events
(`sync:progress`, `sync:complete`, `sync:error`). A category that fails is retried once; the sync fails only if every
category failed. The catalogue is written in one transaction off the async runtime, so a failed sync leaves the
previous catalogue intact. Two syncs of the same source never run at once.

## Playback

The UI calls `prepare_playback(profileId, kind, id, extension?, startSeconds?, audioStreamIndex?)` and gets a
`PreparedStream` (URL, `hls` or `direct`, audio tracks, start offset). The provider URL never leaves Rust:

| Case                               | What the backend returns                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Live channel                       | The provider's HLS playlist through the local proxy, playlists rewritten so every segment also goes through it           |
| mp4, m4v, mov, webm (or no ffmpeg) | The file through the local proxy, Range requests forwarded                                                               |
| mkv, avi, ts… with ffmpeg          | ffmpeg remuxes to HLS in the cache folder, starting near the resume point; HEVC and other codecs are transcoded to H.264 |

Proxy URLs are `/p/<token>`, the upstream URL sealed with a per-process AES key. One remux runs at a time;
`stop_playback` (or leaving the player) kills it. A seek outside what the remux produced prepares the stream again
from there.

The player (`src/features/player`) saves progress every 10 s and on pause, end and exit, and chains the next
episode at the end of an episode.

## Remote navigation

`src/shared/tv/useRemoteNavigation.ts` listens to arrows, Enter and Back on the window and moves focus to the nearest
focusable element in that direction (`spatialNavigation.ts`). Scopes (`data-nav-scope`) keep focus inside dialogs; the
player sets `data-nav-capture` and handles keys itself (seek, zap, controls).

## Android TV

The same app is built with `tauri android`. The manifest declares the Leanback launcher and a banner; cleartext HTTP is
allowed because the local proxy and most IPTV providers are plain HTTP. ffmpeg is not available there, so files that
WebView cannot play directly are not supported yet.
