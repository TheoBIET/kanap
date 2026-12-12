import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { invoke } from "@tauri-apps/api/core";
import "@fontsource-variable/inter";
import { router } from "@/router";
import { queryClient } from "@/shared/api/queryClient";
import { queryKeys } from "@/shared/api/queryKeys";
import i18n, { resolveLocale } from "@/i18n";
import "@/index.css";

// Migrate Zustand stores from old "xtreamed-*" localStorage keys
const storeMigrations: [string, string][] = [
  ["xtreamed-profile", "xtreamify-profile"],
  ["xtreamed-player-preferences", "xtreamify-player-preferences"],
];
for (const [oldKey, newKey] of storeMigrations) {
  if (localStorage.getItem(oldKey) && !localStorage.getItem(newKey)) {
    localStorage.setItem(newKey, localStorage.getItem(oldKey)!);
  }
}

const SETTINGS_TIMEOUT_MS = 1500;

/** Applies the language saved in the backend before the first render. */
async function applySavedLocale() {
  try {
    const settings = await Promise.race([
      invoke<Record<string, string>>("get_app_settings"),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("settings timeout")), SETTINGS_TIMEOUT_MS),
      ),
    ]);
    queryClient.setQueryData(queryKeys.settings.app(), settings);
    await i18n.changeLanguage(resolveLocale(settings.locale, navigator.language));
  } catch {
    // Keep the system language when the backend cannot answer in time.
  }
}

void applySavedLocale().finally(() => {
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </React.StrictMode>,
  );
});
