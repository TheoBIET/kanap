import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import { queryKeys } from "@/shared/api/queryKeys";
import { CATALOG_PAGE_SIZE, flattenPages, nextPageParam } from "@/shared/api/pagination";
import { useCatalogScope } from "@/shared/hooks/useCatalogScope";
import type { XtreamCategory, LiveStream } from "@/shared/types/xtream";
import type { PaginatedResponse } from "@/shared/types/pagination";

export function useLiveCategories() {
  const { scope } = useCatalogScope();

  return useQuery({
    queryKey: queryKeys.catalog.liveCategories(scope),
    queryFn: () =>
      invoke<XtreamCategory[]>("get_live_categories", { profileId: scope!.profileId }),
    enabled: scope != null,
  });
}

export function useLiveStreams(categoryId: string) {
  const { scope } = useCatalogScope();

  const query = useInfiniteQuery({
    queryKey: queryKeys.catalog.liveStreams(scope, categoryId),
    queryFn: ({ pageParam }) =>
      invoke<PaginatedResponse<LiveStream>>("get_live_streams", {
        profileId: scope!.profileId,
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

export function useSearchLiveStreams(searchQuery: string) {
  const { scope } = useCatalogScope();

  const query = useInfiniteQuery({
    queryKey: queryKeys.catalog.liveSearch(scope, searchQuery),
    queryFn: ({ pageParam }) =>
      invoke<PaginatedResponse<LiveStream>>("search_live_streams", {
        profileId: scope!.profileId,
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
