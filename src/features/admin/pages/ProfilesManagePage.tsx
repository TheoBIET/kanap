import { useState, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { invoke } from "@tauri-apps/api/core";
import { Plus, Pencil, Trash2, Shield, ChevronLeft } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { ROUTES } from "../../../shared/constants/routes";
import { Button } from "../../../shared/components/Button";
import { Modal } from "../../../shared/components/Modal";
import { Spinner } from "../../../shared/components/Spinner";
import { DiceBearAvatar } from "../../../shared/components/DiceBearAvatar";
import { ProfileFormModal } from "../components/ProfileFormModal";
import type { ProfileFormResult } from "../components/ProfileFormModal";
import { cn } from "../../../shared/utils/cn";
import type { Profile, Source, ProfileSource } from "../../../shared/types/profile";

interface ProfileWithSources {
  profile: Profile;
  sources: ProfileSource[];
}

export function ProfilesManagePage() {
  const { t } = useTranslation();
  const [profilesWithSources, setProfilesWithSources] = useState<
    ProfileWithSources[]
  >([]);
  const [allSources, setAllSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Profile | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingSource, setTogglingSource] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [profiles, sources] = await Promise.all([
        invoke<Profile[]>("get_profiles"),
        invoke<Source[]>("get_sources"),
      ]);

      const withSources = await Promise.all(
        profiles.map(async (profile) => {
          const profileSources = await invoke<ProfileSource[]>(
            "get_profile_sources",
            { profileId: profile.id },
          );
          return { profile, sources: profileSources };
        }),
      );

      setProfilesWithSources(withSources);
      setAllSources(sources);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openAddModal = () => {
    setEditingProfile(null);
    setModalOpen(true);
  };

  const openEditModal = (profile: Profile) => {
    setEditingProfile(profile);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingProfile(null);
  };

  const handleProfileSubmit = async (data: ProfileFormResult) => {
    setSaving(true);
    try {
      if (editingProfile) {
        await invoke("update_profile", {
          id: editingProfile.id,
          name: data.name,
          ...(data.pin ? { pin: data.pin } : {}),
          avatarStyle: data.avatar_style,
          avatarSeed: data.avatar_seed,
          hideAdult: data.hide_adult,
          accentColor: data.accent_color,
        });
      } else {
        await invoke("create_profile", {
          name: data.name,
          ...(data.pin ? { pin: data.pin } : {}),
          isAdmin: data.is_admin,
          avatarStyle: data.avatar_style,
          avatarSeed: data.avatar_seed,
          hideAdult: data.hide_adult,
          accentColor: data.accent_color,
        });
      }
      closeModal();
      await fetchData();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSource = async (
    profileId: number,
    sourceId: number,
    assigned: boolean,
  ) => {
    const key = `${profileId}-${sourceId}`;
    setTogglingSource(key);
    try {
      if (assigned) {
        await invoke("unassign_source_from_profile", {
          sourceId,
          profileId,
        });
      } else {
        await invoke("assign_source_to_profile", {
          sourceId,
          profileId,
        });
      }
      await fetchData();
    } finally {
      setTogglingSource(null);
    }
  };

  const handleSetActiveSource = async (
    profileId: number,
    sourceId: number,
  ) => {
    const key = `active-${profileId}-${sourceId}`;
    setTogglingSource(key);
    try {
      await invoke("set_active_source", {
        profileId,
        sourceId,
      });
      await fetchData();
    } finally {
      setTogglingSource(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await invoke("delete_profile", { id: deleteTarget.id });
      setDeleteTarget(null);
      await fetchData();
    } finally {
      setDeleting(false);
    }
  };

  const canDeleteProfile = (profile: Profile): boolean => {
    if (!profile.is_admin) return true;
    const adminCount = profilesWithSources.filter(
      (p) => p.profile.is_admin,
    ).length;
    return adminCount > 1;
  };

  const isSourceAssigned = (
    profileSources: ProfileSource[],
    sourceId: number,
  ): boolean => {
    return profileSources.some((s) => s.id === sourceId);
  };

  const getActiveSourceId = (
    profileSources: ProfileSource[],
  ): number | null => {
    const active = profileSources.find((s) => s.is_active);
    return active ? active.id : null;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link
            to={ROUTES.ADMIN}
            className="flex items-center justify-center w-9 h-9 rounded-lg border border-border text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors"
          >
            <ChevronLeft size={18} />
          </Link>
          <h2 className="text-2xl font-bold text-text-primary">
            {t("admin.profiles")}
          </h2>
        </div>
        <Button onClick={openAddModal} size="md">
          <Plus size={16} className="mr-1.5" />
          {t("admin.add_profile")}
        </Button>
      </div>

      {/* Profiles list */}
      {profilesWithSources.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-text-secondary">
          <p className="text-lg mb-6">{t("admin.no_profiles")}</p>
          <Button onClick={openAddModal}>
            <Plus size={16} className="mr-1.5" />
            {t("admin.add_profile")}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {profilesWithSources.map(({ profile, sources: profileSources }) => (
            <div
              key={profile.id}
              className={cn(
                "bg-bg-secondary rounded-xl p-6 flex flex-col",
                profile.is_admin
                  ? "border-2 border-accent"
                  : "border border-border",
              )}
            >
              {/* Profile header — centered layout */}
              <div className="flex flex-col items-center gap-4 mb-4">
                <DiceBearAvatar style={profile.avatar_style} seed={profile.avatar_seed} size={80} />
                <div className="text-center">
                  <h3 className="font-semibold text-text-primary mb-1">
                    {profile.name}
                  </h3>
                  <div className="flex items-center justify-center gap-2">
                    {profile.is_admin && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-accent/20 text-accent text-xs font-medium rounded">
                        <Shield size={12} />
                        {t("profiles.admin")}
                      </span>
                    )}
                    {profile.has_pin && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-white/10 text-text-muted text-xs font-medium rounded">
                        PIN
                      </span>
                    )}
                    {profile.hide_adult && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-500/15 text-green-400 text-xs font-medium rounded">
                        {t("admin.filtered")}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex justify-center gap-1 mb-4">

                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEditModal(profile)}
                  >
                    <Pencil size={14} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleteTarget(profile)}
                    disabled={!canDeleteProfile(profile)}
                    title={
                      !canDeleteProfile(profile)
                        ? t("admin.cannot_delete_last_admin")
                        : undefined
                    }
                  >
                    <Trash2 size={14} className="text-red-400" />
                  </Button>
                </div>
              </div>

              {/* Source assignment */}
              {allSources.length > 0 && (
                <div className="border-t border-border pt-4">
                  <p className="text-sm font-medium text-text-secondary mb-3">
                    {t("admin.assigned_sources")}
                  </p>
                  <div className="space-y-2">
                    {allSources.map((source) => {
                      const assigned = isSourceAssigned(
                        profileSources,
                        source.id,
                      );
                      const activeSourceId =
                        getActiveSourceId(profileSources);
                      const isToggling =
                        togglingSource === `${profile.id}-${source.id}`;
                      const isSettingActive =
                        togglingSource ===
                        `active-${profile.id}-${source.id}`;

                      return (
                        <div
                          key={source.id}
                          className="flex items-center justify-between py-2 px-3 rounded bg-bg-tertiary/50"
                        >
                          <span className="text-sm text-text-primary">
                            {source.name}
                          </span>

                          <div className="flex items-center gap-3">
                            {/* Active source radio */}
                            {assigned && (
                              <label className="flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="radio"
                                  name={`active-source-${profile.id}`}
                                  checked={activeSourceId === source.id}
                                  onChange={() =>
                                    handleSetActiveSource(
                                      profile.id,
                                      source.id,
                                    )
                                  }
                                  disabled={isSettingActive}
                                  className="accent-accent"
                                />
                                <span className="text-xs text-text-muted">
                                  {t("admin.active_source")}
                                </span>
                              </label>
                            )}

                            {/* Assign toggle */}
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleSource(
                                  profile.id,
                                  source.id,
                                  assigned,
                                )
                              }
                              disabled={isToggling}
                              className={cn(
                                "relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer",
                                assigned ? "bg-accent" : "bg-border",
                                isToggling && "opacity-50",
                              )}
                            >
                              <span
                                className={cn(
                                  "inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform",
                                  assigned
                                    ? "translate-x-4.5"
                                    : "translate-x-0.5",
                                )}
                              />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Profile Modal */}
      <ProfileFormModal
        open={modalOpen}
        onClose={closeModal}
        onSubmit={handleProfileSubmit}
        profile={editingProfile ?? undefined}
        saving={saving}
      />

      {/* Delete confirmation modal */}
      <Modal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title={t("common.confirm")}
      >
        <p className="text-text-secondary mb-6">
          {t("admin.delete_profile_confirm")}
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
            {t("common.cancel")}
          </Button>
          <Button variant="danger" onClick={handleDelete} isLoading={deleting}>
            {t("common.delete")}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
