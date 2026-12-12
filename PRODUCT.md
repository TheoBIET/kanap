# Product

## Platform

A desktop app (macOS, Windows, Linux) and an Android TV app, built from the same code with Tauri 2. It plays content
from an Xtream Codes IPTV subscription the user already has; it ships no content and no provider.

## Users

- **The household**: several people on one couch, one screen. Each has a profile (avatar, colour, optional PIN), their
  own history and favourites. Children's profiles hide adult categories.
- **The admin**: the person who pays for the subscription. They add the provider account once, choose which
  categories show, and assign sources to profiles.

Most sessions start with a remote in hand and end with "continue watching".

## Purpose

Turn a raw IPTV account (thousands of channels and titles with inconsistent names) into something that feels like a
streaming service: a home page with what to watch, rich detail pages, and a player that resumes where you stopped.

## Principles

1. **The couch first.** Everything works with a remote: arrows, OK, Back. Text is readable at three metres.
2. **Never lose your place.** Progress is saved continuously; episodes chain; resume is one press.
3. **Credentials never leave the backend.** The UI never sees a provider URL or password.
4. **Calm over clever.** One clear action per screen; errors say what happened and what to do.
5. **Offline-friendly.** The catalogue is cached; only playback and metadata need the network.

## Never

- Bundle, suggest or link to an IPTV provider or any content source.
- Send provider credentials or viewing history anywhere but the user's own provider and, for metadata only, TMDB.
- Show adult categories on a profile that hides them, including in search and recommendations.

## Accessibility

Visible focus on every control, all actions reachable by keyboard and remote, labels on icon buttons, captions with
adjustable size and colours, French and English.
