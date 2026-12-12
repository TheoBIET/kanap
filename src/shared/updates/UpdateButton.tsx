import { Download, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { percentDone, useUpdateStore } from './updateStore';

/** In the header once a newer version is found: one press downloads it, installs it and restarts. */
export function UpdateButton() {
  const { t } = useTranslation();
  const status = useUpdateStore((s) => s.status);
  const install = useUpdateStore((s) => s.install);

  if (status.state === 'installing') {
    const percent = percentDone(status);
    return (
      <span
        role="status"
        className="flex h-10 items-center gap-2 rounded-full border border-white/[0.08] bg-black/25 px-4 text-sm text-text-primary tabular-nums"
      >
        <Loader2 size={15} className="animate-spin text-accent" />
        {t('update.installing_short')}
        {percent !== null && ` ${percent} %`}
      </span>
    );
  }
  if (status.state !== 'available') return null;

  const { update } = status;
  return (
    <button
      type="button"
      onClick={() => void install(update)}
      title={t('update.update_to', { version: update.version })}
      className="flex h-10 cursor-pointer items-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(229,9,20,0.3)] transition-[filter,transform] hover:brightness-110 focus-visible:scale-105"
    >
      <Download size={15} />
      {t('update.update')}
    </button>
  );
}
