import { useState, useEffect, useCallback } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  CheckCircle,
  XCircle,
  Wifi,
  ChevronLeft,
  User,
  Check,
} from "lucide-react";
import { Button } from "../../../shared/components/Button";
import { Input } from "../../../shared/components/Input";
import { CinematicSplash } from "../../../shared/components/CinematicSplash";
import { CircularProgress } from "../../../shared/components/CircularProgress";
import { CountryPicker } from "../../../shared/components/CountryPicker";
import { StepIndicator } from "../../../shared/components/StepIndicator";
import { CategorySelector } from "../../../shared/components/CategorySelector";
import { useProfileStore } from "../../../shared/stores/profileStore";

interface XtreamCategory {
  category_id: string;
  category_name: string;
  parent_id: number;
}

interface CategoriesResult {
  live: XtreamCategory[];
  vod: XtreamCategory[];
  series: XtreamCategory[];
}

interface SourceFormData {
  sourceName: string;
  url: string;
  username: string;
  password: string;
}

import type { Profile, Source } from "../../../shared/types/profile";

type ConnectionStatus = "idle" | "testing" | "success" | "failed";

const AVATAR_COLORS = [
  "bg-red-600",
  "bg-blue-600",
  "bg-green-600",
  "bg-yellow-600",
  "bg-purple-600",
  "bg-pink-600",
  "bg-indigo-600",
  "bg-teal-600",
];

const STEPPER_LABELS = [
  "onboarding.stepper_language",
  "onboarding.stepper_profile",
  "onboarding.stepper_source",
  "onboarding.stepper_categories",
  "onboarding.stepper_sync",
  "onboarding.stepper_done",
];

