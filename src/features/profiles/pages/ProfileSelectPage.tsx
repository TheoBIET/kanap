import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import { invoke } from "@tauri-apps/api/core";
import { Settings } from "lucide-react";
import { DiceBearAvatar } from "../../../shared/components/DiceBearAvatar";
import { Button } from "../../../shared/components/Button";
import { Spinner } from "../../../shared/components/Spinner";
import { SyncModal } from "../../../shared/components/SyncModal";
import { useProfileStore } from "../../../shared/stores/profileStore";
import { PinDialog } from "../components/PinDialog";
import type { Profile, ProfileSource } from "../../../shared/types/profile";

export function ProfileSelectPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { setActiveProfile } = useProfileStore();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pinProfile, setPinProfile] = useState<Profile | null>(null);
  const [syncSourceId, setSyncSourceId] = useState<number | null>(null);
  const [, setPendingProfile] = useState<Profile | null>(null);

  const fetchProfiles = useCallback(async () => {
    try {
      const result = await invoke<Profile[]>("get_profiles");
      setProfiles(result);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfiles();
  }, [fetchProfiles]);

  const proceedWithProfile = async (profile: Profile) => {
    setActiveProfile(profile);

    // Check if active source needs sync
    try {
      const sources = await invoke<ProfileSource[]>("get_profile_sources", {
        profileId: profile.id,
      });
      const activeSource = sources.find((s) => s.is_active);
      if (activeSource) {
        const needsSync = await invoke<boolean>("needs_sync", {
          sourceId: activeSource.id,
        });
        if (needsSync) {
          setPendingProfile(profile);
          setSyncSourceId(activeSource.id);
          return;
        }
      }
    } catch {
      // If check fails, just navigate
    }

    navigate({ to: "/home" });
  };

  const handleProfileClick = (profile: Profile) => {
    if (profile.has_pin) {
      setPinProfile(profile);
    } else {
      proceedWithProfile(profile);
    }
  };

  const handlePinSuccess = () => {
    if (!pinProfile) return;
    setPinProfile(null);
    proceedWithProfile(pinProfile);
  };

  const handleSyncComplete = () => {
    setSyncSourceId(null);
    setPendingProfile(null);
    navigate({ to: "/home" });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-bg-primary flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-bg-primary flex flex-col items-center justify-center p-4"
      style={{ background: "radial-gradient(ellipse at center, #1a1a1a 0%, #0D0D0D 70%)" }}
    >
      <h1 className="text-5xl font-bold text-text-primary mb-12">
        {t("profiles.who_watching")}
      </h1>

      {/* Profiles grid */}
      <div className="flex flex-wrap justify-center gap-10 mb-14">
        {profiles.map((profile) => (
          <button
            key={profile.id}
            onClick={() => handleProfileClick(profile)}
            className="group flex flex-col items-center gap-3 cursor-pointer focus:outline-none opacity-80 hover:opacity-100 transition-all duration-200"
          >
            <div className="rounded-full transition-all duration-200 group-hover:scale-110 group-hover:ring-2 group-hover:ring-accent group-hover:shadow-[0_0_24px_var(--color-accent-muted)] group-focus-visible:ring-2 group-focus-visible:ring-accent">
              <DiceBearAvatar
                style={profile.avatar_style}
                seed={profile.avatar_seed}
                size={120}
              />
            </div>
            <span className="text-sm font-medium text-text-secondary group-hover:text-text-primary transition-colors">
              {profile.name}
            </span>
          </button>
        ))}
      </div>

      {/* Manage profiles button */}
      <Button
        variant="ghost"
        size="lg"
        onClick={() => navigate({ to: "/admin/profiles" })}
        className="gap-2 text-text-muted hover:text-text-secondary"
      >
        <Settings size={18} />
        {t("profiles.manage")}
      </Button>

      {/* PIN dialog */}
      {pinProfile && (
        <PinDialog
          profileId={pinProfile.id}
          profileName={pinProfile.name}
          onSuccess={handlePinSuccess}
          onCancel={() => setPinProfile(null)}
        />
      )}

      {/* Sync modal */}
      {syncSourceId && (
        <SyncModal
          sourceId={syncSourceId}
          onComplete={handleSyncComplete}
          onCancel={() => {
            setSyncSourceId(null);
            setPendingProfile(null);
          }}
        />
      )}
    </div>
  );
}
