import { Outlet, useRouter } from '@tanstack/react-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { focusScreenOnArrival } from '../hooks/useScreenFocus';
import { exitApp, isAndroid, useSystemBackButton } from '../tv/systemBack';
import { useRemoteNavigation } from '../tv/useRemoteNavigation';
import { UpdateModal } from './UpdateModal';

/**
 * Screens where "Back" has nowhere to go. On a computer the key does nothing
 * there; on Android TV pressing it twice leaves the app, like TV apps do.
 */
const BACK_STOPS = new Set(['/', '/profiles', '/setup']);
const EXIT_CONFIRM_MS = 2500;

export function RootLayout() {
  const router = useRouter();
  const { t } = useTranslation();
  const [exitArmed, setExitArmed] = useState(false);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (exitTimer.current) clearTimeout(exitTimer.current);
    },
    [],
  );

  const onBack = useCallback(() => {
    const { pathname } = router.state.location;
    if (BACK_STOPS.has(pathname)) {
      if (!isAndroid) return;
      if (exitTimer.current) {
        exitApp();
        return;
      }
      setExitArmed(true);
      exitTimer.current = setTimeout(() => {
        exitTimer.current = null;
        setExitArmed(false);
      }, EXIT_CONFIRM_MS);
      return;
    }
    if (router.history.canGoBack()) {
      router.history.back();
    } else {
      void router.navigate({ to: '/profiles' });
    }
  }, [router]);

  useRemoteNavigation({ onBack });
  useSystemBackButton();

  useEffect(
    () =>
      router.subscribe('onResolved', () => {
        requestAnimationFrame(focusScreenOnArrival);
      }),
    [router],
  );

  return (
    <>
      <Outlet />
      {!isAndroid && <UpdateModal />}
      {exitArmed && (
        <div
          role="status"
          className="pointer-events-none fixed bottom-12 left-1/2 z-[200] -translate-x-1/2 animate-[fade-in-up_200ms_ease-out] rounded-full bg-white/95 px-6 py-3 text-sm font-semibold text-black shadow-2xl"
        >
          {t('app.press_back_to_exit')}
        </div>
      )}
    </>
  );
}
