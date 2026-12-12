import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { invoke } from '@tauri-apps/api/core';
import { useTranslation } from 'react-i18next';

import { CATALOG_PAGE_SIZE, flattenPages, nextPageParam } from '@/shared/api/pagination';
import { queryKeys } from '@/shared/api/queryKeys';
import { requireProfileId, useCatalogScope } from '@/shared/hooks/useCatalogScope';
import type { PaginatedResponse } from '@/shared/types/pagination';
import type { StreamSourceInfo, TmdbMovieDetail, WatchProgress } from '@/shared/types/tmdb';
import type { XtreamCategory, VodStream, VodInfo } from '@/shared/types/xtream';
import { isValidTmdbId } from '@/shared/utils/tmdb';

export function useVodCategories() {
  const { scope } = useCatalogScope();

  return useQuery({
    queryKey: queryKeys.catalog.vodCategories(scope),
    queryFn: () => invoke<XtreamCategory[]>('get_vod_categories', { profileId: requireProfileId(scope) }),
    enabled: scope != null,
  });
}

export function useVodStreams(categoryId: string) {
  const { scope } = useCatalogScope();

  const query = useInfiniteQuery({
    queryKey: queryKeys.catalog.vodStreams(scope, categoryId),
    queryFn: ({ pageParam }) =>
      invoke<PaginatedResponse<VodStream>>('get_vod_streams', {
        profileId: requireProfileId(scope),
        categoryId,
        page: pageParam,
        pageSize: CATALOG_PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled: scope != null && !!categoryId,
  });

  return { ...query, ...flattenPages(query.data?.pages) };
}

export function useSearchVodStreams(searchQuery: string) {
  const { scope } = useCatalogScope();

  const query = useInfiniteQuery({
    queryKey: queryKeys.catalog.vodSearch(scope, searchQuery),
    queryFn: ({ pageParam }) =>
      invoke<PaginatedResponse<VodStream>>('search_vod_streams', {
        profileId: requireProfileId(scope),
        query: searchQuery,
        page: pageParam,
        pageSize: CATALOG_PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled: scope != null && searchQuery.length >= 2,
  });

  return { ...query, ...flattenPages(query.data?.pages) };
}

export function useVodInfo(vodId: number | undefined) {
  const { scope } = useCatalogScope();

  return useQuery({
    queryKey: queryKeys.catalog.vodInfo(scope, vodId),
    queryFn: () => invoke<VodInfo>('get_vod_info', { profileId: requireProfileId(scope), vodId }),
    enabled: scope != null && !!vodId,
  });
}

export function useTmdbMovieDetail(tmdbId: string | undefined) {
  const { scope } = useCatalogScope();
  const { i18n } = useTranslation();

  return useQuery({
    queryKey: queryKeys.catalog.tmdbMovie(scope, tmdbId, i18n.language),
    queryFn: () =>
      invoke<TmdbMovieDetail>('get_tmdb_movie_detail', {
        profileId: requireProfileId(scope),
        tmdbId: Number(tmdbId),
        language: i18n.language,
      }),
    enabled: scope != null && isValidTmdbId(tmdbId),
    staleTime: 30 * 60 * 1000,
  });
}

/** Other versions of the same movie (same TMDB id) in the active source. */
export function useMovieVersions(tmdbId: string | undefined) {
  const { scope } = useCatalogScope();
  const { i18n } = useTranslation();

  return useQuery({
    queryKey: queryKeys.catalog.sourcesForTmdb(scope, tmdbId, 'movie', i18n.language),
    queryFn: () =>
      invoke<StreamSourceInfo[]>('get_sources_for_tmdb_id', {
        profileId: requireProfileId(scope),
        tmdbId: Number(tmdbId),
        mediaType: 'movie',
        language: i18n.language,
      }),
    enabled: scope != null && isValidTmdbId(tmdbId),
  });
}

export function useMovieProgress(vodId: number) {
  const { scope } = useCatalogScope();
  return useQuery({
    queryKey: queryKeys.watch.progress(scope, 'vod', vodId),
    queryFn: () =>
      invoke<WatchProgress | null>('get_watch_progress', {
        profileId: requireProfileId(scope),
        streamId: vodId,
        streamType: 'vod',
      }),
    enabled: scope != null && vodId > 0,
    staleTime: 0,
  });
}
