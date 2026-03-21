const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

export function tmdbPoster(
  path: string | null | undefined,
  size = "w342",
): string | undefined {
  return path ? `${TMDB_IMAGE_BASE}/${size}${path}` : undefined;
}

export function tmdbBackdrop(
  path: string | null | undefined,
  size = "w1280",
): string | undefined {
  return path ? `${TMDB_IMAGE_BASE}/${size}${path}` : undefined;
}

export function tmdbProfile(
  path: string | null | undefined,
  size = "w185",
): string | undefined {
  return path ? `${TMDB_IMAGE_BASE}/${size}${path}` : undefined;
}
