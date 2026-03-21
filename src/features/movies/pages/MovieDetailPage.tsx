import { useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Play, ChevronLeft, Star, Clock, Calendar, Heart, RotateCcw } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../shared/components/Button";
import { CastCard } from "../../../shared/components/CastCard";
import { ContentCard } from "../../home/components/ContentCard";
import { SourcePickerSheet } from "../../../shared/components/SourcePickerSheet";
import { MovieDetailSkeleton } from "../components/MovieDetailSkeleton";
import { useVodInfo, useTmdbMovieDetail } from "../hooks/useMovies";
import { useProfileStore } from "../../../shared/stores/profileStore";
import { tmdbBackdrop } from "../../../shared/utils/tmdb";
import type { StreamSourceInfo, WatchProgress } from "../../../shared/types/tmdb";

export function MovieDetailPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { vodId } = useParams({ strict: false }) as { vodId: string };
  const activeProfile = useProfileStore((s) => s.activeProfile);
  const [showSourcePicker, setShowSourcePicker] = useState(false);

  const { data: vodInfo, isLoading: isLoadingVod } = useVodInfo(
    vodId ? Number(vodId) : undefined,
  );

  const tmdbId = vodInfo?.info?.tmdb_id;
  const hasTmdbId = !!tmdbId && tmdbId !== "0" && tmdbId !== "";
  const { data: tmdbDetail, isLoading: isLoadingTmdb } = useTmdbMovieDetail(tmdbId);

  // Fetch alternative sources for same TMDB ID
  const { data: altSources } = useQuery({
    queryKey: ["sources-for-tmdb", activeProfile?.id, tmdbId, "movie"],
    queryFn: () =>
      invoke<StreamSourceInfo[]>("get_sources_for_tmdb_id", {
        profileId: activeProfile!.id,
        tmdbId: Number(tmdbId),
        mediaType: "movie",
      }),
    enabled: !!activeProfile?.id && hasTmdbId,
  });

  const { data: isFav } = useQuery({
    queryKey: ["is-favorite", activeProfile?.id, vodId, "vod"],
    queryFn: () =>
      invoke<boolean>("is_favorite", {
        profileId: activeProfile!.id,
        streamId: Number(vodId),
        streamType: "vod",
      }),
    enabled: !!activeProfile?.id && !!vodId,
  });

  const { data: watchProgress } = useQuery({
    queryKey: ["watch-progress", activeProfile?.id, vodId, "vod"],
    queryFn: () =>
      invoke<WatchProgress | null>("get_watch_progress", {
        profileId: activeProfile!.id,
        streamId: Number(vodId),
        streamType: "vod",
      }),
    enabled: !!activeProfile?.id && !!vodId,
  });

  const hasProgress =
    watchProgress &&
    watchProgress.progress > 30 &&
    watchProgress.duration > 0 &&
    watchProgress.progress / watchProgress.duration < 0.9;

  const handleToggleFavorite = async () => {
    if (!activeProfile?.id || !vodId) return;
    await invoke("toggle_favorite", {
      profileId: activeProfile.id,
      streamId: Number(vodId),
      streamType: "vod",
    });
    queryClient.invalidateQueries({ queryKey: ["is-favorite", activeProfile.id, vodId, "vod"] });
    queryClient.invalidateQueries({ queryKey: ["favorites-list"] });
  };

  // Show skeleton until Xtream data is loaded AND TMDB has settled
  const tmdbSettled = !hasTmdbId || !isLoadingTmdb;
  if (isLoadingVod || !vodInfo || !tmdbSettled) {
    return <MovieDetailSkeleton />;
  }

  const info = vodInfo.info;
  const hasMultipleSources = altSources && altSources.length > 1;

  // Prefer TMDB data when available
  const backdrop = tmdbDetail
    ? tmdbBackdrop(tmdbDetail.backdrop_path, "original")
    : info.backdrop_path?.[0] || info.cover_big || info.movie_image;
  const year = tmdbDetail?.release_date
    ? tmdbDetail.release_date.split("-")[0]
    : info.releasedate
      ? info.releasedate.split("-")[0]
      : "";
  const overview = tmdbDetail?.overview || info.description || info.plot || "";
  const rating = tmdbDetail?.vote_average;
  const runtime = tmdbDetail?.runtime;
  const genres = tmdbDetail?.genres;
  const tagline = tmdbDetail?.tagline;

  const handlePlay = () => {
    if (hasMultipleSources) {
      setShowSourcePicker(true);
    } else {
      navigate({
        to: "/movies/$vodId/play",
        params: { vodId: String(vodId) },
      });
    }
  };

  const handleSourceSelect = (streamId: number) => {
    setShowSourcePicker(false);
    navigate({
      to: "/movies/$vodId/play",
      params: { vodId: String(streamId) },
    });
  };

  return (
    <div className="h-full overflow-y-auto" data-scroll-container>
      {/* Hero */}
      <div className="relative h-[400px]">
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
          onClick={() => navigate({ to: "/movies" })}
          className="absolute top-24 left-6 z-10 w-10 h-10 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/20 transition-colors cursor-pointer"
        >
          <ChevronLeft size={22} />
        </button>

        <div className="absolute bottom-0 left-0 right-0 p-12 max-w-xl">
          {tagline && (
            <p className="text-sm text-text-muted italic mb-2">{tagline}</p>
          )}
          <h1
            className="text-4xl font-bold mb-3"
            style={{ textShadow: "0 2px 12px rgba(0,0,0,0.5)" }}
          >
            {tmdbDetail?.title || info.name}
          </h1>

          <div className="flex items-center gap-3 text-sm mb-4">
            {rating != null && rating > 0 && (
              <span className="flex items-center gap-1 text-yellow-400">
                <Star size={14} className="fill-yellow-400" />
                {rating.toFixed(1)}
              </span>
            )}
            {year && (
              <span className="flex items-center gap-1.5 text-text-secondary">
                <Calendar size={14} />
                {year}
              </span>
            )}
            {(runtime || info.duration) && (
              <span className="flex items-center gap-1.5 text-text-secondary">
                <Clock size={14} />
                {runtime ? `${runtime} min` : info.duration}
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
          </div>

          {overview && (
            <p className="text-sm text-text-secondary leading-relaxed line-clamp-3 mb-6">
              {overview}
            </p>
          )}

          <div className="flex items-center gap-3">
            <Button variant="primary" size="xl" onClick={handlePlay}>
              <Play size={20} className="mr-2" />
              {hasProgress ? t("movies.resume") : t("movies.play")}
            </Button>
            {hasProgress && (
              <Button
                variant="secondary"
                size="xl"
                onClick={() => {
                  // Reset progress then play from start
                  invoke("save_watch_progress", {
                    profileId: activeProfile?.id,
                    streamId: Number(vodId),
                    streamType: "vod",
                    progress: 0,
                    duration: watchProgress!.duration,
                  }).then(() => {
                    queryClient.invalidateQueries({
                      queryKey: ["watch-progress", activeProfile?.id, vodId, "vod"],
                    });
                    if (hasMultipleSources) {
                      setShowSourcePicker(true);
                    } else {
                      navigate({
                        to: "/movies/$vodId/play",
                        params: { vodId: String(vodId) },
                      });
                    }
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
          onSelect={handleSourceSelect}
        />
      )}

      {/* Details section */}
      <div className="px-12 py-8">
        <div className="grid grid-cols-[1fr_280px] gap-12 max-w-4xl">
          <div>
            {overview && (
              <>
                <h3 className="text-lg font-semibold text-text-primary mb-3">
                  Synopsis
                </h3>
                <p className="text-text-secondary leading-relaxed">
                  {overview}
                </p>
              </>
            )}
            {genres ? (
              <div className="flex flex-wrap gap-2 mt-4">
                {genres.map((g) => (
                  <span
                    key={g.id}
                    className="text-xs text-text-secondary bg-white/10 px-3 py-1 rounded-full"
                  >
                    {g.name}
                  </span>
                ))}
              </div>
            ) : (
              info.genre && (
                <div className="flex flex-wrap gap-2 mt-4">
                  {info.genre.split(",").map((g) => (
                    <span
                      key={g.trim()}
                      className="text-xs text-text-secondary bg-white/10 px-3 py-1 rounded-full"
                    >
                      {g.trim()}
                    </span>
                  ))}
                </div>
              )
            )}
          </div>

          <div className="space-y-4">
            {info.director && (
              <div>
                <h4 className="text-xs uppercase tracking-wider text-text-muted mb-1">
                  {t("movies.director")}
                </h4>
                <p className="text-sm text-text-primary">{info.director}</p>
              </div>
            )}
            {!tmdbDetail?.cast?.length && (info.cast || info.actors) && (
              <div>
                <h4 className="text-xs uppercase tracking-wider text-text-muted mb-1">
                  {t("movies.cast")}
                </h4>
                <p className="text-sm text-text-primary">
                  {info.cast || info.actors}
                </p>
              </div>
            )}
            {info.country && (
              <div>
                <h4 className="text-xs uppercase tracking-wider text-text-muted mb-1">
                  {t("movies.country")}
                </h4>
                <p className="text-sm text-text-primary">{info.country}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cast section (TMDB) */}
      {tmdbDetail?.cast && tmdbDetail.cast.length > 0 && (
        <div className="px-12 pb-8">
          <h3 className="text-lg font-semibold text-text-primary mb-4">
            {t("movies.cast")}
          </h3>
          <div className="flex gap-5 overflow-x-auto scrollbar-hide pb-2">
            {tmdbDetail.cast.map((member) => (
              <CastCard key={member.id} member={member} />
            ))}
          </div>
        </div>
      )}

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
