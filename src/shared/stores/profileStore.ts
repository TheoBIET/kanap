import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Profile } from "../types/profile";

interface ProfileStore {
  activeProfile: Profile | null;
  setActiveProfile: (profile: Profile | null) => void;
  clearProfile: () => void;
}

export const useProfileStore = create<ProfileStore>()(
  persist(
    (set) => ({
      activeProfile: null,
      setActiveProfile: (profile) => set({ activeProfile: profile }),
      clearProfile: () => set({ activeProfile: null }),
    }),
    { name: "xtreamify-profile" },
  ),
);

const PROFILE_FIELDS: (keyof Profile)[] = [
  "id",
  "name",
  "avatar",
  "is_admin",
  "has_pin",
  "created_at",
  "avatar_style",
  "avatar_seed",
  "hide_adult",
  "accent_color",
];

/**
 * The persisted profile is a snapshot: compare it with the backend's list.
 * Returns the fresh profile, null when it no longer exists, or `active`
 * itself when nothing changed (so subscribers do not re-render).
 */
export function reconcileActiveProfile(
  active: Profile | null,
  profiles: Profile[],
): Profile | null {
  if (!active) return null;
  const fresh = profiles.find((profile) => profile.id === active.id);
  if (!fresh) return null;
  const unchanged = PROFILE_FIELDS.every((field) => fresh[field] === active[field]);
  return unchanged ? active : fresh;
}
