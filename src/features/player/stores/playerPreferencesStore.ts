import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { SubtitlePreferences } from "../../../shared/types/player";

export const defaultSubtitlePreferences: SubtitlePreferences = {
  trackId: null,
  size: 100,
  fontFamily: "sans",
  textColor: "#ffffff",
  backgroundColor: "rgba(0, 0, 0, 0.65)",
  position: "bottom",
};

interface PlayerPreferencesStore {
  subtitleByProfile: Record<string, SubtitlePreferences>;
  getSubtitlePreferences: (profileId: number | null | undefined) => SubtitlePreferences;
  setSubtitlePreferences: (
    profileId: number | null | undefined,
    patch: Partial<SubtitlePreferences>,
  ) => void;
  resetSubtitlePreferences: (profileId: number | null | undefined) => void;
}

export const usePlayerPreferencesStore = create<PlayerPreferencesStore>()(
  persist(
    (set, get) => ({
      subtitleByProfile: {},
      getSubtitlePreferences: (profileId) => {
        if (!profileId) {
          return defaultSubtitlePreferences;
        }
        return (
          get().subtitleByProfile[String(profileId)] ?? defaultSubtitlePreferences
        );
      },
      setSubtitlePreferences: (profileId, patch) => {
        if (!profileId) {
          return;
        }
        const key = String(profileId);
        const current =
          get().subtitleByProfile[key] ?? defaultSubtitlePreferences;
        set((state) => ({
          subtitleByProfile: {
            ...state.subtitleByProfile,
            [key]: {
              ...current,
              ...patch,
            },
          },
        }));
      },
      resetSubtitlePreferences: (profileId) => {
        if (!profileId) {
          return;
        }
        const key = String(profileId);
        set((state) => ({
          subtitleByProfile: {
            ...state.subtitleByProfile,
            [key]: defaultSubtitlePreferences,
          },
        }));
      },
    }),
    { name: "xtreamify-player-preferences" },
  ),
);
