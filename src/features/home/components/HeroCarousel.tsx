import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Play, Info, Star, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "../../../shared/components/Button";
import { tmdbBackdrop } from "../../../shared/utils/tmdb";
import type { HomeRowItem } from "../../../shared/types/tmdb";

const SLIDE_INTERVAL = 8000; // 8s per slide
const TRANSITION_DURATION = 700; // ms

export function HeroCarousel({ items }: { items: HomeRowItem[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [current, setCurrent] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pausedRef = useRef(false);

  const count = items.length;

  const resetTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      if (!pausedRef.current) {
        setCurrent((prev) => (prev + 1) % count);
      }
    }, SLIDE_INTERVAL);
  }, [count]);

  useEffect(() => {
    if (count <= 1) return;
    resetTimer();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [count, resetTimer]);

  // Trigger transition animation
  useEffect(() => {
    setIsTransitioning(true);
    const timer = setTimeout(() => setIsTransitioning(false), TRANSITION_DURATION);
    return () => clearTimeout(timer);
  }, [current]);

  const goTo = (index: number) => {
    setCurrent(index);
    resetTimer();
  };

  const goNext = () => goTo((current + 1) % count);
  const goPrev = () => goTo((current - 1 + count) % count);

  const item = items[current];
  if (!item) return null;

  const detailPath =
    item.stream_type === "vod"
      ? `/movies/${item.stream_id}`
      : `/series/${item.stream_id}`;
  const playerPath =
    item.stream_type === "vod"
      ? `/movies/${item.stream_id}/play`
      : detailPath;

  return (
    <div
      className="relative h-[585px] flex items-end overflow-hidden group/carousel"
      onMouseEnter={() => (pausedRef.current = true)}
      onMouseLeave={() => (pausedRef.current = false)}
    >
      {/* Backdrop images — crossfade */}
      {items.map((slide, index) => {
        const bg = tmdbBackdrop(slide.backdrop_path, "original");
        return (
          <div
            key={slide.tmdb_id}
            className="absolute inset-0 transition-opacity ease-in-out"
            style={{
              transitionDuration: `${TRANSITION_DURATION}ms`,
              opacity: index === current ? 1 : 0,
              zIndex: index === current ? 1 : 0,
            }}
          >
            {bg ? (
              <img
                src={bg}
                alt={slide.title}
                className="w-full h-full object-cover"
                loading={index < 3 ? "eager" : "lazy"}
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-bg-tertiary via-bg-secondary to-bg-primary" />
            )}
          </div>
        );
      })}

      {/* Gradients */}
      <div className="absolute inset-0 z-[2] bg-gradient-to-t from-bg-primary via-[#0D0D0DCC] via-70% to-transparent" />
      <div className="absolute inset-0 z-[2] bg-gradient-to-r from-[#0D0D0DB3] via-[#0D0D0D66] via-30% to-transparent" />

      {/* Content — fade transition */}
      <div
        className="relative z-[3] px-12 pb-8 max-w-[550px] transition-all ease-out"
        style={{
          transitionDuration: `${TRANSITION_DURATION}ms`,
          opacity: isTransitioning ? 0 : 1,
          transform: isTransitioning ? "translateY(12px)" : "translateY(0)",
        }}
      >
        <h1
          className="text-4xl font-bold text-text-primary mb-3"
          style={{ textShadow: "0 2px 12px rgba(0,0,0,0.5)" }}
        >
          {item.title}
        </h1>

        <div className="flex items-center gap-2 mb-3">
          {item.vote_average > 0 && (
            <span className="flex items-center gap-1 text-sm text-yellow-400">
              <Star size={14} className="fill-yellow-400" />
              {item.vote_average.toFixed(1)}
            </span>
          )}
          {item.release_date && (
            <span className="text-xs text-text-muted px-2.5 py-1 bg-white/10 rounded">
              {item.release_date.split("-")[0]}
            </span>
          )}
          <span className="text-xs text-text-muted px-2.5 py-1 bg-white/10 rounded uppercase">
            {item.media_type === "movie" ? t("nav.movies") : t("nav.series")}
          </span>
        </div>

        {item.overview && (
          <p className="text-sm text-text-secondary mb-6 line-clamp-3">
            {item.overview}
          </p>
        )}

        <div className="flex items-center gap-4">
          <Button size="lg" onClick={() => navigate({ to: playerPath })}>
            <Play size={18} className="mr-2" />
            {t("movies.play")}
          </Button>
          <Button
            variant="secondary"
            size="lg"
            onClick={() => navigate({ to: detailPath })}
          >
            <Info size={18} className="mr-2" />
            {t("home.more_info")}
          </Button>
        </div>
      </div>

      {/* Navigation arrows */}
      {count > 1 && (
        <>
          <button
            onClick={goPrev}
            className="absolute left-4 top-1/2 -translate-y-1/2 z-[4] w-10 h-10 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center text-white opacity-0 group-hover/carousel:opacity-100 hover:bg-white/20 transition-all cursor-pointer"
          >
            <ChevronLeft size={22} />
          </button>
          <button
            onClick={goNext}
            className="absolute right-4 top-1/2 -translate-y-1/2 z-[4] w-10 h-10 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center text-white opacity-0 group-hover/carousel:opacity-100 hover:bg-white/20 transition-all cursor-pointer"
          >
            <ChevronRight size={22} />
          </button>
        </>
      )}

      {/* Pagination dots + progress */}
      {count > 1 && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[4] flex items-center gap-2">
          {items.map((_, index) => (
            <button
              key={index}
              onClick={() => goTo(index)}
              className="relative cursor-pointer group/dot"
            >
              <div
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  index === current
                    ? "w-8 bg-white"
                    : "w-1.5 bg-white/30 group-hover/dot:bg-white/60"
                }`}
              />
              {/* Progress bar on active dot */}
              {index === current && !pausedRef.current && (
                <div
                  className="absolute top-0 left-0 h-1.5 rounded-full bg-accent"
                  style={{
                    animation: `carousel-progress ${SLIDE_INTERVAL}ms linear`,
                  }}
                />
              )}
            </button>
          ))}
        </div>
      )}

      {/* Progress bar animation keyframes */}
      <style>{`
        @keyframes carousel-progress {
          from { width: 0; }
          to { width: 100%; }
        }
      `}</style>
    </div>
  );
}
