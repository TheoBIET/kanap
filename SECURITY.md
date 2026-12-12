# Security policy

## Supported versions

Only the latest release receives fixes.

## Reporting a vulnerability

Please report privately through the repository's **Security → Report a vulnerability** form, not in a public issue.
Include what you found, how to reproduce it, and its impact. You will get an answer within a week.

## Scope

Kanap stores IPTV provider credentials and runs a local HTTP server for playback, so these are in scope:

- any way to read a stored provider password or the encryption key from outside the app;
- any way for another program or a web page to use the local stream server to reach something other than the stream
  the app prepared, or to learn a provider URL;
- a crafted provider response (catalogue, playlist, EPG) that crashes the app, runs code, or escapes the cache folder;
- bypassing a profile PIN or the adult-content filter.
