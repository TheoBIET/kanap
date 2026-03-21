import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, Link } from "@tanstack/react-router";
import { invoke } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";
import { appDataDir } from "@tauri-apps/api/path";
import {
  ChevronLeft,
  Globe,
  Palette,
  Database,
  AlertTriangle,
  Info,
  Key,
  CheckCircle,
  XCircle,
  Loader2,
  Trash2,
  RotateCcw,
} from "lucide-react";
import { Button } from "../../../shared/components/Button";
import { Input } from "../../../shared/components/Input";
import { Modal } from "../../../shared/components/Modal";
import { ROUTES } from "../../../shared/constants/routes";
import { ACCENT_COLORS, DEFAULT_ACCENT } from "../../../shared/constants/accentColors";
import { useProfileStore } from "../../../shared/stores/profileStore";
import type { Profile } from "../../../shared/types/profile";

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 o";
  const k = 1024;
  const sizes = ["o", "Ko", "Mo", "Go"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const clearProfile = useProfileStore((s) => s.clearProfile);
  const activeProfile = useProfileStore((s) => s.activeProfile);
  const setActiveProfile = useProfileStore((s) => s.setActiveProfile);

  // Language & Region
  const [locale, setLocale] = useState("fr");
  const [country, setCountry] = useState("FR");

  // Storage
  const [dbSize, setDbSize] = useState(0);

  // TMDB
  const [apiKey, setApiKey] = useState("");
  const [hasKey, setHasKey] = useState(false);
  const [editingKey, setEditingKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  // Modals
  const [showClearModal, setShowClearModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [resetting, setResetting] = useState(false);

  // About
  const [version, setVersion] = useState("");
  const [dataDir, setDataDir] = useState("");

  useEffect(() => {
    // Load settings
    invoke<Record<string, string>>("get_app_settings").then((settings) => {
      if (settings.locale) setLocale(settings.locale);
      if (settings.country) setCountry(settings.country);
    });

    // Load storage info
    invoke<{ db_size_bytes: number }>("get_storage_info").then((info) => {
      setDbSize(info.db_size_bytes);
    });

    // Load TMDB key
    invoke<string | null>("get_tmdb_api_key").then((key) => {
      if (key) {
        setHasKey(true);
        setApiKey(key);
      }
    });

    // Load about info
    getVersion().then(setVersion);
    appDataDir().then(setDataDir);
  }, []);

  const handleLanguageChange = async (newLocale: string) => {
    setLocale(newLocale);
    i18n.changeLanguage(newLocale);
    await invoke("save_app_settings", {
      settings: { locale: newLocale },
    });
  };

  const handleTestKey = async () => {
    if (!apiKey.trim()) return;
    setTesting(true);
    setTestResult(null);
    try {
      const result = await invoke<boolean>("test_tmdb_api_key", {
        apiKey: apiKey.trim(),
      });
      setTestResult(result);
    } catch {
      setTestResult(false);
    } finally {
      setTesting(false);
    }
  };

  const handleSaveKey = async () => {
    if (!apiKey.trim()) return;
    setSaving(true);
    try {
      await invoke("save_tmdb_api_key", { apiKey: apiKey.trim() });
      setHasKey(true);
      setEditingKey(false);
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  };

  const handleClearSyncData = async () => {
    setClearing(true);
    try {
      await invoke("clear_sync_data");
      // Refresh storage info
      const info = await invoke<{ db_size_bytes: number }>("get_storage_info");
      setDbSize(info.db_size_bytes);
      setShowClearModal(false);
    } catch {
      // ignore
    } finally {
      setClearing(false);
    }
  };

  const handleResetApp = async () => {
    setResetting(true);
    try {
      await invoke("reset_app");
      clearProfile();
      localStorage.clear();
      navigate({ to: ROUTES.SETUP });
    } catch {
      setResetting(false);
    }
  };

  return (
    <div className="p-8 max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link
          to={ROUTES.ADMIN}
          className="flex items-center justify-center w-9 h-9 rounded-lg border border-border text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors"
        >
          <ChevronLeft size={18} />
        </Link>
        <h1 className="text-2xl font-bold text-text-primary">
          {t("nav.settings")}
        </h1>
      </div>

      <div className="space-y-8">
        {/* Langue & Région */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Globe size={16} className="text-text-muted" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              {t("settings.language_region")}
            </h2>
          </div>
          <div className="bg-bg-secondary rounded-xl border border-border overflow-hidden">
            {/* Language */}
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-border/50">
              <div>
                <p className="text-sm font-medium text-text-primary">
                  {t("settings.language")}
                </p>
                <p className="text-xs text-text-muted">
                  {t("settings.language_desc")}
                </p>
              </div>
              <div className="flex gap-1 bg-bg-tertiary rounded-lg p-0.5">
                {["fr", "en"].map((lang) => (
                  <button
                    key={lang}
                    onClick={() => handleLanguageChange(lang)}
                    className={`px-3.5 py-1.5 rounded-md text-sm font-medium transition-colors ${
                      locale === lang
                        ? "bg-accent text-white"
                        : "text-text-muted hover:text-text-primary"
                    }`}
                  >
                    {lang.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            {/* Country */}
            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <p className="text-sm font-medium text-text-primary">
                  {t("settings.country")}
                </p>
                <p className="text-xs text-text-muted">
                  {t("settings.country_desc")}
                </p>
              </div>
              <span className="text-sm text-text-secondary">{country}</span>
            </div>
          </div>
        </section>

        {/* Apparence */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Palette size={16} className="text-text-muted" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              {t("settings.appearance")}
            </h2>
          </div>
          <div className="bg-bg-secondary rounded-xl border border-border overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <p className="text-sm font-medium text-text-primary">
                  {t("settings.accent_color")}
                </p>
                <p className="text-xs text-text-muted">
                  {t("settings.accent_color_desc")}
                </p>
              </div>
              <div className="flex gap-1.5">
                {ACCENT_COLORS.map((color) => (
                  <button
                    key={color.name}
                    onClick={async () => {
                      if (!activeProfile) return;
                      try {
                        await invoke<Profile>("update_profile", {
                          id: activeProfile.id,
                          accentColor: color.value,
                        });
                        setActiveProfile({
                          ...activeProfile,
                          accent_color: color.value,
                        });
                      } catch {
                        // keep current color
                      }
                    }}
                    className={`w-6 h-6 rounded-full transition-all duration-150 cursor-pointer ${
                      (activeProfile?.accent_color ?? DEFAULT_ACCENT) === color.value
                        ? "ring-2 ring-white scale-110"
                        : "opacity-60 hover:opacity-100 hover:scale-105"
                    }`}
                    style={{ backgroundColor: color.value }}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Stockage & Cache */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Database size={16} className="text-text-muted" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              {t("settings.storage")}
            </h2>
          </div>
          <div className="bg-bg-secondary rounded-xl border border-border overflow-hidden">
            {/* DB size */}
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-border/50">
              <div>
                <p className="text-sm font-medium text-text-primary">
                  {t("settings.database")}
                </p>
                <p className="text-xs text-text-muted">
                  {t("settings.database_desc")}
                </p>
              </div>
              <span className="text-sm text-text-secondary">
                {formatBytes(dbSize)}
              </span>
            </div>
            {/* TMDB API Key */}
            <div className="px-4 py-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Key size={16} className="text-text-muted" />
                  <div>
                    <p className="text-sm font-medium text-text-primary">
                      {t("settings.tmdb_key")}
                    </p>
                    <p className="text-xs text-text-muted">
                      {t("admin.tmdb_description")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {hasKey && !editingKey && (
                    <span className="text-xs text-success">
                      ● {t("settings.configured")}
                    </span>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingKey(!editingKey)}
                  >
                    {editingKey
                      ? t("common.cancel")
                      : t("common.edit")}
                  </Button>
                </div>
              </div>
              {editingKey && (
                <div className="mt-3 space-y-3">
                  <Input
                    type="password"
                    value={apiKey}
                    onChange={(e) => {
                      setApiKey(e.target.value);
                      setTestResult(null);
                    }}
                    placeholder={t("admin.tmdb_placeholder")}
                  />
                  <div className="flex items-center gap-3">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleTestKey}
                      disabled={!apiKey.trim() || testing}
                    >
                      {testing ? (
                        <Loader2 size={14} className="mr-1.5 animate-spin" />
                      ) : null}
                      {t("setup.test_connection")}
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleSaveKey}
                      disabled={!apiKey.trim() || saving}
                    >
                      {t("common.save")}
                    </Button>
                    {testResult === true && (
                      <span className="flex items-center gap-1 text-xs text-success">
                        <CheckCircle size={14} />
                        {t("setup.connection_success")}
                      </span>
                    )}
                    {testResult === false && (
                      <span className="flex items-center gap-1 text-xs text-error">
                        <XCircle size={14} />
                        {t("setup.connection_failed")}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Zone de danger */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle size={16} className="text-text-muted" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              {t("settings.danger_zone")}
            </h2>
          </div>
          <div className="bg-bg-secondary rounded-xl border border-accent/15 overflow-hidden">
            {/* Clear cache */}
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-border/50">
              <div>
                <p className="text-sm font-medium text-text-primary">
                  {t("settings.clear_cache")}
                </p>
                <p className="text-xs text-text-muted">
                  {t("settings.clear_cache_desc")}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowClearModal(true)}
              >
                <Trash2 size={14} className="mr-1.5" />
                {t("settings.clear")}
              </Button>
            </div>
            {/* Reset */}
            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <p className="text-sm font-medium text-text-primary">
                  {t("settings.reset_app")}
                </p>
                <p className="text-xs text-text-muted">
                  {t("settings.reset_app_desc")}
                </p>
              </div>
              <Button
                variant="danger"
                size="sm"
                onClick={() => setShowResetModal(true)}
              >
                <RotateCcw size={14} className="mr-1.5" />
                {t("settings.reset")}
              </Button>
            </div>
          </div>
        </section>

        {/* À propos */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Info size={16} className="text-text-muted" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              {t("settings.about")}
            </h2>
          </div>
          <div className="bg-bg-secondary rounded-xl border border-border overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-border/50">
              <span className="text-sm text-text-primary">Version</span>
              <span className="text-sm text-text-secondary">{version}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3.5">
              <span className="text-sm text-text-primary">
                {t("settings.data_dir")}
              </span>
              <span className="text-xs text-text-muted font-mono max-w-[300px] truncate">
                {dataDir}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Clear cache modal */}
      <Modal
        open={showClearModal}
        onClose={() => setShowClearModal(false)}
        title={t("settings.clear_cache")}
        actions={
          <>
            <Button variant="secondary" onClick={() => setShowClearModal(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              onClick={handleClearSyncData}
              disabled={clearing}
            >
              {clearing ? (
                <Loader2 size={16} className="mr-2 animate-spin" />
              ) : null}
              {t("settings.clear")}
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          {t("settings.clear_cache_confirm")}
        </p>
      </Modal>

      {/* Reset app modal */}
      <Modal
        open={showResetModal}
        onClose={() => setShowResetModal(false)}
        title={t("settings.reset_app")}
        actions={
          <>
            <Button variant="secondary" onClick={() => setShowResetModal(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              onClick={handleResetApp}
              disabled={resetting}
            >
              {resetting ? (
                <Loader2 size={16} className="mr-2 animate-spin" />
              ) : null}
              {t("settings.reset")}
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          {t("settings.reset_app_confirm")}
        </p>
      </Modal>
    </div>
  );
}
