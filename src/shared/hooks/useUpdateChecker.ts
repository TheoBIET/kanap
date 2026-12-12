import { relaunch } from '@tauri-apps/plugin-process';
import { check } from '@tauri-apps/plugin-updater';
import { useEffect, useCallback } from 'react';

import { useUpdateStore } from '../stores/updateStore';

const CHECK_DELAY_MS = 5_000;
const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1_000; // 4 hours

/**
 * Checks for updates shortly after launch, then every few hours.
 * Mount it once (UpdateModal does): each mount schedules its own checks.
 */
export function useUpdateChecker() {
  const { status, setStatus, setAvailable, setProgress, setError, update } = useUpdateStore();

  const checkForUpdate = useCallback(async () => {
    try {
      setStatus('checking');
      const found = await check();
      if (found) {
        setAvailable(found);
      } else {
        setStatus('idle');
      }
    } catch {
      // Silent fail — no network or endpoint not configured yet
      setStatus('idle');
    }
  }, [setStatus, setAvailable]);

  useEffect(() => {
    const timeout = setTimeout(checkForUpdate, CHECK_DELAY_MS);
    const interval = setInterval(checkForUpdate, CHECK_INTERVAL_MS);

    return () => {
      clearTimeout(timeout);
      clearInterval(interval);
    };
  }, [checkForUpdate]);

  const downloadAndInstall = useCallback(async () => {
    if (!update) return;

    try {
      setStatus('downloading');
      let totalBytes = 0;
      let downloadedBytes = 0;

      await update.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          totalBytes = event.data.contentLength ?? 0;
        } else if (event.event === 'Progress') {
          downloadedBytes += event.data.chunkLength;
          if (totalBytes > 0) {
            setProgress(Math.round((downloadedBytes / totalBytes) * 100));
          }
        } else if (event.event === 'Finished') {
          setStatus('ready');
        }
      });
    } catch (err) {
      setError(String(err));
    }
  }, [update, setStatus, setProgress, setError]);

  const restart = useCallback(async () => {
    await relaunch();
  }, []);

  return { status, downloadAndInstall, restart, checkForUpdate };
}
