import { useQuery } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import { useTranslation } from "react-i18next";
import { useProfileStore } from "../../../shared/stores/profileStore";
import type {
  HomeData,
  ContinueWatchingItem,
  WatchAgainItem,
  FavoriteItem,
} from "../../../shared/types/tmdb";

export function useHomeData() {
  const activeProfile = useProfileStore((s) => s.activeProfile);
  const { i18n } = useTranslation();

  return useQuery({
    queryKey: ["home-data", activeProfile?.id, i18n.language],
    queryFn: () =>
      invoke<HomeData>("get_home_rows", {
        profileId: activeProfile!.id,
        language: i18n.language,
      }),
    enabled: !!activeProfile?.id,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}

export function useContinueWatching() {
  const activeProfile = useProfileStore((s) => s.activeProfile);

  return useQuery({
    queryKey: ["continue-watching", activeProfile?.id],
    queryFn: () =>
      invoke<ContinueWatchingItem[]>("get_continue_watching", {
        profileId: activeProfile!.id,
      }),
    enabled: !!activeProfile?.id,
    staleTime: 30 * 1000,
  });
}

export function useWatchAgain() {
  const activeProfile = useProfileStore((s) => s.activeProfile);

  return useQuery({
    queryKey: ["watch-again", activeProfile?.id],
    queryFn: () =>
      invoke<WatchAgainItem[]>("get_watch_again", {
        profileId: activeProfile!.id,
      }),
    enabled: !!activeProfile?.id,
    staleTime: 60 * 1000,
  });
}

export function useFavoritesList() {
  const activeProfile = useProfileStore((s) => s.activeProfile);

  return useQuery({
    queryKey: ["favorites-list", activeProfile?.id],
    queryFn: () =>
      invoke<FavoriteItem[]>("get_favorites", {
        profileId: activeProfile!.id,
      }),
    enabled: !!activeProfile?.id,
    staleTime: 30 * 1000,
  });
}

export function useHasTmdbKey() {
  return useQuery({
    queryKey: ["tmdb-api-key-check"],
    queryFn: async () => {
      const key = await invoke<string | null>("get_tmdb_api_key");
      return !!key;
    },
    staleTime: 60 * 1000,
  });
}
