import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Film, Play } from "lucide-react";
import type { ContinueWatchingItem } from "@/shared/types/tmdb";
import { resumePath } from "../utils/resumePath";

export function ContinueWatchingCard({ item }: { item: ContinueWatchingItem }) {
  const { t } = useTranslation();
  const progressPercent =
    item.duration > 0 ? Math.min(100, (item.progress / item.duration) * 100) : 0;
  const minutesLeft = Math.max(1, Math.round((item.duration - item.progress) / 60));

  return (
    <Link
      to={resumePath(item)}
      aria-label={t("home.resume_title", { title: item.name })}
      className="group block w-[20rem] shrink-0 rounded-xl focus-none"
    >
      {/* A 2:3 poster on a blurred copy of itself: nothing gets cropped. */}
      <div className="focus-frame relative aspect-video overflow-hidden rounded-xl bg-bg-secondary">
        {item.poster_path ? (
          <>
            <img
              src={item.poster_path}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-125 object-cover opacity-50 blur-2xl"
              loading="lazy"
            />
            <img
              src={item.poster_path}
              alt=""
              className="absolute inset-y-0 left-0 h-full w-auto object-contain shadow-[8px_0_24px_rgba(0,0,0,0.5)]"
              loading="lazy"
            />
          </>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Film size={32} className="text-text-muted/50" />
          </div>
        )}

        <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors duration-300 group-hover:bg-black/30 group-focus-visible:bg-black/30">
          <div className="flex h-12 w-12 scale-90 items-center justify-center rounded-full bg-white/90 opacity-0 transition-all duration-300 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100">
            <Play size={20} className="ml-0.5 fill-bg-primary text-bg-primary" />
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
          <div className="h-full bg-accent" style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

      <div className="mt-2.5 flex items-baseline justify-between gap-3">
        <p className="truncate text-sm text-text-primary">{item.name}</p>
        <span className="shrink-0 text-xs text-text-muted">
          {t("home.minutes_left", { count: minutesLeft })}
        </span>
      </div>
    </Link>
  );
}
