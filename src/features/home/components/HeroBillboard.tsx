import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Play, Info, Star } from "lucide-react";
import { Button } from "../../../shared/components/Button";
import { tmdbBackdrop } from "../../../shared/utils/tmdb";
import type { HomeRowItem } from "../../../shared/types/tmdb";

export function HeroBillboard({ item }: { item: HomeRowItem }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const backdrop = tmdbBackdrop(item.backdrop_path, "original");
  const detailPath =
    item.stream_type === "vod"
      ? `/movies/${item.stream_id}`
      : `/series/${item.stream_id}`;
  const playerPath =
    item.stream_type === "vod"
      ? `/movies/${item.stream_id}/play`
      : detailPath;

  return (
    <div className="relative h-[585px] flex items-end">
      {backdrop && (
        <img
          src={backdrop}
          alt={item.title}
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}
      {!backdrop && (
        <div className="absolute inset-0 bg-gradient-to-br from-bg-tertiary via-bg-secondary to-bg-primary" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-bg-primary via-[#0D0D0DCC] via-70% to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0D0D0DB3] via-[#0D0D0D66] via-30% to-transparent" />

      <div className="relative px-12 pb-8 max-w-[550px]">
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
    </div>
  );
}
