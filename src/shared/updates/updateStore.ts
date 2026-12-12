import { getVersion } from '@tauri-apps/api/app';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { relaunch } from '@tauri-apps/plugin-process';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { create } from 'zustand';

import { queryClient } from '../api/queryClient';
import { queryKeys } from '../api/queryKeys';
import { isAndroid } from '../tv/systemBack';

/**
 * Kanap updates itself as AVA Code does: release builds on a computer look for a newer GitHub release (its
 * `latest.json`), download it, check its signature against the public key in tauri.conf.json, install it and restart.
 * `pnpm tauri dev` and Android never update (Android TV gets a new APK).
 */
export const canUpdate = !import.meta.env.DEV && isTauri() && !isAndroid;

/** app_settings key: `"false"` stops the check at launch (updates are still offered in the header and Settings). */
export const ON_LAUNCH_SETTING = 'updates_on_launch';

export function updatesOnLaunch(settings: Record<string, string> | undefined) {
  return settings?.[ON_LAUNCH_SETTING] !== 'false';
}

/** Reads the setting from the cache main.tsx fills before the first render, else from the backend. */
export async function shouldUpdateOnLaunch() {
  const cached = queryClient.getQueryData<Record<string, string>>(queryKeys.settings.app());
  if (cached) return updatesOnLaunch(cached);
  try {
    return updatesOnLaunch(await invoke<Record<string, string>>('get_app_settings'));
  } catch {
    return true;
  }
}

export type UpdateStatus =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'latest' }
  | { state: 'available'; update: Update }
  | { state: 'installing'; update: Update; done: number; total: number | null }
  | { state: 'failed'; error: string };

interface UpdateStore {
  status: UpdateStatus;
  /** When the last check started (ms), to space the background ones. */
  lastCheck: number;
  /**
   * Looks for a newer version. Quiet checks (launch, background) keep failures and "up to date" to themselves; a
   * check the user asked for says how it went.
   */
  lookForUpdate: (options?: { quiet?: boolean }) => Promise<Update | null>;
  /** Downloads, verifies and installs the update, then restarts into it. */
  install: (update: Update) => Promise<void>;
  /** Back to idle once an answer has been shown. */
  clear: () => void;
}

const WHATS_NEW_KEY = 'kanap-whats-new';

export interface WhatsNew {
  version: string;
  notes: string;
}

export const useUpdateStore = create<UpdateStore>()((set, get) => ({
  status: { state: 'idle' },
  lastCheck: 0,

  lookForUpdate: async ({ quiet = false } = {}) => {
    const { status } = get();
    if (!canUpdate || status.state === 'checking' || status.state === 'installing') return null;
    set({ lastCheck: Date.now() });
    if (!quiet) set({ status: { state: 'checking' } });
    try {
      const update = await check();
      if (get().status.state === 'installing') return update;
      if (update) set({ status: { state: 'available', update } });
      else set({ status: quiet ? { state: 'idle' } : { state: 'latest' } });
      return update;
    } catch (error) {
      // Offline, or no release published yet.
      set({ status: quiet ? { state: 'idle' } : { state: 'failed', error: String(error) } });
      return null;
    }
  },

  install: async (update) => {
    if (get().status.state === 'installing') return;
    let done = 0;
    let total: number | null = null;
    set({ status: { state: 'installing', update, done, total } });
    try {
      await update.downloadAndInstall((event) => {
        if (event.event === 'Started') total = event.data.contentLength ?? null;
        if (event.event === 'Progress') done += event.data.chunkLength;
        set({ status: { state: 'installing', update, done, total } });
      });
      const next: WhatsNew = { version: update.version, notes: update.body ?? '' };
      localStorage.setItem(WHATS_NEW_KEY, JSON.stringify(next));
      await relaunch();
    } catch (error) {
      set({ status: { state: 'failed', error: String(error) } });
    }
  },

  clear: () => set({ status: { state: 'idle' } }),
}));

/** Download progress in percent, or null while the size is unknown. */
export function percentDone(status: UpdateStatus) {
  if (status.state !== 'installing' || !status.total) return null;
  return Math.min(100, Math.round((status.done / status.total) * 100));
}

/** The notes of the version just installed, once: null on any other launch. */
export async function takeWhatsNew(): Promise<WhatsNew | null> {
  const raw = localStorage.getItem(WHATS_NEW_KEY);
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    const current = await getVersion();
    if (typeof value !== 'object' || value === null || !('version' in value)) return null;
    // Installed, but this is still the old version (the update failed to apply): keep them for later.
    if (value.version !== current) return null;
    localStorage.removeItem(WHATS_NEW_KEY);
    const notes = 'notes' in value && typeof value.notes === 'string' ? value.notes : '';
    return { version: current, notes };
  } catch {
    localStorage.removeItem(WHATS_NEW_KEY);
    return null;
  }
}
