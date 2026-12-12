import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, Link } from '@tanstack/react-router';
import { getVersion } from '@tauri-apps/api/app';
import { invoke } from '@tauri-apps/api/core';
import { appDataDir } from '@tauri-apps/api/path';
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
  Download,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { SUPPORTED_LOCALES } from '@/i18n';
import { toError } from '@/shared/api/guards';
import { invalidateCatalog, invalidateTmdb } from '@/shared/api/invalidate';
import { leaveProfile, syncActiveProfile } from '@/shared/api/profiles';
import { queryKeys } from '@/shared/api/queryKeys';
import { Button } from '@/shared/components/Button';
import { Input } from '@/shared/components/Input';
import { Modal } from '@/shared/components/Modal';
import { ACCENT_COLORS, DEFAULT_ACCENT } from '@/shared/constants/accentColors';
import { useProfileStore } from '@/shared/stores/profileStore';
import type { Profile } from '@/shared/types/profile';
import { formatBytes } from '@/shared/utils/format';

import { UpdatesSettings } from '../components/UpdatesSettings';

const STORAGE_KEY = ['settings', 'storage'] as const;
const ABOUT_KEY = ['settings', 'about'] as const;

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const activeProfile = useProfileStore((s) => s.activeProfile);

  const settingsQuery = useQuery({
    queryKey: queryKeys.settings.app(),
    queryFn: () => invoke<Record<string, string>>('get_app_settings'),
  });
  const storageQuery = useQuery({
    queryKey: STORAGE_KEY,
    queryFn: () => invoke<{ db_size_bytes: number }>('get_storage_info'),
    staleTime: 0,
  });
  const hasKeyQuery = useQuery({
    queryKey: queryKeys.settings.hasTmdbKey(),
    queryFn: () => invoke<boolean>('has_tmdb_api_key'),
  });
  const aboutQuery = useQuery({
    queryKey: ABOUT_KEY,
    queryFn: async () => ({ version: await getVersion(), dataDir: await appDataDir() }),
    staleTime: Infinity,
  });

  const locale = i18n.language;
  const country = settingsQuery.data?.country || 'FR';
  const hasKey = hasKeyQuery.data ?? false;

  // TMDB: the stored key never comes back to the UI; typing a new one replaces it.
  const [apiKey, setApiKey] = useState('');
  const [editingKey, setEditingKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  // Modals
  const [showClearModal, setShowClearModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLanguageChange = async (newLocale: string) => {
    setError(null);
    await i18n.changeLanguage(newLocale);
    try {
      await invoke('save_app_settings', { settings: { locale: newLocale } });
      queryClient.setQueryData<Record<string, string>>(queryKeys.settings.app(), (old) => ({
        ...old,
        locale: newLocale,
      }));
    } catch (e) {
      setError(toError(e).message);
    }
  };

  const handleTestKey = async () => {
    if (!apiKey.trim()) return;
    setTesting(true);
    setTestResult(null);
    try {
      const result = await invoke<boolean>('test_tmdb_api_key', {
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
    setError(null);
    try {
      await invoke('save_tmdb_api_key', { apiKey: apiKey.trim() });
      await invalidateTmdb(queryClient);
      setApiKey('');
      setEditingKey(false);
    } catch (e) {
      setError(toError(e).message);
    } finally {
      setSaving(false);
    }
  };

  const handleAccentChange = async (accentColor: string) => {
    if (!activeProfile) return;
    setError(null);
    try {
      await invoke<Profile>('update_profile', { id: activeProfile.id, accentColor });
      await syncActiveProfile(queryClient, { force: true });
    } catch (e) {
      setError(toError(e).message);
    }
  };

  const handleClearSyncData = async () => {
    setClearing(true);
    setError(null);
    try {
      await invoke('clear_sync_data');
      await Promise.all([invalidateCatalog(queryClient), queryClient.invalidateQueries({ queryKey: STORAGE_KEY })]);
      setShowClearModal(false);
    } catch (e) {
      setShowClearModal(false);
      setError(toError(e).message);
    } finally {
      setClearing(false);
    }
  };

  const handleResetApp = async () => {
    setResetting(true);
    try {
      await invoke('reset_app');
      leaveProfile(queryClient);
      localStorage.clear();
      void navigate({ to: '/setup' });
    } catch (e) {
      setResetting(false);
      setShowResetModal(false);
      setError(toError(e).message);
    }
  };

  return (
    <div className="mx-auto max-w-[44rem] px-6 pt-4 pb-12">
      {/* Header */}
      <div className="mb-8 flex items-center gap-4">
        <Link
          to="/admin"
          aria-label={t('common.back')}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-text-muted transition-colors hover:bg-surface-hover hover:text-text-primary"
        >
          <ChevronLeft size={18} />
        </Link>
        <h1 className="text-2xl font-bold text-text-primary">{t('nav.settings')}</h1>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-center gap-3 rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
        >
          <AlertTriangle size={16} className="shrink-0" />
          <span className="flex-1">{error}</span>
        </div>
      )}

      <div className="space-y-8">
        {/* Langue & Région */}
        <section>
          <div className="mb-4 flex items-center gap-2">
            <Globe size={16} className="text-text-muted" />
            <h2 className="text-xs font-semibold tracking-wider text-text-muted uppercase">
              {t('settings.language_region')}
            </h2>
          </div>
          <div className="overflow-hidden rounded-xl border border-border bg-bg-secondary">
            {/* Language */}
            <div className="flex items-center justify-between border-b border-border/50 px-4 py-3.5">
              <div>
                <p className="text-sm font-medium text-text-primary">{t('settings.language')}</p>
                <p className="text-xs text-text-muted">{t('settings.language_desc')}</p>
              </div>
              <div
                role="radiogroup"
                aria-label={t('settings.language')}
                className="flex gap-1 rounded-lg bg-bg-tertiary p-0.5"
              >
                {SUPPORTED_LOCALES.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    role="radio"
                    aria-checked={locale === lang}
                    data-autofocus={locale === lang || undefined}
                    onClick={() => void handleLanguageChange(lang)}
                    className={`cursor-pointer rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                      locale === lang ? 'bg-accent text-white' : 'text-text-muted hover:text-text-primary'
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
                <p className="text-sm font-medium text-text-primary">{t('settings.country')}</p>
                <p className="text-xs text-text-muted">{t('settings.country_desc')}</p>
              </div>
              <span className="text-sm text-text-secondary">{country}</span>
            </div>
          </div>
        </section>

        {/* Apparence */}
        <section>
          <div className="mb-4 flex items-center gap-2">
            <Palette size={16} className="text-text-muted" />
            <h2 className="text-xs font-semibold tracking-wider text-text-muted uppercase">
              {t('settings.appearance')}
            </h2>
          </div>
          <div className="overflow-hidden rounded-xl border border-border bg-bg-secondary">
            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <p className="text-sm font-medium text-text-primary">{t('settings.accent_color')}</p>
                <p className="text-xs text-text-muted">{t('settings.accent_color_desc')}</p>
              </div>
              <div className="flex gap-1.5">
                {ACCENT_COLORS.map((color) => (
                  <button
                    key={color.name}
                    type="button"
                    aria-label={color.name}
                    aria-pressed={(activeProfile?.accent_color ?? DEFAULT_ACCENT) === color.value}
                    onClick={() => void handleAccentChange(color.value)}
                    className={`h-6 w-6 cursor-pointer rounded-full transition-all duration-150 ${
                      (activeProfile?.accent_color ?? DEFAULT_ACCENT) === color.value
                        ? 'scale-110 ring-2 ring-white'
                        : 'opacity-60 hover:scale-105 hover:opacity-100'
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
          <div className="mb-4 flex items-center gap-2">
            <Database size={16} className="text-text-muted" />
            <h2 className="text-xs font-semibold tracking-wider text-text-muted uppercase">{t('settings.storage')}</h2>
          </div>
          <div className="overflow-hidden rounded-xl border border-border bg-bg-secondary">
            {/* DB size */}
            <div className="flex items-center justify-between border-b border-border/50 px-4 py-3.5">
              <div>
                <p className="text-sm font-medium text-text-primary">{t('settings.database')}</p>
                <p className="text-xs text-text-muted">{t('settings.database_desc')}</p>
              </div>
              <span className="text-sm text-text-secondary">
                {storageQuery.data ? formatBytes(storageQuery.data.db_size_bytes, locale) : '—'}
              </span>
            </div>
            {/* TMDB API Key */}
            <div className="px-4 py-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Key size={16} className="text-text-muted" />
                  <div>
                    <p className="text-sm font-medium text-text-primary">{t('settings.tmdb_key')}</p>
                    <p className="text-xs text-text-muted">{t('admin.tmdb_description')}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {hasKey && !editingKey && <span className="text-xs text-success">● {t('settings.configured')}</span>}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditingKey(!editingKey);
                      setApiKey('');
                      setTestResult(null);
                    }}
                  >
                    {editingKey ? t('common.cancel') : t('common.edit')}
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
                    placeholder={t('admin.tmdb_placeholder')}
                    aria-label={t('settings.tmdb_key')}
                    autoFocus
                  />
                  <div className="flex items-center gap-3">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleTestKey()}
                      disabled={!apiKey.trim() || testing}
                    >
                      {testing ? <Loader2 size={14} className="mr-1.5 animate-spin" /> : null}
                      {t('setup.test_connection')}
                    </Button>
                    <Button size="sm" onClick={() => void handleSaveKey()} disabled={!apiKey.trim() || saving}>
                      {t('common.save')}
                    </Button>
                    {testResult === true && (
                      <span className="flex items-center gap-1 text-xs text-success">
                        <CheckCircle size={14} />
                        {t('setup.connection_success')}
                      </span>
                    )}
                    {testResult === false && (
                      <span className="flex items-center gap-1 text-xs text-error">
                        <XCircle size={14} />
                        {t('setup.connection_failed')}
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
          <div className="mb-4 flex items-center gap-2">
            <AlertTriangle size={16} className="text-text-muted" />
            <h2 className="text-xs font-semibold tracking-wider text-text-muted uppercase">
              {t('settings.danger_zone')}
            </h2>
          </div>
          <div className="overflow-hidden rounded-xl border border-accent/15 bg-bg-secondary">
            {/* Clear cache */}
            <div className="flex items-center justify-between border-b border-border/50 px-4 py-3.5">
              <div>
                <p className="text-sm font-medium text-text-primary">{t('settings.clear_cache')}</p>
                <p className="text-xs text-text-muted">{t('settings.clear_cache_desc')}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setShowClearModal(true)}>
                <Trash2 size={14} className="mr-1.5" />
                {t('settings.clear')}
              </Button>
            </div>
            {/* Reset */}
            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <p className="text-sm font-medium text-text-primary">{t('settings.reset_app')}</p>
                <p className="text-xs text-text-muted">{t('settings.reset_app_desc')}</p>
              </div>
              <Button variant="danger" size="sm" onClick={() => setShowResetModal(true)}>
                <RotateCcw size={14} className="mr-1.5" />
                {t('settings.reset')}
              </Button>
            </div>
          </div>
        </section>

        {/* Updates */}
        <section>
          <div className="mb-4 flex items-center gap-2">
            <Download size={16} className="text-text-muted" />
            <h2 className="text-xs font-semibold tracking-wider text-text-muted uppercase">{t('update.section')}</h2>
          </div>
          <UpdatesSettings />
        </section>

        {/* About */}
        <section>
          <div className="mb-4 flex items-center gap-2">
            <Info size={16} className="text-text-muted" />
            <h2 className="text-xs font-semibold tracking-wider text-text-muted uppercase">{t('settings.about')}</h2>
          </div>
          <div className="overflow-hidden rounded-xl border border-border bg-bg-secondary">
            <div className="flex items-center justify-between border-b border-border/50 px-4 py-3.5">
              <span className="text-sm text-text-primary">{t('settings.version')}</span>
              <span className="text-sm text-text-secondary">{aboutQuery.data?.version}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3.5">
              <span className="text-sm text-text-primary">{t('settings.data_dir')}</span>
              <span
                className="max-w-[20rem] truncate font-mono text-xs text-text-muted"
                title={aboutQuery.data?.dataDir}
              >
                {aboutQuery.data?.dataDir}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Clear cache modal */}
      <Modal
        open={showClearModal}
        onClose={() => setShowClearModal(false)}
        title={t('settings.clear_cache')}
        actions={
          <>
            <Button variant="secondary" onClick={() => setShowClearModal(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={() => void handleClearSyncData()} disabled={clearing}>
              {clearing ? <Loader2 size={16} className="mr-2 animate-spin" /> : null}
              {t('settings.clear')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">{t('settings.clear_cache_confirm')}</p>
      </Modal>

      {/* Reset app modal */}
      <Modal
        open={showResetModal}
        onClose={() => setShowResetModal(false)}
        title={t('settings.reset_app')}
        actions={
          <>
            <Button variant="secondary" onClick={() => setShowResetModal(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={() => void handleResetApp()} disabled={resetting}>
              {resetting ? <Loader2 size={16} className="mr-2 animate-spin" /> : null}
              {t('settings.reset')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">{t('settings.reset_app_confirm')}</p>
      </Modal>
    </div>
  );
}
