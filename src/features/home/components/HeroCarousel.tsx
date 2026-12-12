import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Play, Info, Star, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/shared/components/Button";
import { tmdbBackdrop } from "@/shared/utils/tmdb";
import { cn } from "@/shared/utils/cn";
import type { HomeRowItem } from "@/shared/types/tmdb";

const SLIDE_INTERVAL = 8000;
const TRANSITION_DURATION = 700;

function backdropSources(path: string | null) {
  const small = tmdbBackdrop(path, "w780");
  const large = tmdbBackdrop(path, "w1280");
  if (!small || !large) return null;
  return { src: large, srcSet: `${small} 780w, ${large} 1280w` };
}

export function HeroCarousel({ items }: { items: HomeRowItem[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [current, setCurrent] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const count = items.length;

  // Restarts on every slide change, so manual navigation resets the timer.
  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = setTimeout(() => setCurrent((index) => (index + 1) % count), SLIDE_INTERVAL);
    return () => clearTimeout(timer);
  }, [count, paused, current]);

  const index = current < count ? current : 0;
  const item = items[index];
  if (!item) return null;

  const goTo = (next: number) => setCurrent((next + count) % count);
  const detailPath =
    item.stream_type === "vod" ? `/movies/${item.stream_id}` : `/series/${item.stream_id}`;
  const playPath = item.stream_type === "vod" ? `/movies/${item.stream_id}/play` : detailPath;

  const arrowClass =
    "absolute top-1/2 z-[4] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition-opacity hover:bg-white/20 cursor-pointer opacity-0 group-hover/carousel:opacity-100 group-focus-within/carousel:opacity-100 focus-visible:opacity-100";

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t("home.featured")}
      className="group/carousel relative flex h-[clamp(32rem,72vh,52rem)] items-end overflow-hidden"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      {/* Backdrops — crossfade */}
      {items.map((slide, slideIndex) => {
        const sources = backdropSources(slide.backdrop_path);
        return (
          <div
            key={`${slide.media_type}-${slide.tmdb_id}`}
            className="absolute inset-0 transition-opacity ease-in-out"
            style={{
              transitionDuration: `${TRANSITION_DURATION}ms`,
              opacity: slideIndex === index ? 1 : 0,
              zIndex: slideIndex === index ? 1 : 0,
            }}
            aria-hidden={slideIndex !== index}
          >
            {sources ? (
              <img
                src={sources.src}
                srcSet={sources.srcSet}
                sizes="100vw"
                alt=""
                className="h-full w-full object-cover"
                loading={slideIndex < 2 ? "eager" : "lazy"}
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-bg-tertiary via-bg-secondary to-bg-primary" />
            )}
          </div>
        );
      })}

      <div className="absolute inset-0 z-[2] bg-gradient-to-t from-bg-primary via-[#0D0D0DCC] via-[45%] to-transparent" />
      <div className="absolute inset-0 z-[2] bg-gradient-to-r from-[#0D0D0DB3] via-[#0D0D0D66] via-30% to-transparent" />

      {/* Content — re-animates on each slide */}
      <div
        key={index}
        className="relative z-[3] w-full max-w-[min(40rem,55vw)] px-page pb-16 animate-page-in"
      >
        <h1 className="mb-3 text-[clamp(2rem,3.2vw,3.75rem)] font-bold leading-tight text-text-primary [text-shadow:0_2px_12px_rgba(0,0,0,0.5)]">
          {item.title}
        </h1>

        <div className="mb-3 flex items-center gap-2">
          {item.vote_average > 0 && (
            <span className="flex items-center gap-1 text-sm text-yellow-400">
              <Star size={14} className="fill-yellow-400" />
              {item.vote_average.toFixed(1)}
            </span>
          )}
          {item.release_date && (
            <span className="rounded bg-white/10 px-2.5 py-1 text-xs text-text-muted">
              {item.release_date.split("-")[0]}
            </span>
          )}
          <span className="rounded bg-white/10 px-2.5 py-1 text-xs uppercase text-text-muted">
            {item.media_type === "movie" ? t("nav.movies") : t("nav.series")}
          </span>
        </div>

        {item.overview && (
          <p className="mb-6 line-clamp-3 text-sm leading-relaxed text-text-secondary">
            {item.overview}
          </p>
        )}

        <div className="flex items-center gap-4">
          <Button size="lg" onClick={() => navigate({ to: playPath })} data-autofocus>
            <Play size={18} className="fill-current" />
            {t("movies.play")}
          </Button>
          <Button variant="glass" size="lg" onClick={() => navigate({ to: detailPath })}>
            <Info size={18} />
            {t("home.more_info")}
          </Button>
        </div>
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={() => goTo(index - 1)}
            aria-label={t("home.previous_slide")}
            className={cn(arrowClass, "left-4")}
          >
            <ChevronLeft size={22} />
          </button>
          <button
            type="button"
            onClick={() => goTo(index + 1)}
            aria-label={t("home.next_slide")}
            className={cn(arrowClass, "right-4")}
          >
            <ChevronRight size={22} />
          </button>

          <div className="absolute bottom-6 left-1/2 z-[4] flex -translate-x-1/2 items-center gap-2">
            {items.map((slide, dotIndex) => (
              <button
                key={`${slide.media_type}-${slide.tmdb_id}`}
                type="button"
                tabIndex={-1}
                data-nav-ignore
                onClick={() => goTo(dotIndex)}
                aria-label={t("home.go_to_slide", { index: dotIndex + 1, count })}
                aria-current={dotIndex === index}
                className="group/dot relative py-2 cursor-pointer"
              >
                <span
                  className={cn(
                    "block h-1.5 rounded-full transition-all duration-300",
                    dotIndex === index
                      ? "w-8 bg-white/30"
                      : "w-1.5 bg-white/30 group-hover/dot:bg-white/60",
                  )}
                />
                {dotIndex === index && (
                  <span
                    key={`${index}-${paused}`}
                    className="absolute left-0 top-2 h-1.5 rounded-full bg-white"
                    style={
                      paused
                        ? { width: "100%" }
                        : { animation: `carousel-progress ${SLIDE_INTERVAL}ms linear forwards` }
                    }
                  />
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
