import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import { useProfileStore } from "../../../shared/stores/profileStore";
import type { XtreamCategory, LiveStream } from "../../../shared/types/xtream";
import type { PaginatedResponse } from "../../../shared/types/pagination";

const PAGE_SIZE = 50;

export function useLiveCategories() {
  const profileId = useProfileStore((s) => s.activeProfile?.id);

  return useQuery({
    queryKey: ["live-categories", profileId],
    queryFn: () =>
      invoke<XtreamCategory[]>("get_live_categories", { profileId }),
    enabled: !!profileId,
  });
}

export function useLiveStreams(categoryId: string) {
  const profileId = useProfileStore((s) => s.activeProfile?.id);

  const query = useInfiniteQuery({
    queryKey: ["live-streams", categoryId],
    queryFn: ({ pageParam }) =>
      invoke<PaginatedResponse<LiveStream>>("get_live_streams", {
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

export function useSearchLiveStreams(searchQuery: string) {
  const profileId = useProfileStore((s) => s.activeProfile?.id);

  const query = useInfiniteQuery({
    queryKey: ["search-live-streams", searchQuery],
    queryFn: ({ pageParam }) =>
      invoke<PaginatedResponse<LiveStream>>("search_live_streams", {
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
