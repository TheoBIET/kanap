import { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { CheckCircle, XCircle, Wifi, ChevronLeft, Check, Shuffle } from "lucide-react";
import { Button } from "@/shared/components/Button";
import { Input } from "@/shared/components/Input";
import { CinematicSplash } from "@/shared/components/CinematicSplash";
import { CircularProgress } from "@/shared/components/CircularProgress";
import { CountryPicker } from "@/shared/components/CountryPicker";
import { StepIndicator } from "@/shared/components/StepIndicator";
import { CategorySelector } from "@/shared/components/CategorySelector";
import { DiceBearAvatar, AVATAR_STYLES } from "@/shared/components/DiceBearAvatar";
import { activateProfile } from "@/shared/api/profiles";
import { toError } from "@/shared/api/guards";
import { SUPPORTED_LOCALES, type Locale } from "@/i18n";
import { cn } from "@/shared/utils/cn";
import type { SyncComplete, SyncError, SyncProgress } from "@/shared/types/sync";
import { ensureSetup, syncStepKind, type SetupProgress } from "../utils/setupAccount";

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

type ConnectionStatus = "idle" | "testing" | "success" | "failed";

const LANGUAGE_NAMES: Record<Locale, { flag: string; name: string }> = {
  fr: { flag: "🇫🇷", name: "Français" },
  en: { flag: "🇬🇧", name: "English" },
};

const STEPPER_LABELS = [
  "onboarding.stepper_language",
  "onboarding.stepper_profile",
  "onboarding.stepper_source",
  "onboarding.stepper_categories",
  "onboarding.stepper_sync",
  "onboarding.stepper_done",
];

const REDIRECT_DELAY_MS = 2000;

function randomSeed() {
  return Math.random().toString(36).substring(2, 10);
}

export function SetupPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Wizard step (0 = splash, 1-5 = steps)
  const [step, setStep] = useState(0);

  // Step 1: Language & Country (the language is i18n's own state)
  const locale: Locale = i18n.language === "en" ? "en" : "fr";
  const [country, setCountry] = useState("FR");

  // Step 2: Profile
  const [profileName, setProfileName] = useState("");
  const [avatarStyle, setAvatarStyle] = useState("adventurer");
  const [avatarSeed, setAvatarSeed] = useState(randomSeed);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pin, setPin] = useState("");

  // Step 3: Source
  const sourceForm = useForm<SourceFormData>({
    defaultValues: { sourceName: "", url: "", username: "", password: "" },
  });
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("idle");
  const [connectionError, setConnectionError] = useState("");

  // Step 4: Categories
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesError, setCategoriesError] = useState("");
  const [allCategories, setAllCategories] = useState<CategoriesResult | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<{
    live: string[];
    vod: string[];
    series: string[];
  }>({ live: [], vod: [], series: [] });

  // Step 5: Sync
  const [syncPercentage, setSyncPercentage] = useState(0);
  const [syncLabel, setSyncLabel] = useState("");
  const [syncCounts, setSyncCounts] = useState({ live: 0, vod: 0, series: 0 });
  const [syncDone, setSyncDone] = useState(false);
  const [syncError, setSyncError] = useState("");

  // What setup already created: a retry resumes instead of starting over.
  const setupProgress = useRef<SetupProgress>({});
  const unlisteners = useRef<UnlistenFn[]>([]);
  const redirectTimer = useRef<number | undefined>(undefined);

  const stopListening = () => {
    unlisteners.current.forEach((unlisten) => unlisten());
    unlisteners.current = [];
  };

  useEffect(
    () => () => {
      unlisteners.current.forEach((unlisten) => unlisten());
      unlisteners.current = [];
      window.clearTimeout(redirectTimer.current);
    },
    [],
  );

  // Default the country to the system's region.
  useEffect(() => {
    invoke<string>("get_system_locale")
      .then((sysLocale) => {
        const region = sysLocale.split(/[-_]/)[1];
        if (region) setCountry(region.toUpperCase());
      })
      .catch(() => undefined);
  }, []);

  const goNext = () => setStep((s) => s + 1);
  const goBack = () => setStep((s) => s - 1);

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
      setConnectionError(toError(e).message);
    }
  };

  // Step 4: categories are fetched when entering the step (and on retry).
  const loadCategories = async () => {
    setCategoriesLoading(true);
    setCategoriesError("");
    try {
      const { url, username, password } = sourceForm.getValues();
      const result = await invoke<CategoriesResult>("fetch_categories_only", {
        url,
        username,
        password,
      });
      setAllCategories(result);
    } catch (e: unknown) {
      setCategoriesError(toError(e).message);
    } finally {
      setCategoriesLoading(false);
    }
  };

  const goToCategories = () => {
    goNext();
    if (!allCategories) void loadCategories();
  };

  // Step 5: create what is missing, then sync. Also the Retry action.
  const startSync = async () => {
    setStep(5);
    setSyncError("");
    setSyncPercentage(0);
    setSyncLabel("");
    setSyncDone(false);
    stopListening();

    try {
      const { sourceName, url, username, password } = sourceForm.getValues();
      const { profile, sourceId } = await ensureSetup(
        setupProgress.current,
        {
          locale,
          country,
          profile: {
            name: profileName.trim(),
            pin: pinEnabled && pin.length === 4 ? pin : null,
            avatarStyle,
            avatarSeed,
          },
          source: { name: sourceName, url, username, password },
          categories: selectedCategories,
        },
        (command, args) => invoke(command, args),
      );

      // Listen before starting, and only to this source.
      unlisteners.current = await Promise.all([
        listen<SyncProgress>("sync:progress", ({ payload }) => {
          if (payload.source_id !== sourceId) return;
          setSyncPercentage(Math.round((payload.step / payload.total_steps) * 100));
          setSyncLabel(payload.step_label);
          const kind = syncStepKind(payload.step_label);
          const count = payload.items_count;
          if (kind && count !== null) setSyncCounts((c) => ({ ...c, [kind]: count }));
        }),
        listen<SyncComplete>("sync:complete", ({ payload }) => {
          if (payload.source_id !== sourceId) return;
          stopListening();
          setSyncCounts({
            live: payload.live_count,
            vod: payload.vod_count,
            series: payload.series_count,
          });
          setSyncPercentage(100);
          setSyncDone(true);
          activateProfile(queryClient, profile);
          redirectTimer.current = window.setTimeout(() => {
            void navigate({ to: "/home" });
          }, REDIRECT_DELAY_MS);
        }),
        listen<SyncError>("sync:error", ({ payload }) => {
          if (payload.source_id !== sourceId) return;
          stopListening();
          setSyncError(payload.error);
        }),
      ]);

      await invoke("sync_source_active", { sourceId });
    } catch (e: unknown) {
      stopListening();
      setSyncError(toError(e).message);
    }
  };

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
            background: "radial-gradient(ellipse at center, rgba(255,255,255,0.02) 0%, #000 70%)",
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
              type="button"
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
                  <div
                    role="radiogroup"
                    aria-label={t("onboarding.choose_language")}
                    className="flex gap-4 justify-center"
                  >
                    {SUPPORTED_LOCALES.map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        role="radio"
                        aria-checked={locale === lang}
                        autoFocus={locale === lang}
                        onClick={() => void i18n.changeLanguage(lang)}
                        className={`relative flex items-center gap-3 px-6 py-4 rounded-xl border-2 transition-all duration-200 cursor-pointer min-w-[11.25rem] ${
                          locale === lang
                            ? "border-accent bg-bg-secondary"
                            : "border-border/50 hover:border-border"
                        }`}
                      >
                        <span className="text-2xl" aria-hidden="true">
                          {LANGUAGE_NAMES[lang].flag}
                        </span>
                        <span className="text-sm font-medium text-white" lang={lang}>
                          {LANGUAGE_NAMES[lang].name}
                        </span>
                        {locale === lang && (
                          <Check size={16} className="absolute top-2 right-2 text-accent" />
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
                  <p className="text-sm text-text-muted mb-3">{t("onboarding.country_hint")}</p>
                  <CountryPicker value={country} onChange={setCountry} language={locale} />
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
                  <DiceBearAvatar
                    style={avatarStyle}
                    seed={avatarSeed}
                    size={80}
                    className="h-20 w-20 bg-bg-tertiary"
                  />
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {AVATAR_STYLES.map((style) => (
                      <button
                        key={style}
                        type="button"
                        aria-pressed={avatarStyle === style}
                        onClick={() => setAvatarStyle(style)}
                        className={cn(
                          "rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                          avatarStyle === style
                            ? "bg-accent text-white"
                            : "bg-white/5 text-text-muted hover:text-text-primary",
                        )}
                      >
                        {style}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setAvatarSeed(randomSeed())}
                      aria-label={t("admin.randomize_avatar")}
                      className="flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 text-xs text-text-muted transition-colors hover:text-text-primary cursor-pointer"
                    >
                      <Shuffle size={12} />
                      {t("admin.randomize_avatar")}
                    </button>
                  </div>
                </div>

                <div className="text-center">
                  <h1 className="text-2xl font-semibold text-white">
                    {t("onboarding.create_profile")}
                  </h1>
                  <p className="text-sm text-text-muted mt-1">{t("onboarding.profile_subtitle")}</p>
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
                      aria-label={t("onboarding.pin_toggle")}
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
                        onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      />
                    </div>
                  )}
                </div>

                <Button
                  size="xl"
                  className="w-full"
                  onClick={goNext}
                  disabled={!profileName.trim() || (pinEnabled && pin.length !== 4)}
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
                  if (connectionStatus === "success") goToCategories();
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
                  autoFocus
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
                  onClick={() => void handleTestConnection()}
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
                  {connectionStatus === "idle" && t("onboarding.test_connection")}
                </Button>
                {connectionError && (
                  <p role="alert" className="text-xs text-accent">
                    {connectionError}
                  </p>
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
                    <p className="text-sm text-text-muted">{t("onboarding.loading_categories")}</p>
                  </div>
                )}

                {categoriesError && (
                  <div role="alert" className="flex flex-col items-center gap-4 py-16">
                    <XCircle size={40} className="text-text-muted" />
                    <p className="text-white">{t("onboarding.categories_error")}</p>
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
                      <Button onClick={() => void loadCategories()} autoFocus>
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
                      onClick={() => void startSync()}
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
            background: "radial-gradient(ellipse at center, rgba(255,255,255,0.02) 0%, #000 70%)",
          }}
        >
          {!syncError ? (
            <div className="flex flex-col items-center gap-6" aria-live="polite">
              {!syncDone ? (
                <>
                  <CircularProgress percentage={syncPercentage} />
                  <div className="text-center">
                    <p className="text-white text-lg">{t("onboarding.preparing")}</p>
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
                  <p className="text-2xl font-semibold text-white">{t("onboarding.ready")}</p>
                  <p className="text-sm text-text-muted font-mono">
                    {t("onboarding.channels_loaded", {
                      count: syncCounts.live,
                    })}{" "}
                    · {t("onboarding.movies_loaded", { count: syncCounts.vod })} ·{" "}
                    {t("onboarding.series_loaded", {
                      count: syncCounts.series,
                    })}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div role="alert" className="flex flex-col items-center gap-4">
              <XCircle size={48} className="text-text-muted" />
              <p className="text-white text-lg">{t("sync.error")}</p>
              <p className="text-xs text-accent max-w-md text-center font-mono">{syncError}</p>
              <Button onClick={() => void startSync()} autoFocus>
                {t("common.retry")}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
