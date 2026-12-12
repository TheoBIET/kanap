import { useQuery } from '@tanstack/react-query';
import { invoke } from '@tauri-apps/api/core';
import { useTranslation } from 'react-i18next';

import { queryKeys } from '@/shared/api/queryKeys';
import { requireProfileId, useCatalogScope } from '@/shared/hooks/useCatalogScope';
import type { HomeData, ContinueWatchingItem, WatchAgainItem } from '@/shared/types/tmdb';

export function useHomeData() {
  const { scope } = useCatalogScope();
  const { i18n } = useTranslation();

  return useQuery({
    queryKey: queryKeys.catalog.home(scope, i18n.language),
    queryFn: () =>
      invoke<HomeData>('get_home_rows', {
        profileId: requireProfileId(scope),
        language: i18n.language,
      }),
    enabled: scope != null,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}

export function useContinueWatching() {
  const { scope } = useCatalogScope();

  return useQuery({
    queryKey: queryKeys.watch.continueWatching(scope),
    queryFn: () => invoke<ContinueWatchingItem[]>('get_continue_watching', { profileId: requireProfileId(scope) }),
    enabled: scope != null,
    staleTime: 30 * 1000,
  });
}

export function useWatchAgain() {
  const { scope } = useCatalogScope();

  return useQuery({
    queryKey: queryKeys.watch.watchAgain(scope),
    queryFn: () => invoke<WatchAgainItem[]>('get_watch_again', { profileId: requireProfileId(scope) }),
    enabled: scope != null,
    staleTime: 60 * 1000,
  });
}

export function useHasTmdbKey() {
  return useQuery({
    queryKey: queryKeys.settings.hasTmdbKey(),
    queryFn: () => invoke<boolean>('has_tmdb_api_key'),
    staleTime: 60 * 1000,
  });
}
