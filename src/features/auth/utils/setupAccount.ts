import type { Profile, Source } from "@/shared/types/profile";

export type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;

export interface SetupInput {
  locale: string;
  country: string;
  profile: { name: string; pin: string | null; avatarStyle: string; avatarSeed: string };
  source: { name: string; url: string; username: string; password: string };
  categories: { live: string[]; vod: string[]; series: string[] };
}

/**
 * What the first-launch setup has already created. Filled stage by stage, so
 * a retry after a failure resumes where it stopped: `setup_admin` and
 * `create_source` never run twice.
 */
export interface SetupProgress {
  profile?: Profile;
  sourceId?: number;
  configured?: boolean;
}

export interface SetupResult {
  profile: Profile;
  sourceId: number;
}

export async function ensureSetup(
  progress: SetupProgress,
  input: SetupInput,
  call: Invoke,
): Promise<SetupResult> {
  if (!progress.profile) {
    await call("save_app_settings", {
      settings: { locale: input.locale, country: input.country },
    });
    const created = await call<Profile>("setup_admin", {
      name: input.profile.name,
      avatar: null,
      pin: input.profile.pin,
    });
    progress.profile = created;
    // The avatar is cosmetic: keep the profile even if this fails.
    progress.profile = await call<Profile>("update_profile", {
      id: created.id,
      avatarStyle: input.profile.avatarStyle,
      avatarSeed: input.profile.avatarSeed,
    }).catch(() => created);
  }
  const profile = progress.profile;

  if (progress.sourceId === undefined) {
    const source = await call<Source>("create_source", input.source);
    progress.sourceId = source.id;
  }
  const sourceId = progress.sourceId;

  if (!progress.configured) {
    await call("assign_source_to_profile", { sourceId, profileId: profile.id });
    await call("set_active_source", { profileId: profile.id, sourceId });
    for (const categoryType of ["live", "vod", "series"] as const) {
      await call("set_active_categories", {
        sourceId,
        categoryType,
        categoryIds: input.categories[categoryType],
      });
    }
    progress.configured = true;
  }

  return { profile, sourceId };
}

/** Which content type a `sync.step.*` label is about. */
export function syncStepKind(label: string): "live" | "vod" | "series" | null {
  if (label.includes("live")) return "live";
  if (label.includes("vod")) return "vod";
  if (label.includes("series")) return "series";
  return null;
}