export function SetupPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const setActiveProfile = useProfileStore(
    (s: { setActiveProfile: (p: Profile | null) => void }) => s.setActiveProfile
  );

  // Wizard step (0 = splash, 1-5 = steps)
  const [step, setStep] = useState(0);
  const [, setSlideDirection] = useState<"left" | "right">("left");

  // Step 1: Language & Country
  const [locale, setLocale] = useState<"fr" | "en">("fr");
  const [country, setCountry] = useState("FR");

  // Step 2: Profile
  const [profileName, setProfileName] = useState("");
  const [selectedAvatar, setSelectedAvatar] = useState(0);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pin, setPin] = useState("");

  // Step 3: Source
  const sourceForm = useForm<SourceFormData>({
    defaultValues: { sourceName: "", url: "", username: "", password: "" },
  });
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("idle");
  const [connectionError, setConnectionError] = useState("");

  // Step 4: Categories
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesError, setCategoriesError] = useState("");
  const [allCategories, setAllCategories] = useState<CategoriesResult | null>(
    null
  );
  const [selectedCategories, setSelectedCategories] = useState<{
    live: string[];
    vod: string[];
    series: string[];
  }>({ live: [], vod: [], series: [] });

  // Step 5: Sync
  const [syncPercentage, setSyncPercentage] = useState(0);
  const [syncLabel, setSyncLabel] = useState("");
  const [syncCounts, setSyncCounts] = useState({
    live: 0,
    vod: 0,
    series: 0,
  });
  const [syncDone, setSyncDone] = useState(false);
  const [syncError, setSyncError] = useState("");

  // Auto-detect country from system locale
  useEffect(() => {
    invoke<string>("get_system_locale")
      .then((sysLocale) => {
        // Parse "fr-FR" or "fr_FR" or "fr"
        const parts = sysLocale.split(/[-_]/);
        if (parts.length >= 2) {
          setCountry(parts[1].toUpperCase());
        }
        if (parts[0] === "en") {
          setLocale("en");
          i18n.changeLanguage("en");
        }
      })
      .catch(() => {
        // Fallback to FR
      });
  }, [i18n]);

  const goNext = useCallback(() => {
    setSlideDirection("left");
    setStep((s) => s + 1);
  }, []);

  const goBack = useCallback(() => {
    setSlideDirection("right");
    setStep((s) => s - 1);
  }, []);

  // Step 1 handlers
  const handleLanguageChange = (lang: "fr" | "en") => {
    setLocale(lang);
    i18n.changeLanguage(lang);
  };

  // Step 3 handlers
  const handleTestConnection = async () => {
    const { url, username, password } = sourceForm.getValues();
    if (!url || !username || !password) return;

    setConnectionStatus("testing");
    setConnectionError("");
    try {
      await invoke("test_source_connection", { url, username, password });
      setConnectionStatus("success");
    } catch (e: unknown) {
      setConnectionStatus("failed");
      setConnectionError(String(e));
    }
  };

  // Step 4: Load categories on enter
  useEffect(() => {
    if (step !== 4 || allCategories) return;

    const loadCategories = async () => {
      setCategoriesLoading(true);
      setCategoriesError("");
      try {
        const { url, username, password } = sourceForm.getValues();
        const result = await invoke<CategoriesResult>(
          "fetch_categories_only",
          { url, username, password }
        );
        setAllCategories(result);
      } catch (e: unknown) {
        setCategoriesError(String(e));
      } finally {
        setCategoriesLoading(false);
      }
    };
    loadCategories();
  }, [step, allCategories, sourceForm]);

  const handleRetryCategories = () => {
    setAllCategories(null);
    setCategoriesError("");
  };

  // Step 5: Persist & sync
  const handleStartSync = useCallback(async () => {
    setSyncError("");
    setSyncPercentage(0);
    setSyncDone(false);

    try {
      // 1. Save app settings
      await invoke("save_app_settings", {
        settings: { locale, country },
      });

      // 2. Create admin profile
      const profile = await invoke<Profile>("setup_admin", {
        name: profileName,
        avatar: null,
        pin: pinEnabled && pin.length === 4 ? pin : null,
      });

      // 3. Create source
      const { sourceName, url, username, password } = sourceForm.getValues();
      const source = await invoke<Source>("create_source", {
        name: sourceName,
        url,
        username,
        password,
      });

      // 4. Assign & activate source
      await invoke("assign_source_to_profile", {
        sourceId: source.id,
        profileId: profile.id,
      });
      await invoke("set_active_source", {
        profileId: profile.id,
        sourceId: source.id,
      });

      // 5. Set active categories
      for (const type of ["live", "vod", "series"] as const) {
        await invoke("set_active_categories", {
          sourceId: source.id,
          categoryType: type,
          categoryIds: selectedCategories[type],
        });
      }

      // 6. Listen to sync events
      const unlistenProgress = await listen<{
        step: number;
        total_steps: number;
        step_label: string;
        items_count: number | null;
      }>("sync:progress", (event) => {
        const { step: syncStep, total_steps, step_label, items_count } =
          event.payload;
        setSyncPercentage(Math.round((syncStep / total_steps) * 100));
        setSyncLabel(step_label);
        if (items_count !== null) {
          if (step_label.includes("live")) {
            setSyncCounts((c) => ({ ...c, live: items_count }));
          } else if (step_label.includes("vod")) {
            setSyncCounts((c) => ({ ...c, vod: items_count }));
          } else if (step_label.includes("series")) {
            setSyncCounts((c) => ({ ...c, series: items_count }));
          }
        }
      });

      const unlistenComplete = await listen<{
        live_count: number;
        vod_count: number;
        series_count: number;
      }>("sync:complete", (event) => {
        setSyncCounts({
          live: event.payload.live_count,
          vod: event.payload.vod_count,
          series: event.payload.series_count,
        });
        setSyncPercentage(100);
        setSyncDone(true);
        unlistenProgress();
        unlistenComplete();

        // Set active profile and navigate
        setActiveProfile(profile);
        setTimeout(() => {
          navigate({ to: "/home" });
        }, 2000);
      });

      const unlistenError = await listen<{ error: string }>(
        "sync:error",
        (event) => {
          setSyncError(event.payload.error);
          unlistenProgress();
          unlistenComplete();
          unlistenError();
        }
      );

      // 7. Start sync
      await invoke("sync_source_active", { sourceId: source.id });
    } catch (e: unknown) {
      setSyncError(String(e));
    }
  }, [
    locale,
    country,
    profileName,
    pinEnabled,
    pin,
    sourceForm,
    selectedCategories,
    setActiveProfile,
    navigate,
  ]);

  // Auto-start sync when reaching step 5
  useEffect(() => {
    if (step === 5) {
      handleStartSync();
    }
  }, [step, handleStartSync]);

  const totalSelected =
    selectedCategories.live.length +
    selectedCategories.vod.length +
    selectedCategories.series.length;

  return (
    <div className="min-h-screen bg-black">
      {/* Step 0: Cinematic Splash */}
      {step === 0 && <CinematicSplash onComplete={goNext} />}

      {/* Steps 1-4: Wizard with stepper */}
      {step >= 1 && step <= 4 && (
        <div
          className="min-h-screen flex flex-col items-center justify-center p-6"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(255,255,255,0.02) 0%, #000 70%)",
          }}
        >
          {/* Stepper (visible from step 2+) */}
          {step >= 2 && (
            <div className="mb-10">
              <StepIndicator
                currentStep={step - 1}
                totalSteps={6}
                labels={STEPPER_LABELS.map((k) => t(k))}
              />
            </div>
          )}

          {/* Back button */}
          {step >= 2 && (
            <button
              onClick={goBack}
              className="absolute top-6 left-6 flex items-center gap-1.5 text-text-muted hover:text-text-primary transition-colors cursor-pointer"
            >
              <ChevronLeft size={18} />
              <span className="text-sm">{t("setup.back")}</span>
            </button>
          )}

          <div className="w-full max-w-md">
            {/* Step 1: Language & Country */}
            {step === 1 && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-400">
                {/* Language */}
                <div className="text-center">
                  <h1 className="text-2xl font-semibold text-white mb-6">
                    {t("onboarding.choose_language")}
                  </h1>
                  <div className="flex gap-4 justify-center">
                    {(["fr", "en"] as const).map((lang) => (
                      <button
                        key={lang}
                        onClick={() => handleLanguageChange(lang)}
                        className={`relative flex items-center gap-3 px-6 py-4 rounded-xl border-2 transition-all duration-200 cursor-pointer min-w-[180px] ${
                          locale === lang
                            ? "border-accent bg-bg-secondary"
                            : "border-border/50 hover:border-border"
                        }`}
                      >
                        <span className="text-2xl">
                          {lang === "fr" ? "🇫🇷" : "🇬🇧"}
                        </span>
                        <span className="text-sm font-medium text-white">
                          {lang === "fr" ? "Français" : "English"}
                        </span>
                        {locale === lang && (
                          <Check
                            size={16}
                            className="absolute top-2 right-2 text-accent"
                          />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Country */}
                <div>
                  <h2 className="text-lg font-semibold text-white mb-1">
                    {t("onboarding.your_country")}
                  </h2>
                  <p className="text-sm text-text-muted mb-3">
                    {t("onboarding.country_hint")}
                  </p>
                  <CountryPicker
                    value={country}
                    onChange={setCountry}
                    language={locale}
                  />
                </div>

                <Button size="xl" className="w-full" onClick={goNext}>
                  {t("onboarding.continue")}
                </Button>
              </div>
            )}

            {/* Step 2: Admin Profile */}
            {step === 2 && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-400">
                {/* Avatar picker */}
                <div className="flex flex-col items-center gap-3">
                  <div
                    className={`w-20 h-20 rounded-full flex items-center justify-center ${AVATAR_COLORS[selectedAvatar]}`}
                  >
                    <User size={32} className="text-white" />
                  </div>
                  <div className="flex gap-2">
                    {AVATAR_COLORS.map((color, i) => (
                      <button
                        key={i}
                        onClick={() => setSelectedAvatar(i)}
                        className={`w-6 h-6 rounded-full ${color} transition-all duration-200 cursor-pointer ${
                          selectedAvatar === i
                            ? "ring-2 ring-accent ring-offset-2 ring-offset-black scale-110"
                            : "opacity-60 hover:opacity-100"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="text-center">
                  <h1 className="text-2xl font-semibold text-white">
                    {t("onboarding.create_profile")}
                  </h1>
                  <p className="text-sm text-text-muted mt-1">
                    {t("onboarding.profile_subtitle")}
                  </p>
                </div>

                <Input
                  label={t("setup.name")}
                  placeholder={t("setup.name_placeholder")}
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  autoFocus
                />

                <div>
                  <label className="flex items-center gap-3 cursor-pointer">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={pinEnabled}
                      onClick={() => setPinEnabled(!pinEnabled)}
                      className={`relative w-11 h-6 rounded-full transition-colors duration-200 ${
                        pinEnabled ? "bg-accent" : "bg-bg-tertiary"
                      }`}
                    >
                      <div
                        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform duration-200 ${
                          pinEnabled ? "translate-x-5" : ""
                        }`}
                      />
                    </button>
                    <span className="text-sm text-text-secondary">
                      {t("onboarding.pin_toggle")}
                    </span>
                  </label>

                  {pinEnabled && (
                    <div className="mt-3">
                      <Input
                        label={t("setup.pin")}
                        placeholder={t("setup.pin_placeholder")}
                        type="password"
                        maxLength={4}
                        inputMode="numeric"
                        value={pin}
                        onChange={(e) =>
                          setPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                        }
                      />
                    </div>
                  )}
                </div>

                <Button
                  size="xl"
                  className="w-full"
                  onClick={goNext}
                  disabled={
                    !profileName.trim() || (pinEnabled && pin.length !== 4)
                  }
                >
                  {t("onboarding.continue")}
                </Button>
              </div>
            )}

            {/* Step 3: Source IPTV */}
            {step === 3 && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  goNext();
                }}
                className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-400"
              >
                <div className="flex flex-col items-center gap-2 mb-2">
                  <Wifi size={36} className="text-accent" />
                  <h1 className="text-2xl font-semibold text-white">
                    {t("onboarding.connect_source")}
                  </h1>
                  <p className="text-sm text-text-muted text-center">
                    {t("onboarding.source_subtitle")}
                  </p>
                </div>

                <Input
                  label={t("setup.source_name")}
                  placeholder={t("setup.source_name_placeholder")}
                  {...sourceForm.register("sourceName", { required: true })}
                />
                <Input
                  label={t("setup.source_url")}
                  placeholder={t("setup.source_url_placeholder")}
                  {...sourceForm.register("url", { required: true })}
                />
                <Input
                  label={t("setup.source_username")}
                  placeholder={t("setup.source_username")}
                  {...sourceForm.register("username", { required: true })}
                />
                <Input
                  label={t("setup.source_password")}
                  placeholder={t("setup.source_password")}
                  type="password"
                  {...sourceForm.register("password", { required: true })}
                />

                {/* Test connection button */}
                <Button
                  type="button"
                  variant="secondary"
                  className={`w-full ${
                    connectionStatus === "success"
                      ? "border-success/30 bg-success/5"
                      : connectionStatus === "failed"
                        ? "border-accent/30"
                        : ""
                  }`}
                  isLoading={connectionStatus === "testing"}
                  onClick={handleTestConnection}
                >
                  {connectionStatus === "testing" && t("onboarding.testing")}
                  {connectionStatus === "success" && (
                    <span className="flex items-center gap-2 text-success">
                      <CheckCircle size={16} />
                      {t("onboarding.connection_success")}
                    </span>
                  )}
                  {connectionStatus === "failed" && (
                    <span className="flex items-center gap-2 text-accent">
                      <XCircle size={16} />
                      {t("onboarding.connection_failed")}
                    </span>
                  )}
                  {connectionStatus === "idle" &&
                    t("onboarding.test_connection")}
                </Button>
                {connectionError && (
                  <p className="text-xs text-accent">{connectionError}</p>
                )}

                {/* Continue — visible only after success */}
                {connectionStatus === "success" && (
                  <Button type="submit" size="xl" className="w-full">
                    {t("onboarding.continue")}
                  </Button>
                )}
              </form>
            )}

            {/* Step 4: Category Selection */}
            {step === 4 && (
              <div className="animate-in fade-in slide-in-from-bottom-2 duration-400">
                {categoriesLoading && (
                  <div className="flex flex-col items-center gap-4 py-16">
                    <div className="w-8 h-8 border-2 border-text-muted border-t-accent rounded-full animate-spin" />
                    <p className="text-sm text-text-muted">
                      {t("onboarding.loading_categories")}
                    </p>
                  </div>
                )}

                {categoriesError && (
                  <div className="flex flex-col items-center gap-4 py-16">
                    <XCircle size={40} className="text-text-muted" />
                    <p className="text-white">
                      {t("onboarding.categories_error")}
                    </p>
                    <p className="text-xs text-text-muted max-w-sm text-center">
                      {categoriesError}
                    </p>
                    <div className="flex gap-3">
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setAllCategories(null);
                          goBack();
                        }}
                      >
                        {t("setup.back")}
                      </Button>
                      <Button onClick={handleRetryCategories}>
                        {t("common.retry")}
                      </Button>
                    </div>
                  </div>
                )}

                {allCategories && !categoriesLoading && !categoriesError && (
                  <>
                    <div className="text-center mb-6">
                      <h1 className="text-2xl font-semibold text-white">
                        {t("onboarding.choose_categories")}
                      </h1>
                      <p className="text-sm text-text-muted mt-1">
                        {t("onboarding.categories_subtitle")}
                      </p>
                    </div>

                    <div className="max-h-[50vh] overflow-y-auto">
                      <CategorySelector
                        categories={allCategories}
                        country={country}
                        selectedCategories={selectedCategories}
                        onChange={setSelectedCategories}
                      />
                    </div>

                    <Button
                      size="xl"
                      className="w-full mt-6"
                      disabled={totalSelected === 0}
                      onClick={goNext}
                    >
                      {t("onboarding.continue_with", {
                        live: selectedCategories.live.length,
                        vod: selectedCategories.vod.length,
                        series: selectedCategories.series.length,
                      })}
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 5: Sync */}
      {step === 5 && (
        <div
          className="min-h-screen flex flex-col items-center justify-center p-6"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(255,255,255,0.02) 0%, #000 70%)",
          }}
        >
          {!syncError ? (
            <div className="flex flex-col items-center gap-6">
              {!syncDone ? (
                <>
                  <CircularProgress percentage={syncPercentage} />
                  <div className="text-center">
                    <p className="text-white text-lg">
                      {t("onboarding.preparing")}
                    </p>
                    <p className="text-sm text-text-muted mt-1">
                      {syncLabel.includes("live")
                        ? t("onboarding.syncing_live")
                        : syncLabel.includes("vod")
                          ? t("onboarding.syncing_vod")
                          : syncLabel.includes("series")
                            ? t("onboarding.syncing_series")
                            : ""}
                    </p>
                    <p className="text-xs text-text-muted mt-3 font-mono">
                      {syncCounts.live > 0 &&
                        t("onboarding.channels_loaded", {
                          count: syncCounts.live,
                        })}{" "}
                      {syncCounts.vod > 0 &&
                        `· ${t("onboarding.movies_loaded", { count: syncCounts.vod })}`}{" "}
                      {syncCounts.series > 0 &&
                        `· ${t("onboarding.series_loaded", { count: syncCounts.series })}`}
                    </p>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center gap-4 animate-in fade-in zoom-in-95 duration-500">
                  <div className="w-16 h-16 rounded-full bg-success/20 flex items-center justify-center">
                    <CheckCircle size={32} className="text-success" />
                  </div>
                  <p className="text-2xl font-semibold text-white">
                    {t("onboarding.ready")}
                  </p>
                  <p className="text-sm text-text-muted font-mono">
                    {t("onboarding.channels_loaded", {
                      count: syncCounts.live,
                    })}{" "}
                    ·{" "}
                    {t("onboarding.movies_loaded", { count: syncCounts.vod })}{" "}
                    ·{" "}
                    {t("onboarding.series_loaded", {
                      count: syncCounts.series,
                    })}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4">
              <XCircle size={48} className="text-text-muted" />
              <p className="text-white text-lg">{t("sync.error")}</p>
              <p className="text-xs text-accent max-w-md text-center font-mono">
                {syncError}
              </p>
              <Button onClick={handleStartSync}>{t("common.retry")}</Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
