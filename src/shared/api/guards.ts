import type { Profile } from "../types/profile";

export type AccessRequirement = "profile" | "admin";

/**
 * Where a visitor must be sent instead of the requested screen, or null when
 * access is granted. App screens need an active profile, admin screens an
 * active admin profile.
 */
export function accessRedirect(
  profile: Pick<Profile, "is_admin"> | null,
  requirement: AccessRequirement,
): "/profiles" | "/home" | null {
  if (!profile) return "/profiles";
  if (requirement === "admin" && !profile.is_admin) return "/home";
  return null;
}

/** Tauri rejects with plain strings; the router and UI expect Error objects. */
export function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === "string") return new Error(error);
  try {
    return new Error(JSON.stringify(error));
  } catch {
    return new Error(String(error));
  }
}
