<div align="center">
  <img src="brand/logo.svg" width="104" alt="Kanap" />
  <h1>Kanap</h1>
  <p><strong>Your IPTV, on the couch.</strong></p>
  <p>Kanap turns an Xtream Codes subscription into a streaming app: profiles for the whole household, a catalogue<br />enriched with posters and trailers, and a player that resumes where you stopped. On your computer and on Android TV.</p>
  <p><a href="https://theobiet.github.io/kanap/">Website</a> · <a href="https://github.com/TheoBIET/kanap/releases/latest">Download</a> · <a href="CHANGELOG.md">Changelog</a></p>

[![Latest release](https://img.shields.io/github/v/release/TheoBIET/kanap?label=release&color=e5122b)](https://github.com/TheoBIET/kanap/releases/latest)
[![CI](https://github.com/TheoBIET/kanap/actions/workflows/ci.yml/badge.svg)](https://github.com/TheoBIET/kanap/actions/workflows/ci.yml)
[![Built with Tauri 2](https://img.shields.io/badge/Tauri-2-24c8db)](https://v2.tauri.app)
[![Platforms](https://img.shields.io/badge/macOS%20·%20Windows%20·%20Linux%20·%20Android%20TV-1e1e1e)](#install)

</div>

<p align="center"><img src="docs/media/card.png" width="860" alt="Kanap" /></p>

> [!NOTE]
> Kanap is a player. It ships no channels, films or series and recommends no provider: bring your own Xtream Codes
> subscription.

## What it does

- **Profiles for everyone.** Avatar, colour, optional PIN, and their own history, favourites and subtitles. Adult
  categories stay hidden on the profiles that hide them, search included.
- **A home page worth opening.** Continue watching, what is trending, by genre, with posters, synopses, cast and
  trailers from TMDB, in French or English.
- **Live TV, films and series.** Fast search that ignores accents, the TV guide of each channel, zapping with the
  remote.
- **A player that remembers.** Resume to the second, next episode during the credits, audio tracks and styled
  subtitles, MKV and HEVC files played through a local remux.
- **Made for the remote.** Every screen works with arrows, OK and Back, and text is readable from the couch.
- **Your credentials stay yours.** Passwords are encrypted on your machine; the interface never sees a provider URL.

## Install

Download the latest version from the [releases](https://github.com/TheoBIET/kanap/releases/latest):

| Platform                        | File                                                              |
| ------------------------------- | ----------------------------------------------------------------- |
| macOS (Apple silicon and Intel) | `Kanap_x.y.z_universal.dmg`                                       |
| Windows                         | `Kanap_x.y.z_x64-setup.exe`                                       |
| Linux                           | `.AppImage` or `.deb`                                             |
| Android TV                      | `Kanap_x.y.z.apk`, installed with a file manager or `adb install` |

Builds are not signed by Apple or Microsoft yet: on macOS, right-click the app and choose **Open** the first time.

To play MKV, AVI and other files that browsers can't read, the desktop app uses
[ffmpeg](https://ffmpeg.org/download.html) when it is installed (`brew install ffmpeg` on macOS).

## How it works

```mermaid
flowchart LR
  UI["React UI"] -- "Tauri commands" --> RS["Rust backend"]
  RS --> DB[("SQLite cache")]
  RS --> XT["Your Xtream provider"]
  RS --> TMDB["TMDB metadata"]
  UI -- "video" --> PX["Local stream server"] --> XT
```

The Rust backend syncs your provider's catalogue into SQLite, talks to TMDB, and serves video through a local proxy
that hides credentials and remuxes files the WebView can't play. The React interface only displays what the backend
returns. Details in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Build from source

Prerequisites: [Node.js](https://nodejs.org) 26 (see `.nvmrc`), [pnpm](https://pnpm.io) 10,
[Rust](https://rustup.rs) stable, and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) of your
system. For Android TV, also the Android SDK and NDK ([Tauri Android setup](https://v2.tauri.app/start/prerequisites/#android)).

```sh
git clone https://github.com/TheoBIET/kanap.git
cd kanap
pnpm install
pnpm tauri dev
```

| Command                                  | What it does                                      |
| ---------------------------------------- | ------------------------------------------------- |
| `pnpm tauri dev`                         | Runs the desktop app with hot reload              |
| `pnpm tauri build`                       | Builds the installers of your system              |
| `pnpm tauri android dev` / `build --apk` | Runs or builds the Android TV app                 |
| `pnpm check`                             | Type check, lint, format check and frontend tests |
| `cd src-tauri && cargo test`             | Backend tests                                     |

## Project layout

```text
brand/            logo, icons source, Android TV banner
docs/             architecture, media for the README and the site
site/             the website (GitHub Pages, plain HTML)
src/              React UI
  features/       one folder per area: home, live, movies, series, player, profiles, admin, auth
  shared/         components, hooks, API keys, TV remote navigation
src-tauri/        Rust backend
  src/commands/   Tauri commands, thin
  src/services/   catalogue, sync, stream server, Xtream and TMDB clients, crypto, database
```

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). Agents and humans alike start with [AGENTS.md](AGENTS.md).

## Built with AI

Kanap is built with AI coding agents (Claude Code) working under review: every change is read, tested and committed in
small steps. Say which tool you used when you contribute.
