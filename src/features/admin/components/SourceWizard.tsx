import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import { invoke } from "@tauri-apps/api/core";
import { Check, X, RefreshCw } from "lucide-react";
import { Button } from "../../../shared/components/Button";
import { Input } from "../../../shared/components/Input";
import { StepIndicator } from "../../../shared/components/StepIndicator";
import { CategorySelector } from "../../../shared/components/CategorySelector";
import { SyncModal } from "../../../shared/components/SyncModal";
import type { Source } from "../../../shared/types/profile";

interface SourceWizardProps {
  source?: Source;
  onComplete: () => void;
  onCancel: () => void;
}

interface SourceFormData {
  name: string;
  url: string;
  username: string;
  password: string;
}

interface XtreamCategory {
  category_id: string;
  category_name: string;
  parent_id: number;
}

interface CategoriesData {
  live: XtreamCategory[];
  vod: XtreamCategory[];
  series: XtreamCategory[];
}

type ConnectionStatus = "idle" | "testing" | "success" | "error";

const STEP_LABELS = ["wizard.step_connection", "wizard.step_categories", "wizard.step_summary"];

export function SourceWizard({ source, onComplete, onCancel }: SourceWizardProps) {
  const { t } = useTranslation();
  const isEdit = !!source;
  const [step, setStep] = useState(0);

  // Step 1: Connection
  const { register, handleSubmit, getValues, formState: { errors } } = useForm<SourceFormData>({
    defaultValues: source
      ? { name: source.name, url: source.url, username: source.username, password: "" }
      : { name: "", url: "", username: "", password: "" },
  });
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("idle");
  const [connectionInfo, setConnectionInfo] = useState<string>("");

  // Step 2: Categories
  const [categories, setCategories] = useState<CategoriesData>({ live: [], vod: [], series: [] });
  const [selectedCategories, setSelectedCategories] = useState<{ live: string[]; vod: string[]; series: string[] }>({
    live: [], vod: [], series: [],
  });
  const [initialSelected, setInitialSelected] = useState<{ live: string[]; vod: string[]; series: string[] }>({
    live: [], vod: [], series: [],
  });
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [country, setCountry] = useState("FR");

  // Step 3: Summary + sync
  const [saving, setSaving] = useState(false);
  const [showSync, setShowSync] = useState(false);
  const [savedSourceId, setSavedSourceId] = useState<number | null>(null);

  useEffect(() => {
    // Load country from settings
    invoke<Record<string, string>>("get_app_settings").then((settings) => {
      if (settings.country) setCountry(settings.country);
    });
  }, []);

  const handleTestConnection = async () => {
    const values = getValues();
    if (!values.url || !values.username || (!values.password && !isEdit)) return;

    setConnectionStatus("testing");
    try {
      const result = await invoke<Record<string, unknown>>("test_source_connection", {
        url: values.url,
        username: values.username,
        password: values.password || "placeholder",
      });
      setConnectionStatus("success");
      // Extract info from auth response
      const info = result as Record<string, unknown>;
      const userInfo = info.user_info as Record<string, unknown> | undefined;
      if (userInfo) {
        const activeCons = userInfo.active_cons ?? "?";
        const maxCons = userInfo.max_connections ?? "?";
        setConnectionInfo(`${activeCons}/${maxCons} ${t("wizard.connections")}`);
      }
    } catch {
      setConnectionStatus("error");
      setConnectionInfo("");
    }
  };

  const handleNextFromStep1 = handleSubmit(async () => {
    // Fetch categories
    setLoadingCategories(true);
    try {
      const values = getValues();
      const cats = await invoke<{ live: XtreamCategory[]; vod: XtreamCategory[]; series: XtreamCategory[] }>(
        "fetch_categories_only",
        { url: values.url, username: values.username, password: values.password || "placeholder" }
      );
      setCategories(cats);

      // If editing, load existing active categories
      if (isEdit && source) {
        const [live, vod, series] = await Promise.all([
          invoke<string[]>("get_active_categories", { sourceId: source.id, categoryType: "live" }),
          invoke<string[]>("get_active_categories", { sourceId: source.id, categoryType: "vod" }),
          invoke<string[]>("get_active_categories", { sourceId: source.id, categoryType: "series" }),
        ]);
        const loaded = { live, vod, series };
        setSelectedCategories(loaded);
        setInitialSelected(loaded);
      }

      setStep(1);
    } catch {
      // If category fetch fails, show error
      setConnectionStatus("error");
      setConnectionInfo(t("wizard.categories_fetch_error"));
    } finally {
      setLoadingCategories(false);
    }
  });

  const handleNextFromStep2 = () => {
    setStep(2);
  };

  const categoriesChanged = (): boolean => {
    if (!isEdit) return true; // Always "changed" for new sources
    return (
      JSON.stringify(selectedCategories.live.sort()) !== JSON.stringify(initialSelected.live.sort()) ||
      JSON.stringify(selectedCategories.vod.sort()) !== JSON.stringify(initialSelected.vod.sort()) ||
      JSON.stringify(selectedCategories.series.sort()) !== JSON.stringify(initialSelected.series.sort())
    );
  };

  const handleSave = async (syncAfter: boolean) => {
    setSaving(true);
    try {
      const values = getValues();
      let sourceId: number;

      if (isEdit && source) {
        await invoke("update_source", {
          id: source.id,
          name: values.name,
          url: values.url,
          username: values.username,
          ...(values.password ? { password: values.password } : {}),
        });
        sourceId = source.id;
      } else {
        const created = await invoke<Source>("create_source", {
          name: values.name,
          url: values.url,
          username: values.username,
          password: values.password,
        });
        sourceId = created.id;
      }

      // Save active categories
      await Promise.all([
        invoke("set_active_categories", { sourceId, categoryType: "live", categoryIds: selectedCategories.live }),
        invoke("set_active_categories", { sourceId, categoryType: "vod", categoryIds: selectedCategories.vod }),
        invoke("set_active_categories", { sourceId, categoryType: "series", categoryIds: selectedCategories.series }),
      ]);

      if (syncAfter) {
        setSavedSourceId(sourceId);
        setShowSync(true);
      } else {
        onComplete();
      }
    } catch {
      // Handle error silently or show toast
    } finally {
      setSaving(false);
    }
  };

  if (showSync && savedSourceId) {
    return (
      <SyncModal
        sourceId={savedSourceId}
        useActiveSync
        onComplete={onComplete}
        onCancel={onComplete}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="bg-bg-secondary border border-border rounded-2xl shadow-2xl max-w-2xl w-full mx-4 max-h-[90vh] flex flex-col">
        {/* Header with steps */}
        <div className="px-8 pt-8 pb-4">
          <h2 className="text-xl font-bold text-text-primary text-center mb-6">
            {isEdit ? t("admin.edit_source") : t("admin.add_source")}
          </h2>
          <StepIndicator
            totalSteps={STEP_LABELS.length}
            currentStep={step}
            labels={STEP_LABELS.map((key) => t(key))}
          />
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-8 pb-8">
          {/* Step 1: Connection */}
          {step === 0 && (
            <div className="max-w-md mx-auto space-y-4 pt-6">
              <Input
                label={t("admin.source_name")}
                {...register("name", { required: true })}
                error={errors.name ? t("common.error") : undefined}
              />
              <Input
                label={t("admin.source_url")}
                {...register("url", { required: true })}
                error={errors.url ? t("common.error") : undefined}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label={t("admin.source_username")}
                  {...register("username", { required: true })}
                  error={errors.username ? t("common.error") : undefined}
                />
                <Input
                  label={t("admin.source_password")}
                  type="password"
                  placeholder={isEdit ? t("admin.source_password_keep") : undefined}
                  {...register("password", { required: !isEdit })}
                  error={errors.password ? t("common.error") : undefined}
                />
              </div>

              {/* Connection test result */}
              {connectionStatus === "success" && (
                <div className="flex items-center gap-2 px-3 py-2.5 bg-green-500/10 border border-green-500/30 rounded-lg">
                  <Check size={16} className="text-green-500 shrink-0" />
                  <span className="text-sm text-green-500">
                    {t("admin.connection_success")}
                    {connectionInfo && ` — ${connectionInfo}`}
                  </span>
                </div>
              )}
              {connectionStatus === "error" && (
                <div className="flex items-center gap-2 px-3 py-2.5 bg-red-500/10 border border-red-500/30 rounded-lg">
                  <X size={16} className="text-red-500 shrink-0" />
                  <span className="text-sm text-red-500">
                    {t("admin.connection_failed")}
                    {connectionInfo && ` — ${connectionInfo}`}
                  </span>
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-between pt-4">
                <Button variant="ghost" onClick={onCancel}>
                  {t("common.cancel")}
                </Button>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    onClick={handleTestConnection}
                    disabled={connectionStatus === "testing"}
                    isLoading={connectionStatus === "testing"}
                  >
                    {t("admin.test_connection")}
                  </Button>
                  <Button
                    onClick={handleNextFromStep1}
                    isLoading={loadingCategories}
                  >
                    {t("setup.next")} →
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Categories */}
          {step === 1 && (
            <div className="pt-4">
              <p className="text-sm text-text-muted mb-4">
                {t("wizard.categories_hint")}
              </p>
              <CategorySelector
                categories={categories}
                country={country}
                selectedCategories={selectedCategories}
                onChange={setSelectedCategories}
              />
              <div className="flex justify-between pt-6">
                <Button variant="ghost" onClick={() => setStep(0)}>
                  ← {t("setup.back")}
                </Button>
                <Button onClick={handleNextFromStep2}>
                  {t("setup.next")} →
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Summary */}
          {step === 2 && (
            <div className="max-w-md mx-auto pt-6">
              <div className="text-center mb-6">
                <div className="text-4xl mb-3">✓</div>
                <h3 className="text-lg font-semibold text-text-primary mb-1">
                  {t("wizard.source_configured")}
                </h3>
                <p className="text-sm text-text-muted">
                  {t("wizard.summary_hint")}
                </p>
              </div>

              {/* Recap */}
              <div className="bg-bg-tertiary rounded-xl p-5 mb-6">
                <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                  <span className="text-text-muted">{t("admin.source_name")}</span>
                  <span className="text-text-primary">{getValues().name}</span>
                  <span className="text-text-muted">{t("admin.source_url")}</span>
                  <span className="text-text-primary truncate">{getValues().url}</span>
                  <span className="text-text-muted">Live</span>
                  <span className="text-text-primary">
                    {selectedCategories.live.length} {t("wizard.active_categories")}
                  </span>
                  <span className="text-text-muted">{t("onboarding.tab_vod")}</span>
                  <span className="text-text-primary">
                    {selectedCategories.vod.length} {t("wizard.active_categories")}
                  </span>
                  <span className="text-text-muted">{t("onboarding.tab_series")}</span>
                  <span className="text-text-primary">
                    {selectedCategories.series.length} {t("wizard.active_categories")}
                  </span>
                </div>
              </div>

              {/* Categories changed warning */}
              {isEdit && categoriesChanged() && (
                <div className="flex items-start gap-2 px-3 py-2.5 bg-accent/10 border border-accent/30 rounded-lg mb-6">
                  <RefreshCw size={16} className="text-accent shrink-0 mt-0.5" />
                  <span className="text-sm text-accent">
                    {t("wizard.categories_changed")}
                  </span>
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-between">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  ← {t("setup.back")}
                </Button>
                <div className="flex gap-2">
                  {categoriesChanged() && (
                    <Button
                      variant="secondary"
                      onClick={() => handleSave(false)}
                      disabled={saving}
                    >
                      {t("wizard.save_no_sync")}
                    </Button>
                  )}
                  <Button
                    onClick={() => handleSave(categoriesChanged())}
                    disabled={saving}
                    isLoading={saving}
                  >
                    {categoriesChanged()
                      ? t("wizard.save_and_sync")
                      : t("common.save")}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
