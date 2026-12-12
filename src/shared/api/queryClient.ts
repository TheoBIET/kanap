import { QueryClient } from '@tanstack/react-query';

/** The single query cache of the app, shared by React and the router guards. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      refetchOnWindowFocus: false,
      // Tauri commands fail fast and deterministically: one retry is enough.
      retry: 1,
    },
  },
});
