import { invoke } from '@tauri-apps/api/core';
import { Check, X, RefreshCw } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { toError } from '@/shared/api/guards';
import { Button } from '@/shared/components/Button';
import { CategorySelector } from '@/shared/components/CategorySelector';
import { Input } from '@/shared/components/Input';
import { StepIndicator } from '@/shared/components/StepIndicator';
import { SyncModal } from '@/shared/components/SyncModal';
import type { Source } from '@/shared/types/profile';

import { sameSelection, type CategorySelection } from '../utils/categorySelection';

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

const EMPTY_SELECTION: CategorySelection = { live: [], vod: [], series: [] };

type ConnectionStatus = 'idle' | 'testing' | 'success' | 'error';

const STEP_LABELS = ['wizard.step_connection', 'wizard.step_categories', 'wizard.step_summary'];

export function SourceWizard({ source, onComplete, onCancel }: SourceWizardProps) {
  const { t } = useTranslation();
  const isEdit = !!source;
  const [step, setStep] = useState(0);

  // Step 1: Connection
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<SourceFormData>({
    defaultValues: source
      ? { name: source.name, url: source.url, username: source.username, password: '' }
      : { name: '', url: '', username: '', password: '' },
  });
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('idle');
  const [connectionInfo, setConnectionInfo] = useState<string>('');

  // Step 2: Categories
  const [categories, setCategories] = useState<CategoriesData>({ live: [], vod: [], series: [] });
  const [selectedCategories, setSelectedCategories] = useState<CategorySelection>(EMPTY_SELECTION);
  const [initialSelected, setInitialSelected] = useState<CategorySelection>(EMPTY_SELECTION);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [country, setCountry] = useState('FR');

  // Step 3: Summary + sync
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showSync, setShowSync] = useState(false);
  const [savedSourceId, setSavedSourceId] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    invoke<Record<string, string>>('get_app_settings')
      .then((settings) => {
        if (settings.country) setCountry(settings.country);
      })
      .catch(() => undefined);
  }, []);

  // Escape closes the wizard (not while the sync modal has taken over).
  useEffect(() => {
    if (showSync) return;
    dialogRef.current?.querySelector<HTMLElement>('input')?.focus({ preventScroll: true });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onCancel, showSync]);

  /**
   * Editing with an empty password: use the stored one of this source, which
   * only makes sense for the stored server and account.
   */
  const storedPasswordSource = (values: SourceFormData) => (source && !values.password ? source : null);
  const credentialsChanged = (values: SourceFormData) =>
    !!source && (values.url.trim() !== source.url || values.username.trim() !== source.username);

  const handleTestConnection = async () => {
    const values = getValues();
    if (!values.url || !values.username || (!values.password && !isEdit)) return;
    if (storedPasswordSource(values) && credentialsChanged(values)) {
      setConnectionStatus('error');
      setConnectionInfo(t('wizard.password_required'));
      return;
    }

    setConnectionStatus('testing');
    setConnectionInfo('');
    try {
      const storedSource = storedPasswordSource(values);
      const result = storedSource
        ? await invoke<Record<string, unknown>>('test_saved_source', { sourceId: storedSource.id })
        : await invoke<Record<string, unknown>>('test_source_connection', {
            url: values.url,
            username: values.username,
            password: values.password,
          });
      setConnectionStatus('success');
      // Extract info from auth response
      const userInfo = result.user_info as Record<string, unknown> | undefined;
      if (userInfo) {
        const activeCons = userInfo.active_cons ?? '?';
        const maxCons = userInfo.max_connections ?? '?';
        setConnectionInfo(`${activeCons}/${maxCons} ${t('wizard.connections')}`);
      }
    } catch (error) {
      setConnectionStatus('error');
      setConnectionInfo(toError(error).message);
    }
  };

  const handleNextFromStep1 = handleSubmit(async (values) => {
    if (storedPasswordSource(values) && credentialsChanged(values)) {
      setConnectionStatus('error');
      setConnectionInfo(t('wizard.password_required'));
      return;
    }
    setLoadingCategories(true);
    try {
      const storedSource = storedPasswordSource(values);
      const cats = storedSource
        ? await invoke<CategoriesData>('fetch_saved_source_categories', { sourceId: storedSource.id })
        : await invoke<CategoriesData>('fetch_categories_only', {
            url: values.url,
            username: values.username,
            password: values.password,
          });
      setCategories(cats);

      // If editing, load existing active categories
      if (source) {
        const [live, vod, series] = await Promise.all([
          invoke<string[]>('get_active_categories', { sourceId: source.id, categoryType: 'live' }),
          invoke<string[]>('get_active_categories', { sourceId: source.id, categoryType: 'vod' }),
          invoke<string[]>('get_active_categories', {
            sourceId: source.id,
            categoryType: 'series',
          }),
        ]);
        const loaded = { live, vod, series };
        setSelectedCategories(loaded);
        setInitialSelected(loaded);
      }

      setStep(1);
    } catch (error) {
      setConnectionStatus('error');
      setConnectionInfo(`${t('wizard.categories_fetch_error')} (${toError(error).message})`);
    } finally {
      setLoadingCategories(false);
    }
  });

  const handleNextFromStep2 = () => {
    setStep(2);
  };

  // New sources always need a first sync.
  const categoriesChanged = !isEdit || !sameSelection(selectedCategories, initialSelected);

  const handleSave = async (syncAfter: boolean) => {
    setSaving(true);
    setSaveError(null);
    try {
      const values = getValues();
      let sourceId: number;

      if (source) {
        // An empty password keeps the stored one.
        await invoke('update_source', {
          id: source.id,
          name: values.name,
          url: values.url,
          username: values.username,
          password: values.password,
        });
        sourceId = source.id;
      } else {
        const created = await invoke<Source>('create_source', {
          name: values.name,
          url: values.url,
          username: values.username,
          password: values.password,
        });
        sourceId = created.id;
      }

      // Save active categories
      await Promise.all([
        invoke('set_active_categories', {
          sourceId,
          categoryType: 'live',
          categoryIds: selectedCategories.live,
        }),
        invoke('set_active_categories', {
          sourceId,
          categoryType: 'vod',
          categoryIds: selectedCategories.vod,
        }),
        invoke('set_active_categories', {
          sourceId,
          categoryType: 'series',
          categoryIds: selectedCategories.series,
        }),
      ]);

      if (syncAfter) {
        setSavedSourceId(sourceId);
        setShowSync(true);
      } else {
        onComplete();
      }
    } catch (error) {
      setSaveError(toError(error).message);
    } finally {
      setSaving(false);
    }
  };

  if (showSync && savedSourceId) {
    return <SyncModal sourceId={savedSourceId} useActiveSync onComplete={onComplete} onCancel={onComplete} />;
  }

  return (
    <div
      data-nav-scope
      role="dialog"
      aria-modal="true"
      aria-labelledby="source-wizard-title"
      className="fixed inset-0 z-50 flex animate-[fade-in_150ms_ease-out] items-center justify-center bg-black/80 backdrop-blur-sm"
    >
      <div
        ref={dialogRef}
        className="mx-4 flex max-h-[90vh] w-full max-w-[42rem] flex-col rounded-2xl border border-border bg-bg-secondary shadow-2xl"
      >
        {/* Header with steps */}
        <div className="px-8 pt-8 pb-4">
          <h2 id="source-wizard-title" className="mb-6 text-center text-xl font-bold text-text-primary">
            {isEdit ? t('admin.edit_source') : t('admin.add_source')}
          </h2>
          <StepIndicator totalSteps={STEP_LABELS.length} currentStep={step} labels={STEP_LABELS.map((key) => t(key))} />
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-8 pb-8">
          {/* Step 1: Connection */}
          {step === 0 && (
            <div className="mx-auto max-w-md space-y-4 pt-6">
              <Input
                label={t('admin.source_name')}
                {...register('name', { required: true })}
                error={errors.name ? t('common.error') : undefined}
              />
              <Input
                label={t('admin.source_url')}
                {...register('url', { required: true })}
                error={errors.url ? t('common.error') : undefined}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label={t('admin.source_username')}
                  {...register('username', { required: true })}
                  error={errors.username ? t('common.error') : undefined}
                />
                <Input
                  label={t('admin.source_password')}
                  type="password"
                  placeholder={isEdit ? t('admin.source_password_keep') : undefined}
                  {...register('password', { required: !isEdit })}
                  error={errors.password ? t('common.error') : undefined}
                />
              </div>

              {/* Connection test result */}
              {connectionStatus === 'success' && (
                <div className="flex items-center gap-2 rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-2.5">
                  <Check size={16} className="shrink-0 text-green-500" />
                  <span className="text-sm text-green-500">
                    {t('admin.connection_success')}
                    {connectionInfo && ` — ${connectionInfo}`}
                  </span>
                </div>
              )}
              {connectionStatus === 'error' && (
                <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5">
                  <X size={16} className="shrink-0 text-red-500" />
                  <span className="text-sm text-red-500">
                    {t('admin.connection_failed')}
                    {connectionInfo && ` — ${connectionInfo}`}
                  </span>
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-between pt-4">
                <Button variant="ghost" onClick={onCancel}>
                  {t('common.cancel')}
                </Button>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    onClick={handleTestConnection}
                    disabled={connectionStatus === 'testing'}
                    isLoading={connectionStatus === 'testing'}
                  >
                    {t('admin.test_connection')}
                  </Button>
                  <Button onClick={handleNextFromStep1} isLoading={loadingCategories}>
                    {t('setup.next')} →
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Categories */}
          {step === 1 && (
            <div className="pt-4">
              <p className="mb-4 text-sm text-text-muted">{t('wizard.categories_hint')}</p>
              <CategorySelector
                categories={categories}
                country={country}
                selectedCategories={selectedCategories}
                onChange={setSelectedCategories}
              />
              <div className="flex justify-between pt-6">
                <Button variant="ghost" onClick={() => setStep(0)}>
                  ← {t('setup.back')}
                </Button>
                <Button onClick={handleNextFromStep2}>{t('setup.next')} →</Button>
              </div>
            </div>
          )}

          {/* Step 3: Summary */}
          {step === 2 && (
            <div className="mx-auto max-w-md pt-6">
              <div className="mb-6 text-center">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-success/15">
                  <Check size={28} className="text-success" />
                </div>
                <h3 className="mb-1 text-lg font-semibold text-text-primary">{t('wizard.source_configured')}</h3>
                <p className="text-sm text-text-muted">{t('wizard.summary_hint')}</p>
              </div>

              {/* Recap */}
              <div className="mb-6 rounded-xl bg-bg-tertiary p-5">
                <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                  <span className="text-text-muted">{t('admin.source_name')}</span>
                  <span className="text-text-primary">{getValues().name}</span>
                  <span className="text-text-muted">{t('admin.source_url')}</span>
                  <span className="truncate text-text-primary">{getValues().url}</span>
                  <span className="text-text-muted">{t('onboarding.tab_live')}</span>
                  <span className="text-text-primary">
                    {selectedCategories.live.length} {t('wizard.active_categories')}
                  </span>
                  <span className="text-text-muted">{t('onboarding.tab_vod')}</span>
                  <span className="text-text-primary">
                    {selectedCategories.vod.length} {t('wizard.active_categories')}
                  </span>
                  <span className="text-text-muted">{t('onboarding.tab_series')}</span>
                  <span className="text-text-primary">
                    {selectedCategories.series.length} {t('wizard.active_categories')}
                  </span>
                </div>
              </div>

              {/* Categories changed warning */}
              {isEdit && categoriesChanged && (
                <div className="mb-6 flex items-start gap-2 rounded-lg border border-accent/30 bg-accent/10 px-3 py-2.5">
                  <RefreshCw size={16} className="mt-0.5 shrink-0 text-accent" />
                  <span className="text-sm text-accent">{t('wizard.categories_changed')}</span>
                </div>
              )}

              {saveError && (
                <p
                  role="alert"
                  className="mb-6 rounded-lg border border-error/30 bg-error/10 px-3 py-2.5 text-sm text-error"
                >
                  {t('wizard.save_failed')} — {saveError}
                </p>
              )}

              {/* Actions */}
              <div className="flex justify-between">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  ← {t('setup.back')}
                </Button>
                <div className="flex gap-2">
                  {categoriesChanged && (
                    <Button variant="secondary" onClick={() => void handleSave(false)} disabled={saving}>
                      {t('wizard.save_no_sync')}
                    </Button>
                  )}
                  <Button onClick={() => void handleSave(categoriesChanged)} disabled={saving} isLoading={saving}>
                    {categoriesChanged ? t('wizard.save_and_sync') : t('common.save')}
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
