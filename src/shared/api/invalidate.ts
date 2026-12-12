import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";

/**
 * What to refresh after each kind of mutation. Keeping the rules here means
 * a page never has to know which other screens cache the data it changes.
 */

/** Catalog content changed: sync finished, cache cleared, categories edited. */
export function invalidateCatalog(client: QueryClient) {
  return Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.catalog.all }),
    // Watch lists are joined with the catalog in the backend.
    client.invalidateQueries({ queryKey: queryKeys.watch.all }),
  ]);
}

/** A source was deleted, (un)assigned, or a profile's active source changed. */
export function invalidateSources(client: QueryClient) {
  return Promise.all([
    client.invalidateQueries({ queryKey: ["profile"] }),
    invalidateCatalog(client),
  ]);
}

/** A profile was created, edited or deleted (name, PIN, adult filter…). */
export function invalidateProfiles(client: QueryClient) {
  return Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.profiles() }),
    // The adult filter of a profile changes what its catalog contains.
    client.invalidateQueries({ queryKey: queryKeys.catalog.all }),
  ]);
}

/** The TMDB key was saved: home rows and detail pages gain metadata. */
export function invalidateTmdb(client: QueryClient) {
  return Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.settings.hasTmdbKey() }),
    client.invalidateQueries({ queryKey: queryKeys.tmdb.all }),
    client.invalidateQueries({ queryKey: queryKeys.catalog.all }),
  ]);
}

/** Favorites or watch progress of a profile changed. */
export function invalidateWatch(client: QueryClient, profileId: number | null | undefined) {
  return client.invalidateQueries({ queryKey: queryKeys.watch.profile(profileId) });
}
