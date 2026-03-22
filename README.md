# Xtreamify

Application desktop IPTV construite avec Tauri v2 et React 19.

![Tauri](https://img.shields.io/badge/Tauri-v2-blue)
![React](https://img.shields.io/badge/React-19-blue)
![Rust](https://img.shields.io/badge/Rust-2021-orange)
![License](https://img.shields.io/badge/License-Private-red)

## Fonctionnalites

- **Multi-profils** — Systeme de profils avec protection par PIN
- **Live TV** — Visionnage de chaines en direct avec guide EPG
- **Films (VOD)** — Catalogue de films avec detail et lecture
- **Series** — Catalogue de series avec navigation par saisons/episodes
- **Sources Xtream** — Support du protocole Xtream Codes avec gestion multi-sources
- **Metadonnees TMDB** — Enrichissement automatique avec posters, descriptions, bandes-annonces
- **Watchlist** — Reprise de lecture, favoris, historique
- **Synchronisation** — Cache local SQLite avec sync incrementale
- **Chiffrement** — Identifiants chiffres AES-256-GCM
- **i18n** — Interface en francais et anglais

## Stack technique

| Couche | Technologie |
|--------|-------------|
| Desktop | Tauri v2 |
| Frontend | React 19, TypeScript, Tailwind CSS v4 |
| Routing | TanStack Router |
| State serveur | TanStack Query |
| State client | Zustand |
| Formulaires | React Hook Form |
| Video | HLS.js + proxy HLS local (warp) |
| Base de donnees | SQLite (rusqlite) |
| Chiffrement | AES-256-GCM (aes-gcm) |
| HTTP | reqwest |

## Prerequis

- [Node.js](https://nodejs.org/) >= 18
- [pnpm](https://pnpm.io/)
- [Rust](https://rustup.rs/) (edition 2021)
- Dependances systeme Tauri v2 ([voir la doc](https://v2.tauri.app/start/prerequisites/))

## Installation

```bash
# Cloner le repo
git clone https://github.com/thbiet/xtreamify.git
cd xtreamify

# Installer les dependances frontend
pnpm install
```

## Developpement

```bash
# Lancer l'app en mode dev (frontend + backend)
pnpm tauri dev
```

## Build

```bash
# Compiler l'application desktop
pnpm tauri build
```

## Verifications

```bash
# Type check frontend
npx tsc --noEmit

# Check Rust
cd src-tauri && cargo check
```

## Architecture

```
xtreamify/
├── src/                  # Frontend React
│   ├── shared/           # Composants, hooks, stores, types partages
│   ├── features/         # Modules par fonctionnalite
│   │   ├── auth/         # Assistant de configuration (premier lancement)
│   │   ├── profiles/     # Selection de profil, PIN
│   │   ├── admin/        # Gestion sources + profils + parametres
│   │   ├── home/         # Page d'accueil avec billboard et carousels
│   │   ├── live/         # Chaines TV en direct
│   │   ├── movies/       # Catalogue VOD
│   │   ├── series/       # Catalogue series
│   │   └── player/       # Lecteur video HLS
│   └── i18n/             # Traductions (FR, EN)
├── src-tauri/            # Backend Rust
│   └── src/
│       ├── commands/     # Commandes Tauri (API frontend)
│       ├── services/     # Logique metier (DB, crypto, API, proxy)
│       └── models/       # Modeles de donnees
└── public/               # Assets statiques
```

**Pattern "Heavy Backend"** : toute la logique metier, les appels API, le cache et le chiffrement restent cote Rust. Le frontend React est une couche d'affichage pure qui communique via les commandes Tauri.
