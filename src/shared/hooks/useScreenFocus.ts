import { useEffect } from 'react';

import { focusElement } from '../tv/spatialNavigation';
import { focusInitialElement } from '../tv/useRemoteNavigation';

/** The element the app focused by itself on arrival (not the user's choice). */
let autoFocused: Element | null = null;

function nothingFocused(active: Element | null) {
  return !active || active === document.body || !document.contains(active);
}

/**
 * After a route change: focus the screen's primary element (`data-autofocus`)
 * or its first focusable one, unless the user already focused something.
 */
export function focusScreenOnArrival() {
  if (!nothingFocused(document.activeElement)) return;
  if (focusInitialElement()) autoFocused = document.activeElement;
}

/**
 * For screens whose primary element appears after loading (detail pages,
 * home hero): once `ready`, move focus to `[data-autofocus]` if focus is
 * still where the app put it on arrival, or nowhere.
 */
export function usePrimaryFocus(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const frame = requestAnimationFrame(() => {
      if (document.querySelector('[data-nav-scope]')) return;
      const target = document.querySelector<HTMLElement>('[data-autofocus]');
      const active = document.activeElement;
      if (!target || target === active) return;
      if (nothingFocused(active) || active === autoFocused) {
        focusElement(target);
        autoFocused = target;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [ready]);
}
