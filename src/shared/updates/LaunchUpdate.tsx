import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '../components/Button';
import { Logo } from '../components/Logo';
import { Modal } from '../components/Modal';
import { ReleaseNotes } from './ReleaseNotes';
import {
  canUpdate,
  percentDone,
  shouldUpdateOnLaunch,
  takeWhatsNew,
  useUpdateStore,
  type WhatsNew,
} from './updateStore';

/** A slow network never holds the app: past this, it opens and the header offers the update when it comes. */
const LAUNCH_CHECK_TIMEOUT_MS = 4_000;
/** Background checks: every six hours, and when the window comes back after half an hour. */
const CHECK_EVERY_MS = 6 * 60 * 60 * 1_000;
const RECHECK_ON_FOCUS_MS = 30 * 60 * 1_000;
const FIRST_BACKGROUND_CHECK_MS = 5_000;

/**
 * At launch, as AVA Code (and Discord) do: a moment on the logo while Kanap looks for a newer version, which it then
 * downloads, installs and restarts into. Off in Settings → About. After an update, the new version's notes show once.
 * Then a quiet check every few hours; what it finds shows as an "Update" button in the header.
 */
export function LaunchUpdate() {
  const { t } = useTranslation();
  const status = useUpdateStore((s) => s.status);
  const [launching, setLaunching] = useState(canUpdate);
  const [whatsNew, setWhatsNew] = useState<WhatsNew | null>(null);

  useEffect(() => {
    void takeWhatsNew().then(setWhatsNew);
  }, []);

  useEffect(() => {
    if (!canUpdate) return;
    const store = useUpdateStore.getState();
    // An object, so the check after an await reads its value then.
    const run = { settled: false };
    const open = () => {
      run.settled = true;
      setLaunching(false);
    };
    const timer = window.setTimeout(open, LAUNCH_CHECK_TIMEOUT_MS);
    void (async () => {
      if (!(await shouldUpdateOnLaunch())) {
        window.clearTimeout(timer);
        open();
        return;
      }
      // Found after the timeout, the update stays in the store: the header offers it.
      const update = await store.lookForUpdate({ quiet: true });
      if (run.settled) return;
      window.clearTimeout(timer);
      if (!update) {
        open();
        return;
      }
      await store.install(update);
      // Still here: the install failed. The app opens and the header offers to try again.
      open();
    })();
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!canUpdate) return;
    const maybeCheck = () => {
      const { lastCheck, lookForUpdate } = useUpdateStore.getState();
      if (Date.now() - lastCheck > RECHECK_ON_FOCUS_MS) void lookForUpdate({ quiet: true });
    };
    const first = window.setTimeout(maybeCheck, FIRST_BACKGROUND_CHECK_MS);
    const every = window.setInterval(
      () => void useUpdateStore.getState().lookForUpdate({ quiet: true }),
      CHECK_EVERY_MS,
    );
    window.addEventListener('focus', maybeCheck);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(every);
      window.removeEventListener('focus', maybeCheck);
    };
  }, []);

  if (launching) {
    const installing = status.state === 'installing';
    const percent = percentDone(status);
    return (
      <div
        data-nav-scope
        data-tauri-drag-region
        role="status"
        aria-live="polite"
        className="fixed inset-0 z-[300] grid animate-[fade-in_200ms_ease-out] place-items-center bg-bg-primary"
      >
        <div className="flex w-72 flex-col items-center gap-6" data-tauri-drag-region>
          <Logo className="size-24 drop-shadow-[0_18px_40px_rgba(229,9,20,0.35)]" />
          <div className="flex w-full flex-col items-center gap-3">
            <span className="text-sm text-text-secondary">
              {installing ? t('update.installing_version', { version: status.update.version }) : t('update.checking')}
            </span>
            <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
              {percent === null ? (
                <div className="h-full w-1/3 animate-[update-slide_1.1s_ease-in-out_infinite] rounded-full bg-accent motion-reduce:animate-none" />
              ) : (
                <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${percent}%` }} />
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Modal
      open={whatsNew !== null}
      onClose={() => setWhatsNew(null)}
      title={t('update.whats_new', { version: whatsNew?.version ?? '' })}
      actions={
        <Button variant="primary" onClick={() => setWhatsNew(null)} data-autofocus>
          {t('update.got_it')}
        </Button>
      }
    >
      <div className="max-h-[55vh] overflow-y-auto pr-1">
        <ReleaseNotes markdown={whatsNew?.notes.trim() || t('update.default_notes')} />
      </div>
    </Modal>
  );
}
