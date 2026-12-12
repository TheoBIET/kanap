# Changelog

Kanap follows [semantic versioning](https://semver.org). Each release has an entry here, newest first; the release
workflow copies it into the GitHub release.

To release: `pnpm bump x.y.z`, add the entry here, commit `🔖 release x.y.z`, tag `vx.y.z`, push the tag.

## 0.2.0 (2026-12-12)

### New

- **Kanap.** Xtreamify is now Kanap, with a new logo. Your profiles, sources and history come with you.
- **Android TV.** Kanap installs on Android TV and is driven entirely with the remote.
- **Remote and keyboard everywhere.** Arrows, OK and Back move through every screen; the focused item is obvious from
  the couch.
- **Next episode.** A card counts down during the credits and the next episode starts on its own.
- **Audio tracks** of MKV files can be switched, and seeking far ahead in them works.
- **Automatic updates.** On a computer, Kanap installs new versions at launch, or from the Update button when one
  comes out while it is open. Settings, Updates turns the check at launch off.

### Improved

- History and favourites are kept per source, and "continue watching" shows the latest episode of each series.
- Search ignores accents and puts titles that start with your words first.
- Adult categories stay hidden everywhere on profiles that hide them, search included.
- Syncing a source keeps going when a few categories fail, and never runs twice at once.
- Player errors say what happened (provider offline, too many connections, unsupported format) with a retry button.
- Metadata from TMDB follows the app's language.

### Fixed

- Movies and episodes resume where you stopped, including after changing the audio track.
- Series resume opens the right episode.
- Playback of MKV files works again.
- Settings, sources and profiles refresh everywhere after a change.
- PINs are stored hashed; provider passwords are never re-sent when editing a source.
