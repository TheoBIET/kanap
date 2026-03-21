import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import { useProfileStore } from "../../../shared/stores/profileStore";
import { useTranslation } from "react-i18next";
import type {
  XtreamCategory,
  VodStream,
  VodInfo,
} from "../../../shared/types/xtream";
import type { PaginatedResponse } from "../../../shared/types/pagination";
import type { TmdbMovieDetail } from "../../../shared/types/tmdb";

const PAGE_SIZE = 50;

export function useVodCategories() {
  const profileId = useProfileStore((s) => s.activeProfile?.id);

  return useQuery({
    queryKey: ["vod-categories", profileId],
    queryFn: () =>
      invoke<XtreamCategory[]>("get_vod_categories", { profileId }),
    enabled: !!profileId,
  });
}

export function useVodStreams(categoryId: string) {
  const profileId = useProfileStore((s) => s.activeProfile?.id);

  const query = useInfiniteQuery({
    queryKey: ["vod-streams", categoryId],
    queryFn: ({ pageParam }) =>
      invoke<PaginatedResponse<VodStream>>("get_vod_streams", {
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

export function useSearchVodStreams(searchQuery: string) {
  const profileId = useProfileStore((s) => s.activeProfile?.id);

  const query = useInfiniteQuery({
    queryKey: ["search-vod-streams", searchQuery],
    queryFn: ({ pageParam }) =>
      invoke<PaginatedResponse<VodStream>>("search_vod_streams", {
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

export function useVodInfo(vodId: number | undefined) {
  const profileId = useProfileStore((s) => s.activeProfile?.id);

  return useQuery({
    queryKey: ["vod-info", profileId, vodId],
    queryFn: () => invoke<VodInfo>("get_vod_info", { profileId, vodId }),
    enabled: !!profileId && !!vodId,
  });
}

export function useTmdbMovieDetail(tmdbId: string | undefined) {
  const profileId = useProfileStore((s) => s.activeProfile?.id);
  const { i18n } = useTranslation();

  return useQuery({
    queryKey: ["tmdb-movie-detail", tmdbId, i18n.language],
    queryFn: () =>
      invoke<TmdbMovieDetail>("get_tmdb_movie_detail", {
        profileId,
        tmdbId: Number(tmdbId),
        language: i18n.language,
      }),
    enabled: !!profileId && !!tmdbId && tmdbId !== "0" && tmdbId !== "",
    staleTime: 30 * 60 * 1000,
  });
}
