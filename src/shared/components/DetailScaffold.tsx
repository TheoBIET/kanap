import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, Heart } from "lucide-react";
import { tmdbBackdrop } from "../utils/tmdb";
import { cn } from "../utils/cn";
import { NoSourceState, QueryErrorState } from "./CatalogStates";
import type { CatalogStatus } from "../hooks/useCatalogScope";

export function BackButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("common.back")}
      className="flex h-11 w-11 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition-colors hover:bg-white/20 cursor-pointer"
    >
      <ChevronLeft size={22} />
    </button>
  );
}

export function FavoriteButton({
  active,
  onToggle,
  title,
}: {
  active: boolean;
  onToggle: () => void;
  title: string;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      aria-label={active ? t("favorites.remove", { title }) : t("favorites.add", { title })}
      className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20 cursor-pointer"
    >
      <Heart size={22} className={active ? "fill-accent text-accent" : "text-white"} />
    </button>
  );
}

/** Backdrop picture: a TMDB path (responsive sizes) or a full Xtream URL. */
export function DetailBackdrop({ tmdbPath, url }: { tmdbPath?: string | null; url?: string }) {
  const large = tmdbBackdrop(tmdbPath, "w1280");
  const small = tmdbBackdrop(tmdbPath, "w780");
  const src = large ?? url;
  if (!src)
    return <div className="absolute inset-0 bg-gradient-to-br from-bg-tertiary to-bg-primary" />;
  return (
    <img
      src={src}
      srcSet={large && small ? `${small} 780w, ${large} 1280w` : undefined}
      sizes="100vw"
      alt=""
      className="absolute inset-0 h-full w-full object-cover animate-[fade-in_400ms_ease-out]"
    />
  );
}

/**
 * Frame of the movie and series detail pages: scroll container, a back
 * button, and the error / "no source" states with a way back.
 */
export function DetailScaffold({
  status,
  error,
  onRetry,
  onBack,
  children,
}: {
  status: CatalogStatus | "detail-error";
  error?: unknown;
  onRetry: () => void;
  onBack: () => void;
  children: ReactNode;
}) {
  const failed = status === "error" || status === "detail-error" || status === "no-source";
  return (
    <div className="relative h-full overflow-y-auto" data-scroll-container>
      <div className={cn("absolute left-[var(--page-gutter)] top-24 z-20", failed && "fixed")}>
        <BackButton onClick={onBack} />
      </div>
      {status === "no-source" ? (
        <div className="flex min-h-full items-center justify-center pt-20">
          <NoSourceState />
        </div>
      ) : failed ? (
        <div className="flex min-h-full items-center justify-center pt-20">
          <QueryErrorState error={error} onRetry={onRetry} />
        </div>
      ) : (
        children
      )}
    </div>
  );
}
