import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import { AlertTriangle, ChevronLeft, RotateCcw, Settings, Shield } from "lucide-react";
import { DiceBearAvatar } from "@/shared/components/DiceBearAvatar";
import { Button } from "@/shared/components/Button";
import { EmptyState } from "@/shared/components/EmptyState";
import { SyncModal } from "@/shared/components/SyncModal";
import { activateProfile, profilesQueryOptions } from "@/shared/api/profiles";
import { invalidateCatalog } from "@/shared/api/invalidate";
import { cn } from "@/shared/utils/cn";
import { PinDialog } from "../components/PinDialog";
import type { Profile, ProfileSource } from "@/shared/types/profile";

type Mode = "watch" | "manage";

interface PendingPin {
  profile: Profile;
  mode: Mode;
}

export function ProfileSelectPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const profilesQuery = useQuery({ ...profilesQueryOptions(), staleTime: 0 });
  const [mode, setMode] = useState<Mode>("watch");
  const [pendingPin, setPendingPin] = useState<PendingPin | null>(null);
  const [syncSourceId, setSyncSourceId] = useState<number | null>(null);

  const profiles = profilesQuery.data ?? [];
  const admins = profiles.filter((profile) => profile.is_admin);
  const visibleProfiles = mode === "manage" ? admins : profiles;

  const enterAsViewer = async (profile: Profile) => {
    activateProfile(queryClient, profile);

    // First use of the active source: sync it before showing an empty catalog.
    try {
      const sources = await invoke<ProfileSource[]>("get_profile_sources", {
        profileId: profile.id,
      });
      const activeSource = sources.find((source) => source.is_active);
      if (activeSource && (await invoke<boolean>("needs_sync", { sourceId: activeSource.id }))) {
        setSyncSourceId(activeSource.id);
        return;
      }
    } catch {
      // The catalog screens show their own error state if the source is broken.
    }
    void navigate({ to: "/home" });
  };

  const enterAsAdmin = (profile: Profile) => {
    activateProfile(queryClient, profile);
    void navigate({ to: "/admin/profiles" });
  };

  const proceed = (profile: Profile, as: Mode) => {
    if (as === "manage") enterAsAdmin(profile);
    else void enterAsViewer(profile);
  };

  const selectProfile = (profile: Profile, as: Mode = mode) => {
    if (profile.has_pin) setPendingPin({ profile, mode: as });
    else proceed(profile, as);
  };

  const startManaging = () => {
    // A single administrator: no need to ask which one.
    if (admins.length === 1) selectProfile(admins[0], "manage");
    else setMode("manage");
  };

  const handlePinSuccess = () => {
    if (!pendingPin) return;
    setPendingPin(null);
    proceed(pendingPin.profile, pendingPin.mode);
  };

  const handleSyncComplete = () => {
    setSyncSourceId(null);
    void invalidateCatalog(queryClient);
    void navigate({ to: "/home" });
  };

  return (
    <div
      className="relative flex min-h-screen flex-col items-center justify-center bg-bg-primary px-6 py-16"
      style={{ background: "radial-gradient(ellipse at center, #1a1a1a 0%, #0D0D0D 70%)" }}
    >
      <div data-tauri-drag-region className="absolute inset-x-0 top-0 h-10" />

      {profilesQuery.isPending && <ProfilesSkeleton />}

      {profilesQuery.isError && (
        <EmptyState
          tone="error"
          icon={AlertTriangle}
          title={t("profiles.load_error")}
          description={String(profilesQuery.error)}
          actions={
            <Button size="lg" onClick={() => void profilesQuery.refetch()} data-autofocus>
              <RotateCcw size={18} />
              {t("common.retry")}
            </Button>
          }
        />
      )}

      {profilesQuery.isSuccess && (
        <div className="flex flex-col items-center animate-page-in">
          <h1 className="mb-3 text-center text-[clamp(2rem,3.5vw,3.5rem)] font-bold text-text-primary">
            {mode === "manage" ? t("profiles.choose_admin") : t("profiles.who_watching")}
          </h1>
          <p
            className={cn(
              "mb-12 text-center text-sm text-text-muted",
              mode !== "manage" && "invisible",
            )}
          >
            {t("profiles.choose_admin_hint")}
          </p>

          <ul className="mb-14 flex flex-wrap justify-center gap-[clamp(1.5rem,3vw,3rem)]">
            {visibleProfiles.map((profile, index) => (
              <li key={profile.id}>
                <button
                  type="button"
                  onClick={() => selectProfile(profile)}
                  data-autofocus={index === 0 ? true : undefined}
                  className="group flex flex-col items-center gap-3 rounded-2xl p-3 outline-none cursor-pointer"
                >
                  <span className="relative rounded-full opacity-85 transition-all duration-200 group-hover:scale-105 group-hover:opacity-100 group-hover:ring-2 group-hover:ring-white/80 group-focus-visible:opacity-100">
                    <DiceBearAvatar
                      style={profile.avatar_style}
                      seed={profile.avatar_seed}
                      size={128}
                      className="h-[clamp(6rem,9vw,10rem)] w-[clamp(6rem,9vw,10rem)]"
                    />
                    {mode === "manage" && (
                      <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-accent text-white shadow-lg">
                        <Shield size={16} />
                      </span>
                    )}
                  </span>
                  <span className="text-base font-medium text-text-secondary transition-colors group-hover:text-text-primary group-focus-visible:text-text-primary">
                    {profile.name}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {mode === "manage" ? (
            <Button variant="secondary" size="lg" onClick={() => setMode("watch")}>
              <ChevronLeft size={18} />
              {t("common.back")}
            </Button>
          ) : (
            admins.length > 0 && (
              <Button variant="secondary" size="lg" onClick={startManaging}>
                <Settings size={18} />
                {t("profiles.manage")}
              </Button>
            )
          )}
        </div>
      )}

      {pendingPin && (
        <PinDialog
          profile={pendingPin.profile}
          subtitle={pendingPin.mode === "manage" ? t("profiles.admin_pin_required") : undefined}
          onSuccess={handlePinSuccess}
          onCancel={() => setPendingPin(null)}
        />
      )}

      {syncSourceId && (
        <SyncModal
          sourceId={syncSourceId}
          onComplete={handleSyncComplete}
          onCancel={() => setSyncSourceId(null)}
        />
      )}
    </div>
  );
}

function ProfilesSkeleton() {
  return (
    <div className="flex flex-col items-center" aria-hidden="true">
      <div className="mb-14 h-12 w-80 rounded-lg bg-bg-secondary skeleton-shimmer" />
      <div className="flex gap-12">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="flex flex-col items-center gap-3">
            <div className="h-[clamp(6rem,9vw,10rem)] w-[clamp(6rem,9vw,10rem)] rounded-full bg-bg-secondary skeleton-shimmer" />
            <div className="h-4 w-20 rounded bg-bg-secondary skeleton-shimmer" />
          </div>
        ))}
      </div>
    </div>
  );
}
