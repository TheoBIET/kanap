import { useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Play, Star, Clock, Calendar, RotateCcw, Layers } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/shared/components/Button";
import { CastCard } from "@/shared/components/CastCard";
import { ContentCard } from "@/shared/components/ContentCard";
import { SourcePickerSheet } from "@/shared/components/SourcePickerSheet";
import { DetailBackdrop, DetailScaffold, FavoriteButton } from "@/shared/components/DetailScaffold";
import { useGoBack } from "@/shared/hooks/useGoBack";
import { invalidateWatch } from "@/shared/api/invalidate";
import { useCatalogScope } from "@/shared/hooks/useCatalogScope";
import { useFavorites } from "@/shared/hooks/useFavorites";
import { usePrimaryFocus } from "@/shared/hooks/useScreenFocus";
import { isValidTmdbId } from "@/shared/utils/tmdb";
import { MovieDetailSkeleton } from "../components/MovieDetailSkeleton";
import {
  useVodInfo,
  useTmdbMovieDetail,
  useMovieVersions,
  useMovieProgress,
} from "../hooks/useMovies";

/** Keyed by id: navigating between movies starts from a fresh state. */
export function MovieDetailPage() {
  const { vodId } = useParams({ strict: false }) as { vodId: string };
  return <MovieDetail key={vodId} vodId={Number(vodId)} />;
}

function hasResumableProgress(progress: { progress: number; duration: number } | null | undefined) {
  return (
    !!progress &&
    progress.progress > 30 &&
    progress.duration > 0 &&
    progress.progress / progress.duration < 0.9
  );
}

