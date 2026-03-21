import { useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ChevronLeft, Play, Clock, Calendar, Star, Heart, RotateCcw } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../shared/components/Button";
import { CastCard } from "../../../shared/components/CastCard";
import { ContentCard } from "../../home/components/ContentCard";
import { SourcePickerSheet } from "../../../shared/components/SourcePickerSheet";
import { SeriesDetailSkeleton } from "../components/SeriesDetailSkeleton";
import { cn } from "../../../shared/utils/cn";
import { useSeriesInfo, useTmdbTvDetail } from "../hooks/useSeries";
import { useProfileStore } from "../../../shared/stores/profileStore";
import { tmdbBackdrop } from "../../../shared/utils/tmdb";
import type { StreamSourceInfo, WatchProgress } from "../../../shared/types/tmdb";

export function SeriesDetailPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { seriesId } = useParams({ strict: false }) as { seriesId: string };
  const activeProfile = useProfileStore((s) => s.activeProfile);
  const { data: seriesInfo, isLoading: isLoadingSeries } = useSeriesInfo(
    seriesId ? Number(seriesId) : undefined,
  );
  const [selectedSeason, setSelectedSeason] = useState<string | null>(null);
  const [showSourcePicker, setShowSourcePicker] = useState(false);

  const tmdbId = seriesInfo?.info?.tmdb;
  const hasTmdbId = !!tmdbId && tmdbId !== "0" && tmdbId !== "";
  const { data: tmdbDetail, isLoading: isLoadingTmdb } = useTmdbTvDetail(tmdbId);

  // Fetch alternative sources for same TMDB ID
  const { data: altSources } = useQuery({
    queryKey: ["sources-for-tmdb", activeProfile?.id, tmdbId, "tv"],
    queryFn: () =>
      invoke<StreamSourceInfo[]>("get_sources_for_tmdb_id", {
        profileId: activeProfile!.id,
        tmdbId: Number(tmdbId),
        mediaType: "tv",
      }),
    enabled: !!activeProfile?.id && hasTmdbId,
  });

  const { data: isFav } = useQuery({
    queryKey: ["is-favorite", activeProfile?.id, seriesId, "series"],
    queryFn: () =>
      invoke<boolean>("is_favorite", {
        profileId: activeProfile!.id,
        streamId: Number(seriesId),
        streamType: "series",
      }),
    enabled: !!activeProfile?.id && !!seriesId,
  });

  const { data: watchProgress } = useQuery({
    queryKey: ["watch-progress", activeProfile?.id, seriesId, "series"],
    queryFn: () =>
      invoke<WatchProgress | null>("get_watch_progress", {
        profileId: activeProfile!.id,
        streamId: Number(seriesId),
        streamType: "series",
      }),
    enabled: !!activeProfile?.id && !!seriesId,
  });

  const hasProgress =
    watchProgress &&
    watchProgress.progress > 30 &&
    watchProgress.duration > 0 &&
    watchProgress.progress / watchProgress.duration < 0.9;

  const handleToggleFavorite = async () => {
    if (!activeProfile?.id || !seriesId) return;
    await invoke("toggle_favorite", {
      profileId: activeProfile.id,
      streamId: Number(seriesId),
      streamType: "series",
    });
    queryClient.invalidateQueries({ queryKey: ["is-favorite", activeProfile.id, seriesId, "series"] });
    queryClient.invalidateQueries({ queryKey: ["favorites-list"] });
  };

  // Show skeleton until Xtream data is loaded AND TMDB has settled
  const tmdbSettled = !hasTmdbId || !isLoadingTmdb;
  if (isLoadingSeries || !seriesInfo || !tmdbSettled) {
    return <SeriesDetailSkeleton />;
  }

  const info = seriesInfo.info;
  const seasons = Object.keys(seriesInfo.episodes).sort(
    (a, b) => Number(a) - Number(b),
  );
  const activeSeason = selectedSeason || seasons[0] || "1";
  const episodes = seriesInfo.episodes[activeSeason] || [];

  const hasMultipleSources = altSources && altSources.length > 1;

  // Prefer TMDB data
  const backdrop = tmdbDetail
    ? tmdbBackdrop(tmdbDetail.backdrop_path, "original")
    : info.backdrop_path?.[0] || info.cover;
  const overview = tmdbDetail?.overview || info.plot || "";
  const rating = tmdbDetail?.vote_average;
  const genres = tmdbDetail?.genres;

  return (
    <div className="h-full overflow-y-auto" data-scroll-container>
      {/* Hero */}
      <div className="relative h-[320px]">
        {backdrop && (
          <img
            src={backdrop}
            alt={info.name}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-bg-primary via-bg-primary/60 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-bg-primary/80 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-bg-primary/30 to-transparent" />

        <button
          onClick={() => navigate({ to: "/series" })}
          className="absolute top-24 left-6 z-10 w-10 h-10 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/20 transition-colors cursor-pointer"
        >
          <ChevronLeft size={22} />
        </button>

        <div className="absolute bottom-0 left-0 right-0 p-12 max-w-xl">
          <h1
            className="text-4xl font-bold mb-3"
            style={{ textShadow: "0 2px 12px rgba(0,0,0,0.5)" }}
          >
            {tmdbDetail?.name || info.name}
          </h1>
          <div className="flex items-center gap-3 text-sm mb-4">
            {rating != null && rating > 0 && (
              <span className="flex items-center gap-1 text-yellow-400">
                <Star size={14} className="fill-yellow-400" />
                {rating.toFixed(1)}
              </span>
            )}
            {genres
              ? genres.slice(0, 3).map((g) => (
                  <span
                    key={g.id}
                    className="text-xs text-text-secondary bg-white/10 px-2 py-0.5 rounded"
                  >
                    {g.name}
                  </span>
                ))
              : info.genre && (
                  <span className="text-text-secondary">{info.genre}</span>
                )}
            {info.episode_run_time && (
              <span className="flex items-center gap-1.5 text-text-secondary">
                <Clock size={14} />
                {info.episode_run_time} min
              </span>
            )}
            {seasons.length > 0 && (
              <span className="text-text-secondary">
                {tmdbDetail?.number_of_seasons || seasons.length}{" "}
                {t("series.season")}
                {(tmdbDetail?.number_of_seasons || seasons.length) > 1
                  ? "s"
                  : ""}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {episodes.length > 0 && (
              <Button
                variant="primary"
                size="xl"
                onClick={() => {
                  if (hasMultipleSources) {
                    setShowSourcePicker(true);
                  } else {
                    navigate({
                      to: "/series/$seriesId/$episodeId",
                      params: {
                        seriesId: String(seriesId),
                        episodeId: String(episodes[0].id),
                      },
                    });
                  }
                }}
              >
                <Play size={20} className="mr-2" />
                {hasProgress ? t("movies.resume") : `${t("series.episode")} 1`}
              </Button>
            )}
            {hasProgress && episodes.length > 0 && (
              <Button
                variant="secondary"
                size="xl"
                onClick={() => {
                  invoke("save_watch_progress", {
                    profileId: activeProfile?.id,
                    streamId: Number(seriesId),
                    streamType: "series",
                    progress: 0,
                    duration: watchProgress!.duration,
                  }).then(() => {
                    queryClient.invalidateQueries({
                      queryKey: ["watch-progress", activeProfile?.id, seriesId, "series"],
                    });
                    navigate({
                      to: "/series/$seriesId/$episodeId",
                      params: {
                        seriesId: String(seriesId),
                        episodeId: String(episodes[0].id),
                      },
                    });
                  });
                }}
              >
                <RotateCcw size={18} className="mr-2" />
                {t("movies.restart")}
              </Button>
            )}
            <button
              onClick={handleToggleFavorite}
              className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Heart
                size={20}
                className={isFav ? "text-accent fill-accent" : "text-white"}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Source picker bottom sheet */}
      {hasMultipleSources && (
        <SourcePickerSheet
          open={showSourcePicker}
          onClose={() => setShowSourcePicker(false)}
          sources={altSources}
          onSelect={(streamId) => {
            setShowSourcePicker(false);
            navigate({
              to: "/series/$seriesId/$episodeId",
              params: {
                seriesId: String(streamId),
                episodeId: String(episodes[0]?.id ?? ""),
              },
            });
          }}
        />
      )}

      {/* Content */}
      <div className="px-12 py-8">
        {overview && (
          <p className="text-text-secondary leading-relaxed max-w-3xl mb-8">
            {overview}
          </p>
        )}

        {/* Cast section (TMDB) */}
        {tmdbDetail?.cast && tmdbDetail.cast.length > 0 && (
          <div className="mb-8">
            <h3 className="text-lg font-semibold text-text-primary mb-4">
              {t("series.cast")}
            </h3>
            <div className="flex gap-5 overflow-x-auto scrollbar-hide pb-2">
              {tmdbDetail.cast.map((member) => (
                <CastCard key={member.id} member={member} />
              ))}
            </div>
          </div>
        )}

        {/* Season tabs */}
        {seasons.length > 1 && (
          <div className="flex gap-0 mb-6 border-b border-border">
            {seasons.map((season) => (
              <button
                key={season}
                onClick={() => setSelectedSeason(season)}
                className={cn(
                  "px-5 py-3 text-sm font-medium transition-all duration-200 cursor-pointer relative",
                  activeSeason === season
                    ? "text-text-primary"
                    : "text-text-muted hover:text-text-secondary",
                )}
              >
                {t("series.season")} {season}
                {activeSeason === season && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent" />
                )}
              </button>
            ))}
          </div>
        )}

        {/* Episode list */}
        <div className="divide-y divide-border">
          {episodes.map((ep) => (
            <button
              key={ep.id}
              onClick={() =>
                navigate({
                  to: "/series/$seriesId/$episodeId",
                  params: {
                    seriesId: String(seriesId),
                    episodeId: String(ep.id),
                  },
                })
              }
              className="w-full flex items-center gap-4 py-4 hover:bg-surface-hover transition-colors group cursor-pointer text-left"
            >
              <div className="w-[220px] h-[124px] bg-bg-secondary rounded-lg overflow-hidden shrink-0 relative">
                {ep.info?.movie_image ? (
                  <img
                    src={ep.info.movie_image}
                    alt={ep.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Play size={20} className="text-text-muted" />
                  </div>
                )}
                <span className="absolute top-2 left-2 text-[10px] font-bold text-white bg-black/70 px-1.5 py-0.5 rounded">
                  E{String(ep.episode_num).padStart(2, "0")}
                </span>
                <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/40 transition-colors">
                  <div className="w-10 h-10 rounded-full bg-white/80 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Play
                      size={16}
                      className="text-black ml-0.5"
                      fill="black"
                    />
                  </div>
                </div>
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-base font-semibold text-text-primary truncate mb-1">
                  {ep.title}
                </p>
                <div className="flex items-center gap-3 text-xs text-text-muted mb-2">
                  {ep.info?.duration && (
                    <span className="flex items-center gap-1">
                      <Clock size={10} />
                      {ep.info.duration}
                    </span>
                  )}
                  {ep.info?.air_date && (
                    <span className="flex items-center gap-1">
                      <Calendar size={10} />
                      {ep.info.air_date}
                    </span>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Similar content (TMDB) */}
      {tmdbDetail?.similar && tmdbDetail.similar.length > 0 && (
        <div className="px-12 pb-8">
          <h3 className="text-lg font-semibold text-text-primary mb-4">
            {t("home.similar")}
          </h3>
          <div className="flex gap-4 overflow-x-auto scrollbar-hide pb-2">
            {tmdbDetail.similar.map((item) => (
              <ContentCard
                key={`${item.tmdb_id}-${item.stream_type}`}
                item={item}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
