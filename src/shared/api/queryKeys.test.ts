import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import { invalidateCatalog, invalidateSources, invalidateWatch } from "./invalidate";

const scopeA = { profileId: 1, sourceId: 10 };
const scopeB = { profileId: 2, sourceId: 10 };

describe("queryKeys", () => {
  it("scopes catalog keys by profile and source", () => {
    expect(queryKeys.catalog.vodStreams(scopeA, "5")).not.toEqual(
      queryKeys.catalog.vodStreams(scopeB, "5"),
    );
    expect(queryKeys.catalog.vodStreams(scopeA, "5")).not.toEqual(
      queryKeys.catalog.vodStreams({ profileId: 1, sourceId: 11 }, "5"),
    );
    expect(queryKeys.catalog.liveSearch(scopeA, "tf1").slice(0, 3)).toEqual(["catalog", 1, 10]);
  });

  it("keeps every catalog key under the catalog prefix", () => {
    const keys = [
      queryKeys.catalog.liveCategories(scopeA),
      queryKeys.catalog.seriesInfo(scopeA, 3),
      queryKeys.catalog.home(scopeA, "fr"),
      queryKeys.catalog.tmdbMovie(scopeA, "42", "en"),
      queryKeys.catalog.sourcesForTmdb(scopeA, "42", "tv", "fr"),
    ];
    for (const key of keys) expect(key[0]).toBe("catalog");
  });

  it("uses null placeholders while the scope is unknown", () => {
    expect(queryKeys.catalog.vodCategories(null)).toEqual([
      "catalog",
      null,
      null,
      "vod",
      "categories",
    ]);
  });

  it("nests watch keys under the profile prefix", () => {
    const prefix = queryKeys.watch.profile(1);
    expect(queryKeys.watch.favorites(scopeA).slice(0, 2)).toEqual(prefix);
    expect(queryKeys.watch.progress({ profileId: 1, sourceId: 2 }, "vod", 7).slice(0, 2)).toEqual(
      prefix,
    );
    expect(queryKeys.watch.seriesProgress({ profileId: 1, sourceId: 2 }, 9).slice(0, 2)).toEqual(
      prefix,
    );
  });
});

describe("invalidation helpers", () => {
  function seed() {
    const client = new QueryClient();
    const keys = {
      catalog: queryKeys.catalog.vodStreams(scopeA, "1"),
      favorites: queryKeys.watch.favorites(scopeA),
      otherProfileFavorites: queryKeys.watch.favorites(scopeB),
      activeSource: queryKeys.activeSource(1),
      trailer: queryKeys.tmdb.trailer(1, "movie", "fr"),
    };
    for (const key of Object.values(keys)) client.setQueryData(key, "data");
    const invalidated = (key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated;
    return { client, keys, invalidated };
  }

  it("refreshes catalog and watch lists after a sync", async () => {
    const { client, keys, invalidated } = seed();
    await invalidateCatalog(client);
    expect(invalidated(keys.catalog)).toBe(true);
    expect(invalidated(keys.favorites)).toBe(true);
    expect(invalidated(keys.activeSource)).toBe(false);
    expect(invalidated(keys.trailer)).toBe(false);
  });

  it("refreshes the active source after source changes", async () => {
    const { client, keys, invalidated } = seed();
    await invalidateSources(client);
    expect(invalidated(keys.activeSource)).toBe(true);
    expect(invalidated(keys.catalog)).toBe(true);
  });

  it("only refreshes the watch data of one profile", async () => {
    const { client, keys, invalidated } = seed();
    await invalidateWatch(client, 1);
    expect(invalidated(keys.favorites)).toBe(true);
    expect(invalidated(keys.otherProfileFavorites)).toBe(false);
    expect(invalidated(keys.catalog)).toBe(false);
  });
});
