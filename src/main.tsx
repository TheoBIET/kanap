import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { router } from "./router";
import { useUpdateChecker } from "./shared/hooks/useUpdateChecker";
import { UpdateModal } from "./shared/components/UpdateModal";
import "./i18n";
import "./index.css";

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

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      refetchOnWindowFocus: false,
    },
  },
});

function App() {
  useUpdateChecker();
  return (
    <>
      <RouterProvider router={router} />
      <UpdateModal />
    </>
  );
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>,
);
