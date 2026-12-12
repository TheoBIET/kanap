import { useRouter } from "@tanstack/react-router";

/** Back in history when possible, else to `fallback` (e.g. the catalog). */
export function useGoBack(fallback: string) {
  const router = useRouter();
  return () => {
    if (router.history.canGoBack()) router.history.back();
    else void router.navigate({ to: fallback });
  };
}
