import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invoke } from '@tauri-apps/api/core';
import { useCallback, useMemo } from 'react';

import { invalidateWatch } from '../api/invalidate';
import { queryKeys } from '../api/queryKeys';
import type { FavoriteItem } from '../types/tmdb';
import { requireProfileId, useCatalogScope } from './useCatalogScope';

export type FavoriteType = 'vod' | 'series';

export function favoriteId(streamType: FavoriteType, streamId: number) {
  return `${streamType}:${streamId}`;
}

/** Ids of the favorites, for O(1) "is this a favorite?" lookups. */
export function favoriteIds(items: FavoriteItem[] | undefined): Set<string> {
  return new Set((items ?? []).map((item) => favoriteId(item.stream_type, item.stream_id)));
}

/**
 * The favorites of the active profile, fetched once and shared by every card,
 * row and detail page (instead of one IPC call per card).
 */
export function useFavorites() {
  const { scope } = useCatalogScope();
  const queryClient = useQueryClient();
  const key = queryKeys.watch.favorites(scope);

  const query = useQuery({
    queryKey: key,
    queryFn: () => invoke<FavoriteItem[]>('get_favorites', { profileId: requireProfileId(scope) }),
    enabled: scope != null,
    staleTime: 30 * 1000,
  });

  const ids = useMemo(() => favoriteIds(query.data), [query.data]);

  const mutation = useMutation({
    mutationFn: ({ streamType, streamId }: { streamType: FavoriteType; streamId: number }) =>
      invoke<boolean>('toggle_favorite', { profileId: requireProfileId(scope), streamId, streamType }),
    // Awaited: the toggle stays "pending" (and optimistic) until the list is fresh.
    onSettled: () => invalidateWatch(queryClient, scope?.profileId),
  });

  const pendingId =
    mutation.isPending && mutation.variables
      ? favoriteId(mutation.variables.streamType, mutation.variables.streamId)
      : null;

  const isFavorite = useCallback(
    (streamType: FavoriteType, streamId: number) => {
      const id = favoriteId(streamType, streamId);
      // Optimistic: flip the state of the item being toggled.
      return pendingId === id ? !ids.has(id) : ids.has(id);
    },
    [ids, pendingId],
  );

  const toggleFavorite = (streamType: FavoriteType, streamId: number) => {
    if (!scope || mutation.isPending) return;
    mutation.mutate({ streamType, streamId });
  };

  return { items: query.data, query, isFavorite, toggleFavorite };
}
