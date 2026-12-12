# Design

**North star: a cinema at home.** Dark room, the picture is the light source, the interface steps aside.

## Brand

- **Name**: Kanap, from the French _canapé_: the couch where the evening happens.
- **Logo**: `brand/logo.svg`, a red velvet couch whose backrest carries a play mark, on a near-black rounded square.
  Every app icon is generated from it (`pnpm tauri icon brand/logo-1024.png`). The Android TV banner is
  `brand/banner.svg` (320×180).
- **Brand red** (logo, website): gradient `#FF5A4E` → `#D70F2A`.

## Colours

Tokens live in `src/index.css` (`@theme`). Use them, never raw hex in components.

| Token                                  | Value                             | Use                                   |
| -------------------------------------- | --------------------------------- | ------------------------------------- |
| `bg-primary`                           | `#0D0D0D`                         | Page ground                           |
| `bg-secondary` / `bg-tertiary`         | `#161616` / `#1E1E1E`             | Cards, panels, inputs                 |
| `accent`                               | `#E50914` by default, per-profile | Primary actions, progress, live badge |
| `text-primary` / `secondary` / `muted` | white at 100 / 70 / 50 %          | Titles, body, metadata                |
| `success` / `warning` / `error`        | `#46D369` / `#E5A00D` / `#DC2626` | States only                           |

The accent is the only saturated colour on screen. Artwork supplies the rest.

## Type

Inter (self-hosted, variable). The root size scales with the screen (16 px up to 1920 px wide, 32 px on 4K), so every
`rem` holds from 720p to 2160p. Titles bold and tight (`-0.02em`); metadata small, uppercase tracking for labels.

## Layout

- Horizontal padding is `--page-gutter` everywhere.
- Home: a full-bleed hero, then horizontal rows. Detail pages: backdrop, title, one primary action ("Play" or
  "Resume"), then episodes or similar titles.
- The player is full-bleed; controls fade after 3.5 s of playback and return on any input.

## Focus

Focus is the selection on a TV: it must be obvious from the couch. Focused cards scale (`--focus-scale`, 1.05) and get
`--focus-ring` (white ring, deep shadow). Buttons invert (white background, black text). Never remove an outline
without replacing it.

## Motion

Short and soft: 200–300 ms, ease-out. Rows scroll smoothly to keep the focused card in view. No motion that carries
meaning on its own; respect `prefers-reduced-motion`.

## Do and don't

- Do give every icon button an `aria-label`.
- Do show a skeleton while loading, an explanation and a way out on errors.
- Don't put text over artwork without a gradient.
- Don't add a second accent colour.
