import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import { useTranslation } from "react-i18next";
import { useProfileStore } from "../../../shared/stores/profileStore";
import type {
  XtreamCategory,
  Series,
  SeriesInfo,
} from "../../../shared/types/xtream";
import type { PaginatedResponse } from "../../../shared/types/pagination";
import type { TmdbTvDetail } from "../../../shared/types/tmdb";

const PAGE_SIZE = 50;

export function useSeriesCategories() {
  const profileId = useProfileStore((s) => s.activeProfile?.id);

  return useQuery({
    queryKey: ["series-categories", profileId],
    queryFn: () =>
      invoke<XtreamCategory[]>("get_series_categories", { profileId }),
    enabled: !!profileId,
  });
}

export function useSeriesList(categoryId: string) {
  const profileId = useProfileStore((s) => s.activeProfile?.id);

  const query = useInfiniteQuery({
    queryKey: ["series-list", categoryId],
    queryFn: ({ pageParam }) =>
      invoke<PaginatedResponse<Series>>("get_series_list", {
        profileId,
        categoryId,
        page: pageParam,
        pageSize: PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const totalPages = Math.ceil(lastPage.total / lastPage.page_size);
      return lastPage.page < totalPages ? lastPage.page + 1 : undefined;
    },
    enabled: !!profileId && !!categoryId,
  });

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;

  return { ...query, items, total };
}

export function useSearchSeries(searchQuery: string) {
  const profileId = useProfileStore((s) => s.activeProfile?.id);

  const query = useInfiniteQuery({
    queryKey: ["search-series", searchQuery],
    queryFn: ({ pageParam }) =>
      invoke<PaginatedResponse<Series>>("search_series", {
        profileId,
        query: searchQuery,
        page: pageParam,
        pageSize: PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const totalPages = Math.ceil(lastPage.total / lastPage.page_size);
      return lastPage.page < totalPages ? lastPage.page + 1 : undefined;
    },
    enabled: !!profileId && searchQuery.length >= 2,
  });

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;

  return { ...query, items, total };
}

export function useSeriesInfo(seriesId: number | undefined) {
  const profileId = useProfileStore((s) => s.activeProfile?.id);

  return useQuery({
    queryKey: ["series-info", profileId, seriesId],
    queryFn: () =>
      invoke<SeriesInfo>("get_series_info", { profileId, seriesId }),
    enabled: !!profileId && !!seriesId,
  });
}

export function useTmdbTvDetail(tmdbId: string | undefined) {
  const profileId = useProfileStore((s) => s.activeProfile?.id);
  const { i18n } = useTranslation();

  return useQuery({
    queryKey: ["tmdb-tv-detail", tmdbId, i18n.language],
    queryFn: () =>
      invoke<TmdbTvDetail>("get_tmdb_tv_detail", {
        profileId,
        tmdbId: Number(tmdbId),
        language: i18n.language,
      }),
    enabled: !!profileId && !!tmdbId && tmdbId !== "0" && tmdbId !== "",
    staleTime: 30 * 60 * 1000,
  });
}
