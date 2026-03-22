import { create } from "zustand";
import type { Update } from "@tauri-apps/plugin-updater";

type UpdateStatus = "idle" | "checking" | "available" | "downloading" | "ready" | "error";

interface UpdateStore {
  status: UpdateStatus;
  version: string | null;
  releaseNotes: string | null;
  progress: number;
  error: string | null;
  update: Update | null;
  setStatus: (status: UpdateStatus) => void;
  setAvailable: (update: Update) => void;
  setProgress: (progress: number) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

export const useUpdateStore = create<UpdateStore>()((set) => ({
  status: "idle",
  version: null,
  releaseNotes: null,
  progress: 0,
  error: null,
  update: null,
  setStatus: (status) => set({ status }),
  setAvailable: (update) =>
    set({
      status: "available",
      version: update.version,
      releaseNotes: update.body ?? null,
      update,
    }),
  setProgress: (progress) => set({ progress }),
  setError: (error) => set({ status: "error", error }),
  reset: () =>
    set({
      status: "idle",
      version: null,
      releaseNotes: null,
      progress: 0,
      error: null,
      update: null,
    }),
}));
