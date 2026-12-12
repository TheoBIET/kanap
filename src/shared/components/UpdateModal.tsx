import { CheckCircle, AlertCircle, Download } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useUpdateChecker } from '../hooks/useUpdateChecker';
import { useUpdateStore } from '../stores/updateStore';
import { Button } from './Button';

export function UpdateModal() {
  const { t } = useTranslation();
  const { status, version, progress, error } = useUpdateStore();
  const { downloadAndInstall, restart, checkForUpdate } = useUpdateChecker();
  const dismissible = status === 'available' || status === 'error';

  useEffect(() => {
    if (!dismissible) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') useUpdateStore.getState().reset();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [dismissible]);

  if (status === 'idle' || status === 'checking') return null;

  return (
    <div
      data-nav-scope
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-md"
    >
      <div className="mx-4 w-full max-w-lg rounded-2xl border border-border bg-bg-tertiary p-8 shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
        <h1 className="mb-1 text-center text-xl font-bold tracking-wider text-accent">KANAP</h1>

        {status === 'available' && (
          <div className="mt-6 space-y-6">
            <div className="flex justify-center">
              <Download size={48} className="text-accent" />
            </div>

            <div className="space-y-2 text-center">
              <p className="text-lg font-medium text-text-primary">{t('update.available_title')}</p>
              <p className="text-sm text-text-secondary">{t('update.available_message', { version })}</p>
            </div>

            <div className="flex gap-3">
              <Button variant="ghost" size="lg" className="flex-1" onClick={() => useUpdateStore.getState().reset()}>
                {t('update.later')}
              </Button>
              <Button
                variant="primary"
                size="lg"
                className="flex-1"
                onClick={downloadAndInstall}
                data-autofocus
                autoFocus
              >
                {t('update.update_now')}
              </Button>
            </div>
          </div>
        )}

        {status === 'downloading' && (
          <div className="mt-6 space-y-6">
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="space-y-1 text-center">
              <p className="text-sm text-text-primary">{t('update.downloading')}</p>
              <p className="font-mono text-2xl font-bold text-accent">{progress}%</p>
            </div>
          </div>
        )}

        {status === 'ready' && (
          <div className="mt-6 space-y-6">
            <div className="flex justify-center">
              <CheckCircle size={48} className="text-success" />
            </div>

            <div className="space-y-2 text-center">
              <p className="text-lg font-medium text-text-primary">{t('update.ready_title')}</p>
              <p className="text-sm text-text-secondary">{t('update.ready_message')}</p>
            </div>

            <Button variant="primary" size="lg" className="w-full" onClick={restart} autoFocus>
              {t('update.restart')}
            </Button>
          </div>
        )}

        {status === 'error' && (
          <div className="mt-6 space-y-6">
            <div className="flex justify-center">
              <AlertCircle size={48} className="text-error" />
            </div>

            <p className="text-center font-medium text-text-primary">{t('update.error')}</p>

            {error && (
              <p className="rounded bg-bg-primary p-3 text-center text-xs break-all text-text-muted">{error}</p>
            )}

            <div className="flex gap-3">
              <Button
                variant="secondary"
                size="lg"
                className="flex-1"
                onClick={() => useUpdateStore.getState().reset()}
              >
                {t('update.later')}
              </Button>
              <Button variant="primary" size="lg" className="flex-1" onClick={checkForUpdate} autoFocus>
                {t('update.retry')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
