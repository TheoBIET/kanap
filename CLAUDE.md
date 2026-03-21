# Xtreamed

Desktop IPTV application (Netflix-like) built with Tauri v2 + React 19.

## Architecture

- **Backend**: Rust (Tauri v2) — handles all business logic, Xtream API calls, SQLite storage, encryption
- **Frontend**: React 19 + TypeScript — pure display layer, calls Rust via Tauri commands
- **Pattern**: "Heavy backend" — credentials, API calls, caching all stay in Rust. Frontend never touches Xtream API directly.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Desktop | Tauri v2 |
| Frontend | React 19, TypeScript |
| Routing | TanStack Router |
| Server state | TanStack Query (planned) |
| UI state | Zustand (persisted localStorage) |
| Forms | React Hook Form |
| CSS | Tailwind CSS v4 |
| i18n | react-i18next (FR + EN) |
| Icons | Lucide React |
| Storage | SQLite (rusqlite) |
| HTTP client | reqwest |
| Encryption | AES-256-GCM (aes-gcm) |
| Video | HLS.js + HTML5 video |

## Project Structure

### Frontend (feature-based)

```
src/
├── shared/          # Shared across all features
│   ├── components/  # Button, Input, Modal, Avatar, Spinner, AppLayout, SyncModal
│   ├── hooks/
│   ├── types/       # profile.ts, xtream.ts
│   ├── constants/   # routes.ts
│   ├── stores/      # profileStore.ts (Zustand)
│   └── utils/       # cn.ts (tailwind-merge)
├── features/
│   ├── auth/        # Setup wizard (first launch)
│   ├── profiles/    # Profile selection, PIN
│   ├── admin/       # Source + profile management
│   ├── home/        # Home page
│   ├── live/        # Live TV channels + player
│   ├── movies/      # VOD catalog + detail + player
│   ├── series/      # Series catalog + detail + episode player
│   └── player/      # VideoPlayer, PlayerControls
├── i18n/            # fr.json, en.json
└── router.tsx       # TanStack Router config
```

### Backend (Rust)

```
src-tauri/src/
├── lib.rs           # AppState, command registration, setup
├── errors.rs        # AppError enum
├── commands/        # Tauri commands (auth, profiles, sources, live, vod, series)
├── services/        # database, crypto, xtream_client
└── models/          # profile, source, profile_source, xtream
```

## Key Concepts

### Multi-profile system
Netflix-like profiles. Admin profile manages Xtream sources and assigns them to profiles. Each profile has one active source.

### Source sync
Sources are synced once (first use) then cached in SQLite. Manual refresh available in admin. Sync uses Tauri events for real-time progress feedback.

### Xtream API
All API interactions go through `XtreamClient` in Rust. Stream URLs follow patterns:
- Live: `{url}/{username}/{password}/{stream_id}`
- VOD: `{url}/movie/{username}/{password}/{stream_id}.{ext}`
- Series: `{url}/series/{username}/{password}/{episode_id}.{ext}`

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

- Dark theme (Netflix-like): `#141414` bg, `#e50914` accent
- Tailwind v4 custom theme via CSS variables (bg-bg-primary, text-text-primary, etc.)
- All text in French by default, English available via i18n toggle

## Conventions

- Feature code goes in `src/features/{feature}/` with `pages/`, `hooks/`, `components/` subdirs
- Shared code only in `src/shared/` — never import from one feature into another
- Tauri commands return `Result<T, String>` — use `.map_err(|e| e.to_string())`
- All Xtream model fields use `#[serde(default)]` for API inconsistency resilience
- Passwords are AES-256-GCM encrypted in SQLite, key stored in app data dir
