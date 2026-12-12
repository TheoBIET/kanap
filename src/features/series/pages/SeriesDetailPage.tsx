import { useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Play, Clock, Calendar, Star, RotateCcw, Layers } from "lucide-react";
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
import { cn } from "@/shared/utils/cn";
import { isValidTmdbId } from "@/shared/utils/tmdb";
import { SeriesDetailSkeleton } from "../components/SeriesDetailSkeleton";
import {
  useSeriesInfo,
  useTmdbTvDetail,
  useSeriesVersions,
  useSeriesProgress,
} from "../hooks/useSeries";
import { episodeCode, orderedEpisodes, planPlayback } from "../utils/playback";

/** Keyed by id: the selected season never leaks into another series. */
export function SeriesDetailPage() {
  const { seriesId } = useParams({ strict: false }) as { seriesId: string };
  return <SeriesDetail key={seriesId} seriesId={Number(seriesId)} />;
}

function SeriesDetail({ seriesId }: { seriesId: number }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const goBack = useGoBack("/series");
  const scope = useCatalogScope();
  const { isFavorite, toggleFavorite } = useFavorites();
  const [selectedSeason, setSelectedSeason] = useState<string | null>(null);
  const [showVersions, setShowVersions] = useState(false);

  const seriesQuery = useSeriesInfo(seriesId);
  const tmdbId = seriesQuery.data?.info?.tmdb;
  const hasTmdbId = isValidTmdbId(tmdbId);
  const tmdbQuery = useTmdbTvDetail(tmdbId);
  const { data: versions } = useSeriesVersions(tmdbId);
  const progressQuery = useSeriesProgress(scope.scope?.profileId, seriesId);

  const tmdbSettled = !hasTmdbId || !tmdbQuery.isPending;
  const ready = !!seriesQuery.data && tmdbSettled && !progressQuery.isPending;
  usePrimaryFocus(ready);

  const status = seriesQuery.isError ? "detail-error" : scope.status;
  const retry = () => {
    if (scope.status === "error") scope.retry();
    else void seriesQuery.refetch();
  };

  if ((status === "ready" || status === "loading") && !ready) return <SeriesDetailSkeleton />;

  const seriesInfo = seriesQuery.data;
  const info = seriesInfo?.info;
  const tmdbDetail = tmdbQuery.data;
  const episodesBySeason = seriesInfo?.episodes ?? {};
  const seasons = Object.keys(episodesBySeason).sort((a, b) => Number(a) - Number(b));
  const plan = planPlayback(episodesBySeason, progressQuery.data);
  // Default to the season of the episode the main button plays.
  const activeSeason =
    (selectedSeason && seasons.includes(selectedSeason) ? selectedSeason : null) ??
    (plan ? String(plan.episode.season) : null) ??
    seasons[0];
  const episodes = (activeSeason && episodesBySeason[activeSeason]) || [];
  const seasonCount = tmdbDetail?.number_of_seasons || seasons.length;
  const hasVersions = (versions?.length ?? 0) > 1;
  const title = tmdbDetail?.name || info?.name || "";

  const playEpisode = (episodeId: string | number) =>
    navigate({
      to: "/series/$seriesId/$episodeId",
      params: { seriesId: String(seriesId), episodeId: String(episodeId) },
    });

  const startOver = async () => {
    const first = orderedEpisodes(episodesBySeason)[0];
    if (!scope.scope || !first) return;
    // "series" with progress 0 clears the episode history of this series.
    await invoke("save_watch_progress", {
      profileId: scope.scope.profileId,
      streamId: seriesId,
      streamType: "series",
      progress: 0,
      duration: 0,
    }).catch(() => undefined);
    await invalidateWatch(queryClient, scope.scope.profileId);
    void playEpisode(first.id);
  };

  const playLabel = plan
    ? {
        start: t("series.play_episode", { code: episodeCode(plan.episode) }),
        resume: t("series.resume_episode", { code: episodeCode(plan.episode) }),
        next: t("series.next_episode", { code: episodeCode(plan.episode) }),
      }[plan.kind]
    : "";

  return (
    <DetailScaffold
      status={status}
      error={scope.error ?? seriesQuery.error}
      onRetry={retry}
      onBack={goBack}
    >
      {info && (
        <>
          <section className="relative flex h-[clamp(28rem,68vh,48rem)] items-end">
            <DetailBackdrop
              tmdbPath={tmdbDetail?.backdrop_path}
              url={info.backdrop_path?.[0] || info.cover}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-bg-primary via-bg-primary/60 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-bg-primary/85 via-bg-primary/30 to-transparent" />

            <div className="relative w-full max-w-[min(46rem,60vw)] px-page pb-12 animate-page-in">
              <h1 className="mb-3 text-[clamp(2rem,3.2vw,3.75rem)] font-bold leading-tight [text-shadow:0_2px_12px_rgba(0,0,0,0.5)]">
                {title}
              </h1>
              <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
                {tmdbDetail?.vote_average != null && tmdbDetail.vote_average > 0 && (
                  <span className="flex items-center gap-1 text-yellow-400">
                    <Star size={14} className="fill-yellow-400" />
                    {tmdbDetail.vote_average.toFixed(1)}
                  </span>
                )}
                {tmdbDetail?.genres
                  ? tmdbDetail.genres.slice(0, 3).map((genre) => (
                      <span
                        key={genre.id}
                        className="rounded bg-white/10 px-2 py-0.5 text-xs text-text-secondary"
                      >
                        {genre.name}
                      </span>
                    ))
                  : info.genre && <span className="text-text-secondary">{info.genre}</span>}
                {info.episode_run_time && (
                  <span className="flex items-center gap-1.5 text-text-secondary">
                    <Clock size={14} />
                    {t("common.minutes", { count: Number(info.episode_run_time) || 0 })}
                  </span>
                )}
                {seasonCount > 0 && (
                  <span className="text-text-secondary">
                    {t("series.season_count", { count: seasonCount })}
                  </span>
                )}
              </div>

              {(tmdbDetail?.overview || info.plot) && (
                <p className="mb-6 line-clamp-3 text-sm leading-relaxed text-text-secondary">
                  {tmdbDetail?.overview || info.plot}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                {plan && (
                  <Button
                    variant="primary"
                    size="xl"
                    onClick={() => playEpisode(plan.episode.id)}
                    data-autofocus
                  >
                    <Play size={20} className="fill-current" />
                    {playLabel}
                  </Button>
                )}
                {plan && plan.kind !== "start" && (
                  <Button variant="glass" size="xl" onClick={() => void startOver()}>
                    <RotateCcw size={18} />
                    {t("series.start_over")}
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
                  active={isFavorite("series", seriesId)}
                  onToggle={() => toggleFavorite("series", seriesId)}
                />
              </div>
            </div>
          </section>

          {showVersions && versions && (
            <SourcePickerSheet
              onClose={() => setShowVersions(false)}
              sources={versions}
              currentStreamId={seriesId}
              onSelect={(streamId) => {
                setShowVersions(false);
                // Another version is another series: open its own page.
                if (streamId !== seriesId) {
                  void navigate({
                    to: "/series/$seriesId",
                    params: { seriesId: String(streamId) },
                  });
                }
              }}
            />
          )}

          <div className="mx-auto max-w-[160rem] px-page py-8">
            {tmdbDetail?.cast && tmdbDetail.cast.length > 0 && (
              <section className="mb-10">
                <h2 className="mb-4 text-lg font-semibold text-text-primary">{t("series.cast")}</h2>
                <div className="flex gap-5 overflow-x-auto pb-2 scrollbar-hide">
                  {tmdbDetail.cast.map((member) => (
                    <CastCard key={member.id} member={member} />
                  ))}
                </div>
              </section>
            )}

            {seasons.length > 1 && (
              <div
                role="tablist"
                aria-label={t("series.seasons")}
                className="scroll-row mb-6 flex gap-2 overflow-x-auto scrollbar-hide"
              >
                {seasons.map((season) => (
                  <button
                    key={season}
                    type="button"
                    role="tab"
                    aria-selected={activeSeason === season}
                    onClick={() => setSelectedSeason(season)}
                    className={cn(
                      "h-10 shrink-0 rounded-full border px-5 text-sm font-medium transition-colors cursor-pointer",
                      activeSeason === season
                        ? "border-white bg-white text-black"
                        : "border-white/[0.08] bg-white/[0.04] text-text-secondary hover:bg-white/[0.08] hover:text-text-primary",
                    )}
                  >
                    {t("series.season")} {season}
                  </button>
                ))}
              </div>
            )}

            {episodes.length === 0 ? (
              <p className="py-12 text-center text-text-muted">{t("series.no_episodes")}</p>
            ) : (
              <ol className="max-w-[90rem] space-y-1">
                {episodes.map((episode) => {
                  const isNext = plan?.episode.id === episode.id;
                  return (
                    <li key={episode.id}>
                      <Link
                        to="/series/$seriesId/$episodeId"
                        params={{ seriesId: String(seriesId), episodeId: String(episode.id) }}
                        className="focus-soft group flex w-full items-center gap-5 rounded-xl p-3 text-left transition-colors hover:bg-surface-hover"
                      >
                        <div className="relative aspect-video w-[14rem] shrink-0 overflow-hidden rounded-lg bg-bg-secondary">
                          {episode.info?.movie_image ? (
                            <img
                              src={episode.info.movie_image}
                              alt=""
                              className="h-full w-full object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <Play size={20} className="text-text-muted" />
                            </div>
                          )}
                          <span className="absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[0.625rem] font-bold text-white">
                            E{String(episode.episode_num).padStart(2, "0")}
                          </span>
                          <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/40 group-focus-visible:bg-black/40">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/85 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                              <Play size={16} className="ml-0.5 fill-black text-black" />
                            </div>
                          </div>
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="mb-1 truncate text-base font-semibold text-text-primary">
                            {episode.title}
                          </p>
                          <div className="flex items-center gap-3 text-xs text-text-muted">
                            {isNext && plan && plan.kind !== "start" && (
                              <span className="rounded bg-accent/20 px-1.5 py-0.5 font-medium text-accent">
                                {plan.kind === "resume"
                                  ? t("series.in_progress")
                                  : t("series.up_next")}
                              </span>
                            )}
                            {episode.info?.duration && (
                              <span className="flex items-center gap-1">
                                <Clock size={10} />
                                {episode.info.duration}
                              </span>
                            )}
                            {episode.info?.air_date && (
                              <span className="flex items-center gap-1">
                                <Calendar size={10} />
                                {episode.info.air_date}
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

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
