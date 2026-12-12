import { useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { Tv, Film, Clapperboard, ChevronLeft, ChevronRight, Settings } from "lucide-react";
import { useProfileStore } from "@/shared/stores/profileStore";
import { ContentCard } from "@/shared/components/ContentCard";
import { MediaTile } from "@/shared/components/MediaTile";
import { NoSourceState, QueryErrorState } from "@/shared/components/CatalogStates";
import { buttonClasses } from "@/shared/components/buttonStyles";
import { useCatalogScope } from "@/shared/hooks/useCatalogScope";
import { useFavorites } from "@/shared/hooks/useFavorites";
import { usePrimaryFocus } from "@/shared/hooks/useScreenFocus";
import { cn } from "@/shared/utils/cn";
import { useHomeData, useHasTmdbKey, useContinueWatching, useWatchAgain } from "../hooks/useHome";
import { HeroCarousel } from "../components/HeroCarousel";
import { ContinueWatchingCard } from "../components/ContinueWatchingCard";
import type { FavoriteItem } from "@/shared/types/tmdb";

const CATEGORY_LINKS = [
  { to: "/live", labelKey: "nav.live", icon: Tv, gradient: "from-indigo-600 to-purple-600" },
  { to: "/movies", labelKey: "nav.movies", icon: Film, gradient: "from-red-600 to-orange-500" },
  {
    to: "/series",
    labelKey: "nav.series",
    icon: Clapperboard,
    gradient: "from-emerald-600 to-teal-500",
  },
] as const;

export function HomePage() {
  const { t } = useTranslation();
  const activeProfile = useProfileStore((s) => s.activeProfile);
  const scope = useCatalogScope();
  const homeQuery = useHomeData();
  const { data: hasTmdbKey } = useHasTmdbKey();
  const { data: continueWatching } = useContinueWatching();
  const { data: watchAgain } = useWatchAgain();
  const { items: favorites } = useFavorites();

  const homeData = homeQuery.data;
  const featured = homeData?.featured ?? [];
  usePrimaryFocus(scope.status !== "loading" && !homeQuery.isPending);

  if (!activeProfile) return null;

  if (scope.status === "no-source" || scope.status === "error") {
    return (
      <div className="flex h-full items-center justify-center px-page pt-20" data-scroll-container>
        {scope.status === "no-source" ? (
          <NoSourceState />
        ) : (
          <QueryErrorState error={scope.error} onRetry={scope.retry} />
        )}
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto" data-scroll-container>
      {featured.length > 0 ? (
        <HeroCarousel items={featured} />
      ) : (
        <section className="relative flex h-[clamp(24rem,50vh,36rem)] items-end">
          <div className="absolute inset-0 bg-gradient-to-br from-bg-tertiary via-bg-secondary to-bg-primary" />
          <div className="absolute inset-0 bg-gradient-to-t from-bg-primary via-[#0D0D0DCC] via-70% to-transparent" />
          <div className="relative max-w-[40rem] px-page pb-10">
            <h1 className="mb-3 text-[clamp(2rem,3.2vw,3.5rem)] font-bold text-text-primary">
              {t("home.welcome", { name: activeProfile.name })}
            </h1>
            {homeQuery.isPending ? (
              <div className="h-4 w-64 rounded bg-white/10 skeleton-shimmer" />
            ) : (
              <div className="flex flex-wrap gap-3 pt-2">
                {CATEGORY_LINKS.map((link, index) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    data-autofocus={index === 0 ? true : undefined}
                    className={buttonClasses({ variant: "glass", size: "lg" })}
                  >
                    <link.icon size={18} />
                    {t(link.labelKey)}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      <div className="mx-auto max-w-[160rem] space-y-12 px-page pb-16 pt-8">
        {hasTmdbKey === false && activeProfile.is_admin && (
          <div className="flex items-center justify-between gap-6 rounded-xl border border-border bg-bg-secondary p-5">
            <div>
              <p className="text-sm font-medium text-text-primary">
                {t("home.tmdb_not_configured")}
              </p>
              <p className="mt-0.5 text-xs text-text-muted">{t("home.tmdb_configure_hint")}</p>
            </div>
            <Link
              to="/admin/settings"
              className={buttonClasses({ variant: "primary", size: "md", className: "shrink-0" })}
            >
              <Settings size={16} />
              {t("home.configure_tmdb")}
            </Link>
          </div>
        )}

        {continueWatching && continueWatching.length > 0 && (
          <ScrollableRow title={t("home.continue_watching")}>
            {continueWatching.map((item) => (
              <ContinueWatchingCard key={`${item.stream_type}-${item.stream_id}`} item={item} />
            ))}
          </ScrollableRow>
        )}

        {favorites && favorites.length > 0 && (
          <ScrollableRow title={t("home.my_list")}>
            {favorites.map((item) => (
              <PosterLink key={`${item.stream_type}-${item.stream_id}`} item={item} />
            ))}
          </ScrollableRow>
        )}

        {homeQuery.isPending && (
          <>
            <ContentRowSkeleton title={t("home.trending_movies")} />
            <ContentRowSkeleton title={t("home.trending_series")} />
          </>
        )}

        {homeQuery.isError && (
          <QueryErrorState
            title={t("home.rows_error")}
            error={homeQuery.error}
            onRetry={() => void homeQuery.refetch()}
          />
        )}

        {homeData?.rows.map((row) => (
          <ScrollableRow key={row.title_key} title={t(row.title_key)}>
            {row.items.map((item) => (
              <ContentCard key={`${item.stream_type}-${item.stream_id}`} item={item} />
            ))}
          </ScrollableRow>
        ))}

        {watchAgain && watchAgain.length > 0 && (
          <ScrollableRow title={t("home.watch_again")}>
            {watchAgain.map((item) => (
              <PosterLink key={`${item.stream_type}-${item.stream_id}`} item={item} />
            ))}
          </ScrollableRow>
        )}

        <section>
          <h2 className="mb-4 text-lg font-semibold text-text-primary">{t("home.categories")}</h2>
          <div className="grid grid-cols-3 gap-6">
            {CATEGORY_LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="group relative block aspect-[21/9] overflow-hidden rounded-2xl"
              >
                <div
                  className={cn(
                    "absolute inset-0 bg-gradient-to-r transition-transform duration-300 group-hover:scale-105",
                    link.gradient,
                  )}
                />
                <div className="relative flex h-full items-center justify-center gap-3">
                  <link.icon size={28} className="text-white" />
                  <span className="text-lg font-semibold text-white">{t(link.labelKey)}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

/** Poster card for favorites and "watch again". */
function PosterLink({ item }: { item: FavoriteItem }) {
  return (
    <div className="w-[11.25rem] shrink-0">
      <MediaTile
        to={item.stream_type === "vod" ? `/movies/${item.stream_id}` : `/series/${item.stream_id}`}
        title={item.name}
        image={item.poster_path}
        aspect="poster"
        fallbackIcon={item.stream_type === "vod" ? Film : Clapperboard}
      />
    </div>
  );
}

function ScrollableRow({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation();
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: -1 | 1) => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    scroller.scrollBy({ left: direction * scroller.clientWidth * 0.75, behavior: "smooth" });
  };

  // Mouse affordances; keyboard and remote focus scroll the row by themselves.
  const arrowClass =
    "absolute top-0 bottom-8 z-[35] flex w-12 items-center justify-center opacity-0 transition-opacity group-hover/row:opacity-100 group-focus-within/row:opacity-100 cursor-pointer";

  return (
    <section className="group/row">
      <h2 className="mb-4 text-lg font-semibold text-text-primary">{title}</h2>
      <div className="relative">
        <button
          type="button"
          tabIndex={-1}
          data-nav-ignore
          aria-label={t("common.scroll_left")}
          onClick={() => scroll(-1)}
          className={cn(arrowClass, "-left-4 bg-gradient-to-r from-bg-primary to-transparent")}
        >
          <ChevronLeft size={26} className="text-white" />
        </button>
        <div ref={scrollRef} className="scroll-row flex gap-4 overflow-x-auto scrollbar-hide">
          {children}
        </div>
        <button
          type="button"
          tabIndex={-1}
          data-nav-ignore
          aria-label={t("common.scroll_right")}
          onClick={() => scroll(1)}
          className={cn(arrowClass, "-right-4 bg-gradient-to-l from-bg-primary to-transparent")}
        >
          <ChevronRight size={26} className="text-white" />
        </button>
      </div>
    </section>
  );
}

function ContentRowSkeleton({ title }: { title: string }) {
  return (
    <section aria-hidden="true">
      <h2 className="mb-4 text-lg font-semibold text-text-primary">{title}</h2>
      <div className="flex gap-4 overflow-hidden">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="w-[11.25rem] shrink-0">
            <div className="aspect-[2/3] rounded-xl bg-bg-secondary skeleton-shimmer" />
            <div className="mt-2 h-3 w-3/4 rounded bg-bg-secondary skeleton-shimmer" />
            <div className="mt-1 h-2.5 w-1/2 rounded bg-bg-secondary skeleton-shimmer" />
          </div>
        ))}
      </div>
    </section>
  );
}
