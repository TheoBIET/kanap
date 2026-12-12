# Kanap

IPTV client in the spirit of Netflix: Tauri 2 app, Rust backend, React 19 + Tailwind 4 UI, pnpm. Runs on macOS,
Windows, Linux and Android TV.

## Where things are

- `src/`: the UI, a pure display layer that calls the backend through Tauri commands.
  - `src/features/<feature>/`: `pages/`, `components/`, `hooks/`. A feature never imports another one (oxlint enforces
    it); shared code goes in `src/shared/`.
  - `src/shared/api/queryKeys.ts`: every TanStack Query key; `invalidate.ts`: what each mutation refreshes.
  - `src/shared/tv/`: spatial navigation for TV remotes (see "Remote navigation" below).
- `src-tauri/src/`: the backend. `commands/` are thin Tauri commands; the work lives in `services/` (catalogue, sync,
  stream server, Xtream and TMDB clients, crypto, database) and `models/`.
- `brand/`: the logo (`logo.svg`, source of every icon) and the Android TV banner.
- `site/`: the GitHub Pages website, plain HTML.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how data and playback flow. Read it before touching the backend.
- [PRODUCT.md](PRODUCT.md): who it is for and what it must never do. [DESIGN.md](DESIGN.md): the visual rules.

## Rules

- Credentials, provider calls and stream URLs stay in Rust. The UI never sees a provider URL: it gets a local proxy
  URL from `prepare_playback`.
- Commands return `Result<T, String>`; Xtream model fields are `#[serde(default)]` (providers send anything).
- Provider passwords are AES-256-GCM encrypted in SQLite; PINs are salted SHA-256.
- Schema changes are a new entry in `MIGRATIONS` (`services/database.rs`); never edit a released migration.
- Every catalogue and watch-list query key carries the profile id and the active source id.
- Remote navigation: anything focusable is reachable with arrows. Dialogs mark themselves `data-nav-scope`, the first
  control of a screen `data-autofocus`, a component that handles arrows itself `data-nav-capture`.
- UI strings go through i18n (French and English).
- English for code, comments, docs and commits. Commits are gitmoji with the unicode emoji: `🐛 fix series resume`.
- Done means `pnpm check` (types, lint, format, tests), `cargo clippy --all-targets -- -D warnings` and `cargo test`
  (in `src-tauri/`) all pass.
