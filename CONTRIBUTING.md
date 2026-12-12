# Contributing to Kanap

Thanks for helping. This page covers setup, the rules every change follows, and how to send it.

## Ground rules

1. **No content, no providers.** Never commit, link to or suggest an IPTV provider, playlist or credentials, in code,
   tests, issues or screenshots. Use the fake data of the tests.
2. **Search first.** Look at open issues and pull requests before starting; for anything bigger than a small fix, open
   an issue with a short plan.
3. **One change per pull request**, small enough to review.

## Setup

See [Build from source](README.md#build-from-source). Read [AGENTS.md](AGENTS.md) for where things are and the rules of
the code, and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before touching the backend.

## Code style

- TypeScript and React: oxfmt (`pnpm format`) and oxlint (`pnpm lint`, with the React Compiler rules). Features
  never import each other.
- Rust: `cargo fmt` and `cargo clippy --all-targets -- -D warnings`.
- Every screen works with the keyboard and a TV remote, and every string goes through i18n (French and English).
- Code, comments, docs and commit messages are in English.

## Tests

- `pnpm check` runs the type check, lint, format check and Vitest; `cargo test` in `src-tauri/` runs the backend tests.
- A bug fix comes with a test that fails before the fix.

## Commits

[gitmoji](https://gitmoji.dev) with the unicode emoji: `<emoji> <message>`, lowercase, imperative, one idea per commit.

```text
✨ add a next-episode countdown
🐛 keep the audio track after a seek
📝 document the playback flow
```

## Pull requests

Describe what changes and why, how you tested it (OS or TV, commands and results), and what you could not test.
AI-assisted contributions are welcome when you have read and understood every line you submit; say which tool you used.