function MovieDetail({ vodId }: { vodId: number }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const goBack = useGoBack("/movies");
  const scope = useCatalogScope();
  const { isFavorite, toggleFavorite } = useFavorites();
  const [showVersions, setShowVersions] = useState(false);

  const vodQuery = useVodInfo(vodId);
  const tmdbId = vodQuery.data?.info?.tmdb_id;
  const hasTmdbId = isValidTmdbId(tmdbId);
  const tmdbQuery = useTmdbMovieDetail(tmdbId);
  const { data: versions } = useMovieVersions(tmdbId);
  const { data: watchProgress } = useMovieProgress(scope.scope?.profileId, vodId);

  const tmdbSettled = !hasTmdbId || !tmdbQuery.isPending;
  const ready = !!vodQuery.data && tmdbSettled;
  usePrimaryFocus(ready);

  const status = vodQuery.isError ? "detail-error" : scope.status;
  const retry = () => {
    if (scope.status === "error") scope.retry();
    else void vodQuery.refetch();
  };

  if ((status === "ready" || status === "loading") && !ready) return <MovieDetailSkeleton />;

  const info = vodQuery.data?.info;
  const tmdbDetail = tmdbQuery.data;
  const hasVersions = (versions?.length ?? 0) > 1;
  const canResume = hasResumableProgress(watchProgress);

  const play = (streamId = vodId) =>
    navigate({ to: "/movies/$vodId/play", params: { vodId: String(streamId) } });

  const restart = async () => {
    if (!scope.scope) return;
    await invoke("save_watch_progress", {
      profileId: scope.scope.profileId,
      streamId: vodId,
      streamType: "vod",
      progress: 0,
      duration: watchProgress?.duration ?? 0,
    }).catch(() => undefined);
    await invalidateWatch(queryClient, scope.scope.profileId);
    void play();
  };

  const year = (tmdbDetail?.release_date || info?.releasedate || "").split("-")[0];
  const overview = tmdbDetail?.overview || info?.description || info?.plot || "";
  const rating = tmdbDetail?.vote_average;
  const runtime = tmdbDetail?.runtime;
  const genres = tmdbDetail?.genres;
  const title = tmdbDetail?.title || info?.name || "";

  return (
    <DetailScaffold
      status={status}
      error={scope.error ?? vodQuery.error}
      onRetry={retry}
      onBack={goBack}
    >
      {info && (
        <>
          <section className="relative flex h-[clamp(28rem,68vh,48rem)] items-end">
            <DetailBackdrop
              tmdbPath={tmdbDetail?.backdrop_path}
              url={info.backdrop_path?.[0] || info.cover_big || info.movie_image}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-bg-primary via-bg-primary/60 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-bg-primary/85 via-bg-primary/30 to-transparent" />

            <div className="relative w-full max-w-[min(46rem,60vw)] px-page pb-12 animate-page-in">
              {tmdbDetail?.tagline && (
                <p className="mb-2 text-sm italic text-text-muted">{tmdbDetail.tagline}</p>
              )}
              <h1 className="mb-3 text-[clamp(2rem,3.2vw,3.75rem)] font-bold leading-tight [text-shadow:0_2px_12px_rgba(0,0,0,0.5)]">
                {title}
              </h1>

              <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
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
                    {runtime ? t("common.minutes", { count: runtime }) : info.duration}
                  </span>
                )}
                {genres
                  ? genres.slice(0, 3).map((genre) => (
                      <span
                        key={genre.id}
                        className="rounded bg-white/10 px-2 py-0.5 text-xs text-text-secondary"
                      >
                        {genre.name}
                      </span>
                    ))
                  : info.genre && <span className="text-text-secondary">{info.genre}</span>}
              </div>

              {overview && (
                <p className="mb-6 line-clamp-3 text-sm leading-relaxed text-text-secondary">
                  {overview}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="primary"
                  size="xl"
                  onClick={() => (hasVersions && !canResume ? setShowVersions(true) : play())}
                  data-autofocus
                >
                  <Play size={20} className="fill-current" />
                  {canResume ? t("movies.resume") : t("movies.play")}
                </Button>
                {canResume && (
                  <Button variant="glass" size="xl" onClick={() => void restart()}>
                    <RotateCcw size={18} />
                    {t("movies.restart")}
                  </Button>
                )}
                {hasVersions && (
                  <Button variant="glass" size="xl" onClick={() => setShowVersions(true)}>
                    <Layers size={18} />
                    {t("movies.versions", { count: versions!.length })}
                  </Button>
                )}
                <FavoriteButton
                  title={title}
                  active={isFavorite("vod", vodId)}
                  onToggle={() => toggleFavorite("vod", vodId)}
                />
              </div>
            </div>
          </section>

          {showVersions && versions && (
            <SourcePickerSheet
              onClose={() => setShowVersions(false)}
              sources={versions}
              currentStreamId={vodId}
              onSelect={(streamId) => {
                setShowVersions(false);
                void play(streamId);
              }}
            />
          )}

          <div className="mx-auto max-w-[160rem] px-page py-8">
            <div className="grid max-w-[72rem] grid-cols-[minmax(0,1fr)_18rem] gap-12">
              <div>
                {overview && (
                  <>
                    <h2 className="mb-3 text-lg font-semibold text-text-primary">
                      {t("movies.synopsis")}
                    </h2>
                    <p className="leading-relaxed text-text-secondary">{overview}</p>
                  </>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  {(
                    genres?.map((genre) => genre.name) ??
                    (info.genre ? info.genre.split(",").map((genre) => genre.trim()) : [])
                  ).map((genre) => (
                    <span
                      key={genre}
                      className="rounded-full bg-white/10 px-3 py-1 text-xs text-text-secondary"
                    >
                      {genre}
                    </span>
                  ))}
                </div>
              </div>

              <dl className="space-y-4">
                {info.director && (
                  <div>
                    <dt className="mb-1 text-xs uppercase tracking-wider text-text-muted">
                      {t("movies.director")}
                    </dt>
                    <dd className="text-sm text-text-primary">{info.director}</dd>
                  </div>
                )}
                {!tmdbDetail?.cast?.length && (info.cast || info.actors) && (
                  <div>
                    <dt className="mb-1 text-xs uppercase tracking-wider text-text-muted">
                      {t("movies.cast")}
                    </dt>
                    <dd className="text-sm text-text-primary">{info.cast || info.actors}</dd>
                  </div>
                )}
                {info.country && (
                  <div>
                    <dt className="mb-1 text-xs uppercase tracking-wider text-text-muted">
                      {t("movies.country")}
                    </dt>
                    <dd className="text-sm text-text-primary">{info.country}</dd>
                  </div>
                )}
              </dl>
            </div>
          </div>

          {tmdbDetail?.cast && tmdbDetail.cast.length > 0 && (
            <section className="mx-auto max-w-[160rem] px-page pb-8">
              <h2 className="mb-4 text-lg font-semibold text-text-primary">{t("movies.cast")}</h2>
              <div className="flex gap-5 overflow-x-auto pb-2 scrollbar-hide">
                {tmdbDetail.cast.map((member) => (
                  <CastCard key={member.id} member={member} />
                ))}
              </div>
            </section>
          )}

          {tmdbDetail?.similar && tmdbDetail.similar.length > 0 && (
            <section className="mx-auto max-w-[160rem] px-page pb-12">
              <h2 className="mb-4 text-lg font-semibold text-text-primary">{t("home.similar")}</h2>
              <div className="scroll-row flex gap-4 overflow-x-auto scrollbar-hide">
                {tmdbDetail.similar.map((item) => (
                  <ContentCard key={`${item.stream_type}-${item.stream_id}`} item={item} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </DetailScaffold>
  );
}
