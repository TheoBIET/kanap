import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { invoke } from "@tauri-apps/api/core";
import { Spinner } from "../../../shared/components/Spinner";
import { useProfileStore } from "../../../shared/stores/profileStore";
import { PinDialog } from "../components/PinDialog";
import type { Profile } from "../../../shared/types/profile";

export function PinPage() {
  const navigate = useNavigate();
  const { profileId } = useParams({ strict: false }) as {
    profileId: string;
  };
  const { setActiveProfile } = useProfileStore();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchProfile = useCallback(async () => {
    try {
      const profiles = await invoke<Profile[]>("get_profiles");
      const found = profiles.find((p) => p.id === Number(profileId));
      if (found) {
        setProfile(found);
      } else {
        navigate({ to: "/profiles" });
      }
    } catch {
      navigate({ to: "/profiles" });
    } finally {
      setIsLoading(false);
    }
  }, [profileId, navigate]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleSuccess = () => {
    if (!profile) return;
    setActiveProfile(profile);
    navigate({ to: "/home" });
  };

  const handleCancel = () => {
    navigate({ to: "/profiles" });
  };

  if (isLoading || !profile) {
    return (
      <div className="min-h-screen bg-bg-primary flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg-primary flex items-center justify-center">
      <PinDialog
        profileId={profile.id}
        profileName={profile.name}
        onSuccess={handleSuccess}
        onCancel={handleCancel}
      />
    </div>
  );
}
