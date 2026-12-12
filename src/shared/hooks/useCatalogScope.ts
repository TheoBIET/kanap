import { useQuery } from '@tanstack/react-query';
import { invoke } from '@tauri-apps/api/core';

import { queryKeys, type CatalogScope } from '../api/queryKeys';
import { useProfileStore } from '../stores/profileStore';

export type CatalogStatus = 'loading' | 'error' | 'no-source' | 'ready';

export interface CatalogScopeState {
  /** Profile + active source, or null until both are known. */
  scope: CatalogScope | null;
  status: CatalogStatus;
  error: unknown;
  retry: () => void;
}

export function deriveCatalogStatus(query: {
  isPending: boolean;
  isError: boolean;
  data: number | null | undefined;
}): CatalogStatus {
  if (query.isError) return 'error';
  if (query.isPending) return 'loading';
  return query.data == null ? 'no-source' : 'ready';
}

/**
 * The profile and source every catalog query is scoped to. Catalog queries
 * stay disabled until the active source is known, and the screens show a
 * "no source" state instead of an empty catalog when there is none.
 */
export function useCatalogScope(): CatalogScopeState {
  const profileId = useProfileStore((s) => s.activeProfile?.id);
  const query = useQuery({
    queryKey: queryKeys.activeSource(profileId),
    queryFn: () => invoke<number | null>('get_active_source_id', { profileId }),
    enabled: profileId != null,
    staleTime: 5 * 60 * 1000,
  });

  const status = profileId == null ? 'loading' : deriveCatalogStatus(query);
  const scope =
    status === 'ready' && profileId != null && query.data != null ? { profileId, sourceId: query.data } : null;

  return { scope, status, error: query.error, retry: () => void query.refetch() };
}

/**
 * The profile id of a scope, for query functions that only run once the
 * scope is known (`enabled: scope != null`). Throws if called without one.
 */
export function requireProfileId(scope: CatalogScope | null): number {
  if (!scope) throw new Error('No catalog scope: the query ran before the active source was known');
  return scope.profileId;
}
