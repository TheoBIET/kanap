import type { QueryClient } from '@tanstack/react-query';
import { invoke } from '@tauri-apps/api/core';

import { reconcileActiveProfile, useProfileStore } from '../stores/profileStore';
import type { Profile } from '../types/profile';
import { queryKeys } from './queryKeys';

const PROFILES_STALE_TIME = 30 * 1000;

export function profilesQueryOptions() {
  return {
    queryKey: queryKeys.profiles(),
    queryFn: () => invoke<Profile[]>('get_profiles'),
    staleTime: PROFILES_STALE_TIME,
  };
}

/**
 * Refreshes the persisted active profile from the backend: picks up edits
 * (name, avatar, accent, adult filter) and drops a deleted profile.
 * Returns the active profile after the refresh.
 */
export async function syncActiveProfile(
  client: QueryClient,
  { force = false }: { force?: boolean } = {},
): Promise<Profile | null> {
  const options = profilesQueryOptions();
  const profiles = await client.fetchQuery(force ? { ...options, staleTime: 0 } : options);
  const { activeProfile, setActiveProfile } = useProfileStore.getState();
  const next = reconcileActiveProfile(activeProfile, profiles);
  if (next !== activeProfile) setActiveProfile(next);
  return next;
}

/** Makes `profile` the active one. A different profile starts from an empty cache. */
export function activateProfile(client: QueryClient, profile: Profile) {
  const { activeProfile, setActiveProfile } = useProfileStore.getState();
  if (activeProfile?.id !== profile.id) client.clear();
  setActiveProfile(profile);
}

/** Leaves the current profile and forgets everything cached for it. */
export function leaveProfile(client: QueryClient) {
  useProfileStore.getState().clearProfile();
  client.clear();
}
