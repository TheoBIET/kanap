import { onBackButtonPress } from '@tauri-apps/api/app';
import type { PluginListener } from '@tauri-apps/api/core';
import { exit } from '@tauri-apps/plugin-process';
import { useEffect } from 'react';

/** Android (TV or phone): the WebView runs inside an Activity with a system Back button. */
export const isAndroid = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

/**
 * On Android the remote's Back button never reaches the page as a key event:
 * the Activity consumes it. Forward it as an Escape key press on the focused
 * element, so dialogs, the player and the app's navigation handle it exactly
 * like the Escape key on a computer.
 */
export function useSystemBackButton() {
  useEffect(() => {
    if (!isAndroid) return;
    let listener: PluginListener | null = null;
    let disposed = false;
    void onBackButtonPress(() => {
      const target = document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
      target.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }),
      );
    }).then((registered) => {
      if (disposed) void registered.unregister();
      else listener = registered;
    });
    return () => {
      disposed = true;
      void listener?.unregister();
    };
  }, []);
}

/** Leaves the app (Android: back to the TV launcher). */
export function exitApp() {
  void exit(0);
}
