import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, Link } from "@tanstack/react-router";
import { Tv, Film, Clapperboard, ChevronLeft, ChevronRight, Settings } from "lucide-react";
import { useProfileStore } from "../../../shared/stores/profileStore";
import {
  useHomeData,
  useHasTmdbKey,
  useContinueWatching,
  useWatchAgain,
  useFavoritesList,
} from "../hooks/useHome";
import { HeroCarousel } from "../components/HeroCarousel";
import { ContentCard } from "../components/ContentCard";
import { ContinueWatchingCard } from "../components/ContinueWatchingCard";
import { ROUTES } from "../../../shared/constants/routes";

export function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { activeProfile } = useProfileStore();

  useEffect(() => {
    if (!activeProfile) {
      navigate({ to: "/profiles" });
    }
  }, [activeProfile, navigate]);

  const { data: homeData, isLoading } = useHomeData();
  const { data: hasTmdbKey } = useHasTmdbKey();
  const { data: continueWatching } = useContinueWatching();
  const { data: watchAgain } = useWatchAgain();
  const { data: favorites } = useFavoritesList();

  if (!activeProfile) return null;

  return (
    <div className="h-full overflow-y-auto" data-scroll-container>
      {/* Hero Carousel */}
      {homeData?.featured && homeData.featured.length > 0 ? (
        <HeroCarousel items={homeData.featured} />
      ) : (
        <div className="relative h-[585px] flex items-end">
          <div className="absolute inset-0 bg-gradient-to-br from-bg-tertiary via-bg-secondary to-bg-primary" />
          <div className="absolute inset-0 bg-gradient-to-t from-bg-primary via-[#0D0D0DCC] via-70% to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0D0D0DB3] via-[#0D0D0D66] via-30% to-transparent" />
          <div className="relative px-12 pb-8 max-w-[550px]">
            <h1 className="text-4xl font-bold text-text-primary mb-3">
              {t("home.welcome", { name: activeProfile.name })}
            </h1>
            {isLoading && (
              <p className="text-sm text-text-secondary">
                {t("common.loading")}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Content sections */}
      <div className="px-12 pt-10 pb-12 space-y-10">
        {/* TMDB not configured banner */}
        {hasTmdbKey === false && activeProfile.is_admin && (
          <div className="flex items-center justify-between p-4 bg-bg-secondary rounded-xl border border-border">
            <div>
              <p className="text-sm text-text-primary font-medium">
                {t("home.tmdb_not_configured")}
              </p>
              <p className="text-xs text-text-muted mt-0.5">
                {t("home.tmdb_configure_hint")}
              </p>
            </div>
            <Link
              to={ROUTES.ADMIN_SETTINGS}
              className="flex items-center gap-2 px-4 h-9 rounded-lg text-sm bg-accent text-white hover:bg-accent/90 transition-colors"
            >
              <Settings size={16} />
              {t("home.configure_tmdb")}
            </Link>
          </div>
        )}

        {/* Continue watching */}
        {continueWatching && continueWatching.length > 0 && (
          <ScrollableRow title={t("home.continue_watching")}>
            {continueWatching.map((item) => (
              <ContinueWatchingCard
                key={`${item.stream_id}-${item.stream_type}`}
                item={item}
              />
            ))}
          </ScrollableRow>
        )}

        {/* My list (favorites) */}
        {favorites && favorites.length > 0 && (
          <ScrollableRow title={t("home.my_list")}>
            {favorites.map((item) => (
              <FavoriteCard
                key={`${item.stream_id}-${item.stream_type}`}
                item={item}
              />
            ))}
          </ScrollableRow>
        )}

        {/* Loading skeletons */}
        {isLoading && (
          <>
            <ContentRowSkeleton title={t("home.trending_movies")} />
            <ContentRowSkeleton title={t("home.trending_series")} />
          </>
        )}

        {/* TMDB content rows */}
        {homeData?.rows.map((row) => (
          <ScrollableRow key={row.title_key} title={t(row.title_key)}>
            {row.items.map((item) => (
              <ContentCard
                key={`${item.tmdb_id}-${item.stream_type}`}
                item={item}
              />
            ))}
          </ScrollableRow>
        ))}

        {/* Watch again */}
        {watchAgain && watchAgain.length > 0 && (
          <ScrollableRow title={t("home.watch_again")}>
            {watchAgain.map((item) => (
              <FavoriteCard
                key={`${item.stream_id}-${item.stream_type}`}
                item={item}
              />
            ))}
          </ScrollableRow>
        )}

        {/* Categories */}
        <section>
          <h2 className="text-lg font-semibold text-text-primary mb-4">
            {t("home.categories")}
          </h2>
          <div className="grid grid-cols-3 gap-6">
            <Link
              to="/live"
              className="relative aspect-[21/9] rounded-2xl overflow-hidden group cursor-pointer"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-indigo-600 to-purple-600 group-hover:scale-105 transition-transform duration-300" />
              <div className="relative flex items-center justify-center gap-3 h-full">
                <Tv size={28} className="text-white" />
                <span className="text-lg font-semibold text-white">Live TV</span>
              </div>
            </Link>
            <Link
              to="/movies"
              className="relative aspect-[21/9] rounded-2xl overflow-hidden group cursor-pointer"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-red-600 to-orange-500 group-hover:scale-105 transition-transform duration-300" />
              <div className="relative flex items-center justify-center gap-3 h-full">
                <Film size={28} className="text-white" />
                <span className="text-lg font-semibold text-white">
                  {t("nav.movies")}
                </span>
              </div>
            </Link>
            <Link
              to="/series"
              className="relative aspect-[21/9] rounded-2xl overflow-hidden group cursor-pointer"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-600 to-teal-500 group-hover:scale-105 transition-transform duration-300" />
              <div className="relative flex items-center justify-center gap-3 h-full">
                <Clapperboard size={28} className="text-white" />
                <span className="text-lg font-semibold text-white">
                  {t("nav.series")}
                </span>
              </div>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

/** Reusable card for favorites and watch-again items (poster-style) */
function FavoriteCard({
  item,
}: {
  item: { stream_id: number; stream_type: string; name: string; poster_path: string };
}) {
  const navigate = useNavigate();
  const path =
    item.stream_type === "vod"
      ? `/movies/${item.stream_id}`
      : `/series/${item.stream_id}`;

  return (
    <button
      onClick={() => navigate({ to: path })}
      className="shrink-0 w-[180px] group text-left cursor-pointer"
    >
      <div className="relative aspect-[2/3] bg-bg-secondary rounded-xl overflow-hidden">
        {item.poster_path ? (
          <img
            src={item.poster_path}
            alt={item.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-text-muted text-xs p-2 text-center">
            {item.name}
          </div>
        )}
      </div>
      <p className="mt-2 text-sm text-text-primary truncate">{item.name}</p>
    </button>
  );
}

function ScrollableRow({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const amount = direction === "left" ? -400 : 400;
    scrollRef.current.scrollBy({ left: amount, behavior: "smooth" });
  };

  return (
    <section className="group/row">
      <h2 className="text-lg font-semibold text-text-primary mb-4">{title}</h2>
      <div className="relative">
        <button
          onClick={() => scroll("left")}
          className="absolute left-0 top-0 bottom-8 z-10 w-10 flex items-center justify-center bg-gradient-to-r from-bg-primary to-transparent opacity-0 group-hover/row:opacity-100 transition-opacity cursor-pointer"
        >
          <ChevronLeft size={24} className="text-white" />
        </button>
        <div
          ref={scrollRef}
          className="flex gap-4 overflow-x-auto scrollbar-hide pb-2"
        >
          {children}
        </div>
        <button
          onClick={() => scroll("right")}
          className="absolute right-0 top-0 bottom-8 z-10 w-10 flex items-center justify-center bg-gradient-to-l from-bg-primary to-transparent opacity-0 group-hover/row:opacity-100 transition-opacity cursor-pointer"
        >
          <ChevronRight size={24} className="text-white" />
        </button>
      </div>
    </section>
  );
}

function ContentRowSkeleton({ title }: { title: string }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-text-primary mb-4">{title}</h2>
      <div className="flex gap-4 overflow-x-auto scrollbar-hide pb-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="shrink-0 w-[180px]">
            <div className="aspect-[2/3] bg-bg-secondary rounded-xl skeleton-shimmer" />
            <div className="mt-2 h-3 w-3/4 bg-bg-secondary rounded skeleton-shimmer" />
            <div className="mt-1 h-2.5 w-1/2 bg-bg-secondary rounded skeleton-shimmer" />
          </div>
        ))}
      </div>
    </section>
  );
}
