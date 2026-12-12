import { useQuery, useQueryClient } from '@tanstack/react-query';
import { invoke } from '@tauri-apps/api/core';
import { CheckCircle, Download, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { queryKeys } from '@/shared/api/queryKeys';
import { Button } from '@/shared/components/Button';
import {
  canUpdate,
  ON_LAUNCH_SETTING,
  percentDone,
  updatesOnLaunch,
  useUpdateStore,
} from '@/shared/updates/updateStore';

/** How long "up to date" or the failure stays before the row goes back to the plain button. */
const ANSWER_SHOWN_MS = 4_000;

/** Settings → Updates: check now, install what is found, and turn the check at launch on or off. */
export function UpdatesSettings() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const status = useUpdateStore((s) => s.status);
  const { lookForUpdate, install, clear } = useUpdateStore.getState();

  const settingsQuery = useQuery({
    queryKey: queryKeys.settings.app(),
    queryFn: () => invoke<Record<string, string>>('get_app_settings'),
  });
  const onLaunch = updatesOnLaunch(settingsQuery.data);

  useEffect(() => {
    if (status.state !== 'latest' && status.state !== 'failed') return;
    const timer = window.setTimeout(clear, ANSWER_SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, [status.state, clear]);

  const toggleOnLaunch = async () => {
    const value = onLaunch ? 'false' : 'true';
    await invoke('save_app_settings', { settings: { [ON_LAUNCH_SETTING]: value } });
    queryClient.setQueryData<Record<string, string>>(queryKeys.settings.app(), (old) => ({
      ...old,
      [ON_LAUNCH_SETTING]: value,
    }));
  };

  let detail = canUpdate ? null : t('update.dev_build');
  let action = (
    <Button variant="secondary" size="sm" onClick={() => void lookForUpdate()} disabled={!canUpdate}>
      <RefreshCw size={14} className="mr-1.5" />
      {t('update.check_now')}
    </Button>
  );
  switch (status.state) {
    case 'checking':
      action = (
        <Button variant="secondary" size="sm" disabled>
          <Loader2 size={14} className="mr-1.5 animate-spin" />
          {t('update.check_now')}
        </Button>
      );
      break;
    case 'latest':
      detail = t('update.up_to_date');
      break;
    case 'failed':
      detail = t('update.check_failed');
      break;
    case 'available':
      detail = t('update.available', { version: status.update.version });
      action = (
        <Button variant="primary" size="sm" onClick={() => void install(status.update)}>
          <Download size={14} className="mr-1.5" />
          {t('update.install')}
        </Button>
      );
      break;
    case 'installing': {
      const percent = percentDone(status);
      detail = t('update.installing_version', { version: status.update.version });
      action = (
        <Button variant="primary" size="sm" disabled>
          <Loader2 size={14} className="mr-1.5 animate-spin" />
          {percent === null ? t('update.installing_short') : `${percent} %`}
        </Button>
      );
      break;
    }
    case 'idle':
      break;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-bg-secondary">
      <div className="flex items-center justify-between gap-4 border-b border-border/50 px-4 py-3.5">
        <div className="min-w-0">
          <p className="text-sm font-medium text-text-primary">{t('update.section')}</p>
          {detail && (
            <p
              role="status"
              title={status.state === 'failed' ? status.error : undefined}
              className="flex items-center gap-1.5 text-xs text-text-muted"
            >
              {status.state === 'latest' && <CheckCircle size={12} className="text-success" />}
              {status.state === 'failed' && <XCircle size={12} className="text-error" />}
              {detail}
            </p>
          )}
        </div>
        {action}
      </div>
      <div className="flex items-center justify-between gap-4 px-4 py-3.5">
        <div>
          <p className="text-sm font-medium text-text-primary">{t('update.on_launch')}</p>
          <p className="text-xs text-text-muted">{t('update.on_launch_desc')}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={onLaunch}
          aria-label={t('update.on_launch')}
          disabled={!canUpdate}
          onClick={() => void toggleOnLaunch()}
          className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-200 disabled:cursor-default disabled:opacity-50 ${
            onLaunch ? 'bg-accent' : 'bg-bg-tertiary'
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform duration-200 ${
              onLaunch ? 'translate-x-5' : ''
            }`}
          />
        </button>
      </div>
    </div>
  );
}
