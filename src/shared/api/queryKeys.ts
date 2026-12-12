/**
 * Every query key of the app, grouped by what invalidates them:
 * - `catalog`: content of the active source as seen by a profile (adult
 *   filtering, active categories). Changes with the profile, the source,
 *   a sync, the TMDB key.
 * - `watch`: watch history and favorites of a profile.
 * - `profile`: per-profile state stored in the backend (active source).
 * - `profiles`, `settings`, `tmdb`: global data.
 *
 * Catalog and watch keys always carry the profile id AND the active source
 * id, so switching either never shows another profile's cached data.
 */

export interface CatalogScope {
  profileId: number;
  sourceId: number;
}

type Scope = CatalogScope | null | undefined;

export type StreamType = "vod" | "series" | "series_episode";

function scopeKey(scope: Scope) {
  return ["catalog", scope?.profileId ?? null, scope?.sourceId ?? null] as const;
}

function watchKey(scope: Scope) {
  return ["watch", scope?.profileId ?? null, scope?.sourceId ?? null] as const;
}

export const queryKeys = {
  profiles: () => ["profiles"] as const,
  activeSource: (profileId: number | null | undefined) =>
    ["profile", profileId ?? null, "active-source"] as const,

  settings: {
    all: ["settings"] as const,
    app: () => ["settings", "app"] as const,
    hasTmdbKey: () => ["settings", "tmdb-key"] as const,
  },

  catalog: {
    all: ["catalog"] as const,
    scope: scopeKey,
    liveCategories: (scope: Scope) => [...scopeKey(scope), "live", "categories"] as const,
    liveStreams: (scope: Scope, categoryId: string) =>
      [...scopeKey(scope), "live", "streams", categoryId] as const,
    liveSearch: (scope: Scope, query: string) =>
      [...scopeKey(scope), "live", "search", query] as const,
    vodCategories: (scope: Scope) => [...scopeKey(scope), "vod", "categories"] as const,
    vodStreams: (scope: Scope, categoryId: string) =>
      [...scopeKey(scope), "vod", "streams", categoryId] as const,
    vodSearch: (scope: Scope, query: string) =>
      [...scopeKey(scope), "vod", "search", query] as const,
    vodInfo: (scope: Scope, vodId: number | undefined) =>
      [...scopeKey(scope), "vod", "info", vodId ?? null] as const,
    seriesCategories: (scope: Scope) => [...scopeKey(scope), "series", "categories"] as const,
    seriesList: (scope: Scope, categoryId: string) =>
      [...scopeKey(scope), "series", "list", categoryId] as const,
    seriesSearch: (scope: Scope, query: string) =>
      [...scopeKey(scope), "series", "search", query] as const,
    seriesInfo: (scope: Scope, seriesId: number | undefined) =>
      [...scopeKey(scope), "series", "info", seriesId ?? null] as const,
    home: (scope: Scope, language: string) => [...scopeKey(scope), "home", language] as const,
    tmdbMovie: (scope: Scope, tmdbId: string | undefined, language: string) =>
      [...scopeKey(scope), "tmdb-movie", tmdbId ?? null, language] as const,
    tmdbTv: (scope: Scope, tmdbId: string | undefined, language: string) =>
      [...scopeKey(scope), "tmdb-tv", tmdbId ?? null, language] as const,
    sourcesForTmdb: (
      scope: Scope,
      tmdbId: string | undefined,
      mediaType: "movie" | "tv",
      language: string,
    ) => [...scopeKey(scope), "sources-for-tmdb", mediaType, tmdbId ?? null, language] as const,
  },

  watch: {
    all: ["watch"] as const,
    profile: (profileId: number | null | undefined) => ["watch", profileId ?? null] as const,
    continueWatching: (scope: Scope) => [...watchKey(scope), "continue"] as const,
    watchAgain: (scope: Scope) => [...watchKey(scope), "again"] as const,
    favorites: (scope: Scope) => [...watchKey(scope), "favorites"] as const,
    // History is per active source: stream ids of two sources may collide.
    progress: (scope: Scope, streamType: StreamType, streamId: number) =>
      [...watchKey(scope), "progress", streamType, streamId] as const,
    seriesProgress: (scope: Scope, seriesId: number) =>
      [...watchKey(scope), "series-progress", seriesId] as const,
  },

  tmdb: {
    all: ["tmdb"] as const,
    trailer: (tmdbId: number, mediaType: string, language: string) =>
      ["tmdb", "trailer", mediaType, tmdbId, language] as const,
  },
};
