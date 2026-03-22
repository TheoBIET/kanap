# Xtreamify

Desktop IPTV application (Netflix-like) built with Tauri v2 + React 19.

## Architecture

- **Backend**: Rust (Tauri v2) — handles all business logic, Xtream API calls, TMDB metadata, SQLite storage, encryption, HLS proxy
- **Frontend**: React 19 + TypeScript — pure display layer, calls Rust via Tauri commands
- **Pattern**: "Heavy backend" — credentials, API calls, caching, stream proxying all stay in Rust. Frontend never touches Xtream API directly.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Desktop | Tauri v2 |
| Frontend | React 19, TypeScript |
| Routing | TanStack Router |
| Server state | TanStack Query |
| UI state | Zustand (persisted localStorage) |
| Forms | React Hook Form |
| CSS | Tailwind CSS v4 |
| i18n | react-i18next (FR + EN) |
| Icons | Lucide React |
| Avatars | DiceBear (6 styles) |
| Storage | SQLite (rusqlite) |
| HTTP client | reqwest |
| Encryption | AES-256-GCM (aes-gcm) |
| Video | HLS.js + HTML5 video |
| Stream proxy | warp (local HLS proxy) |

## Project Structure

### Frontend (feature-based)

```
src/
├── shared/
│   ├── components/  # AppLayout, Avatar, Button, CastCard, CategorySelector,
│   │                # CinematicSplash, CircularProgress, CountryPicker,
│   │                # DiceBearAvatar, Input, Modal, SourcePickerSheet,
│   │                # Spinner, StepIndicator, SyncModal, VirtualGrid
│   ├── hooks/       # useAccentColor
│   ├── types/       # profile, xtream, player, tmdb, sync, pagination
│   ├── constants/   # routes, accentColors, countryPatterns
│   ├── stores/      # profileStore (Zustand)
│   └── utils/       # cn (tailwind-merge), tmdb
├── features/
│   ├── auth/        # Setup wizard (first launch)
│   ├── profiles/    # Profile selection, PIN verification
│   ├── admin/       # Source + profile management, settings, dashboard
│   ├── home/        # Home page with hero billboard/carousel, content cards
│   ├── live/        # Live TV channels + player
│   ├── movies/      # VOD catalog + detail + player
│   ├── series/      # Series catalog + detail + episode player
│   └── player/      # VideoPlayer, PlayerControls, PlayerShell, PlayerSidePanel
│                    # + playerPreferencesStore (Zustand)
├── i18n/            # fr.json, en.json
├── index.css        # Tailwind v4 theme (custom CSS variables)
├── main.tsx         # React DOM entry point
└── router.tsx       # TanStack Router config
```

### Backend (Rust)

```
src-tauri/src/
├── lib.rs           # AppState (db, encryption_key, stream_server_port), command registration
├── main.rs          # Binary entry point
├── errors.rs        # AppError enum (thiserror)
├── bin/
│   └── sync_cli.rs  # CLI binary for manual source syncing
├── commands/
│   ├── auth.rs      # is_first_launch, setup_admin
│   ├── profiles.rs  # CRUD profiles, verify_pin
│   ├── sources.rs   # CRUD sources, test connection, assign/unassign to profiles
│   ├── sync.rs      # sync_source, needs_sync, get_source_stats
│   ├── live.rs      # categories, streams, search, player URLs, EPG
│   ├── vod.rs       # categories, streams, search, info, player URLs
│   ├── series.rs    # categories, list, search, info, player URLs
│   ├── stream.rs    # get_proxy_url, prepare_stream (HLS proxy)
│   ├── tmdb.rs      # TMDB API key management, home rows, movie/TV detail, trailers
│   ├── watchlist.rs # watch progress, continue watching, favorites
│   └── settings.rs  # app settings, active categories, locale, storage info, reset
├── services/
│   ├── database.rs  # SQLite init, migrations, queries
│   ├── crypto.rs    # AES-256-GCM encrypt/decrypt, key management
│   ├── xtream_client.rs  # HTTP client for Xtream API
│   ├── tmdb_client.rs    # HTTP client for TMDB API
│   ├── stream_server.rs  # Local warp-based HLS proxy server
│   └── sync.rs      # Source sync orchestration
└── models/
    ├── profile.rs         # User profile (name, PIN, avatar, color)
    ├── source.rs          # Xtream source (URL, credentials)
    ├── profile_source.rs  # Profile-source junction, active source tracking
    ├── xtream.rs          # Xtream API types (Live, VOD, Series, EPG, categories)
    ├── tmdb.rs            # TMDB API types (movies, TV, seasons, images)
    ├── media.rs           # Cached media metadata (ratings, genres, cast)
    └── mod.rs             # PaginatedResponse<T> generic wrapper
```

## Key Concepts

### Multi-profile system
Multi-profile system with admin management. Admin profile manages Xtream sources and assigns them to profiles. Each profile has one active source. PIN protection available.

### Source sync
Sources are synced once (first use) then cached in SQLite. Manual refresh available in admin. Sync uses Tauri events for real-time progress feedback.

### Xtream API
All API interactions go through `XtreamClient` in Rust. Stream URLs follow patterns:
- Live: `{url}/{username}/{password}/{stream_id}`
- VOD: `{url}/movie/{username}/{password}/{stream_id}.{ext}`
- Series: `{url}/series/{username}/{password}/{episode_id}.{ext}`

### Stream proxy
Local warp HTTP server proxies HLS streams, avoiding CORS issues and keeping credentials server-side.

### TMDB integration
Optional TMDB API key for enriched metadata (posters, descriptions, trailers, cast) on the home page and detail pages.

### Watchlist
Watch progress tracking (continue watching), watch-again suggestions, and favorites system.

## Commands

```bash
# Development
pnpm tauri dev

# Build
pnpm tauri build

# Type check frontend
npx tsc --noEmit

# Check Rust
cd src-tauri && cargo check
```

## Design

- Dark theme: `#0D0D0D` bg, `#E50914` accent
- Tailwind v4 custom theme via CSS variables (bg-bg-primary, text-text-primary, etc.)
- Custom animations: shake, shimmer, fade-in-up
- Font: Inter, Helvetica Neue, Arial, sans-serif
- All text in French by default, English available via i18n toggle

## Conventions

- Feature code goes in `src/features/{feature}/` with `pages/`, `hooks/`, `components/` subdirs
- Shared code only in `src/shared/` — never import from one feature into another
- Tauri commands return `Result<T, String>` — use `.map_err(|e| e.to_string())`
- All Xtream model fields use `#[serde(default)]` for API inconsistency resilience
- Passwords are AES-256-GCM encrypted in SQLite, key stored in app data dir
