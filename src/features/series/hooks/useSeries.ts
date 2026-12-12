import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { invoke } from '@tauri-apps/api/core';
import { useTranslation } from 'react-i18next';

import { CATALOG_PAGE_SIZE, flattenPages, nextPageParam } from '@/shared/api/pagination';
import { queryKeys } from '@/shared/api/queryKeys';
import { requireProfileId, useCatalogScope } from '@/shared/hooks/useCatalogScope';
import type { PaginatedResponse } from '@/shared/types/pagination';
import type { SeriesProgress, StreamSourceInfo, TmdbTvDetail } from '@/shared/types/tmdb';
import type { XtreamCategory, Series, SeriesInfo } from '@/shared/types/xtream';
import { isValidTmdbId } from '@/shared/utils/tmdb';

export function useSeriesCategories() {
  const { scope } = useCatalogScope();

  return useQuery({
    queryKey: queryKeys.catalog.seriesCategories(scope),
    queryFn: () => invoke<XtreamCategory[]>('get_series_categories', { profileId: requireProfileId(scope) }),
    enabled: scope != null,
  });
}

export function useSeriesList(categoryId: string) {
  const { scope } = useCatalogScope();

  const query = useInfiniteQuery({
    queryKey: queryKeys.catalog.seriesList(scope, categoryId),
    queryFn: ({ pageParam }) =>
      invoke<PaginatedResponse<Series>>('get_series_list', {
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

export function useSearchSeries(searchQuery: string) {
  const { scope } = useCatalogScope();

  const query = useInfiniteQuery({
    queryKey: queryKeys.catalog.seriesSearch(scope, searchQuery),
    queryFn: ({ pageParam }) =>
      invoke<PaginatedResponse<Series>>('search_series', {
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

export function useSeriesInfo(seriesId: number | undefined) {
  const { scope } = useCatalogScope();

  return useQuery({
    queryKey: queryKeys.catalog.seriesInfo(scope, seriesId),
    queryFn: () => invoke<SeriesInfo>('get_series_info', { profileId: requireProfileId(scope), seriesId }),
    enabled: scope != null && !!seriesId,
  });
}

export function useTmdbTvDetail(tmdbId: string | undefined) {
  const { scope } = useCatalogScope();
  const { i18n } = useTranslation();

  return useQuery({
    queryKey: queryKeys.catalog.tmdbTv(scope, tmdbId, i18n.language),
    queryFn: () =>
      invoke<TmdbTvDetail>('get_tmdb_tv_detail', {
        profileId: requireProfileId(scope),
        tmdbId: Number(tmdbId),
        language: i18n.language,
      }),
    enabled: scope != null && isValidTmdbId(tmdbId),
    staleTime: 30 * 60 * 1000,
  });
}

/** Other versions of the same series (same TMDB id) in the active source. */
export function useSeriesVersions(tmdbId: string | undefined) {
  const { scope } = useCatalogScope();
  const { i18n } = useTranslation();

  return useQuery({
    queryKey: queryKeys.catalog.sourcesForTmdb(scope, tmdbId, 'tv', i18n.language),
    queryFn: () =>
      invoke<StreamSourceInfo[]>('get_sources_for_tmdb_id', {
        profileId: requireProfileId(scope),
        tmdbId: Number(tmdbId),
        mediaType: 'tv',
        language: i18n.language,
      }),
    enabled: scope != null && isValidTmdbId(tmdbId),
  });
}

/** Last watched episode of a series, to resume it. */
export function useSeriesProgress(seriesId: number) {
  const { scope } = useCatalogScope();
  return useQuery({
    queryKey: queryKeys.watch.seriesProgress(scope, seriesId),
    queryFn: () =>
      invoke<SeriesProgress | null>('get_series_progress', {
        profileId: requireProfileId(scope),
        seriesId,
      }),
    enabled: scope != null && seriesId > 0,
    staleTime: 0,
  });
}
