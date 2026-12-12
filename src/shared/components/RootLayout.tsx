import { Outlet, useRouter } from '@tanstack/react-router';
import { useCallback, useEffect } from 'react';

import { focusScreenOnArrival } from '../hooks/useScreenFocus';
import { useRemoteNavigation } from '../tv/useRemoteNavigation';
import { UpdateModal } from './UpdateModal';

/** Screens where "Back" has nowhere to go: the remote's Back key does nothing. */
const BACK_STOPS = new Set(['/', '/profiles', '/setup']);

export function RootLayout() {
  const router = useRouter();

  const onBack = useCallback(() => {
    const { pathname } = router.state.location;
    if (BACK_STOPS.has(pathname)) return;
    if (router.history.canGoBack()) {
      router.history.back();
    } else {
      void router.navigate({ to: '/profiles' });
    }
  }, [router]);

  useRemoteNavigation({ onBack });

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
      <UpdateModal />
    </>
  );
}
