import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { X, Star } from "lucide-react";
import { cn } from "../../../shared/utils/cn";
import { tmdbPoster, tmdbProfile } from "../../../shared/utils/tmdb";
import type {
  MediaTrack,
  PlayerSession,
  SubtitlePreferences,
} from "../../../shared/types/player";

interface PlayerSidePanelProps {
  activePanel: "info" | "subtitles" | "audio";
  session: PlayerSession;
  subtitlePreferences: SubtitlePreferences;
  subtitleTracks: MediaTrack[];
  audioTracks: MediaTrack[];
  selectedSubtitleTrackId: string | null;
  selectedAudioTrackId: string | null;
  onClose: () => void;
  onSelectSubtitle: (trackId: string | null) => void;
  onSelectAudio: (trackId: string) => void;
  onSubtitlePreferenceChange: (patch: Partial<SubtitlePreferences>) => void;
  onSubtitleReset: () => void;
  onZap: (streamId: number) => void;
  onSelectEpisode: (episodeId: string) => void;
  onSelectMovieSimilar: (vodId: number) => void;
  onSelectSeriesSimilar: (seriesId: number) => void;
}

const TEXT_COLORS = [
  "#ffffff",
  "#facc15",
  "#22c55e",
  "#22d3ee",
  "#f472b6",
  "#111111",
];

const BACKGROUND_COLORS = [
  "rgba(0, 0, 0, 0)",
  "rgba(0, 0, 0, 0.5)",
  "rgba(0, 0, 0, 0.8)",
  "rgba(0, 0, 0, 1)",
];

function PanelSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-white/6 pt-5">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-white/45">
        {title}
      </h3>
      {children}
    </section>
  );
}

function RadioList({
  items,
  selectedId,
  onSelect,
}: {
  items: Array<{ id: string; label: string; meta?: string; disabled?: boolean }>;
  selectedId?: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="space-y-2">
      {items.map((item) => (
        <button
          key={item.id}
          onClick={() => !item.disabled && onSelect(item.id)}
          disabled={item.disabled}
          className={cn(
            "flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-left transition-colors",
            item.disabled
              ? "cursor-not-allowed border-white/6 text-white/25"
              : item.id === selectedId
                ? "border-accent/50 bg-accent/12 text-white"
                : "border-white/6 text-white/75 hover:border-white/12 hover:bg-white/[0.04]",
          )}
        >
          <span
            className={cn(
              "mt-1 h-2.5 w-2.5 rounded-full",
              item.id === selectedId ? "bg-accent" : "bg-white/20",
            )}
          />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">{item.label}</span>
            {item.meta && (
              <span className="mt-1 block text-xs text-white/45">{item.meta}</span>
            )}
          </span>
        </button>
      ))}
    </div>
  );
}

export function PlayerSidePanel({
  activePanel,
  session,
  subtitlePreferences,
  subtitleTracks,
  audioTracks,
  selectedSubtitleTrackId,
  selectedAudioTrackId,
  onClose,
  onSelectSubtitle,
  onSelectAudio,
  onSubtitlePreferenceChange,
  onSubtitleReset,
  onZap,
  onSelectEpisode,
  onSelectMovieSimilar,
  onSelectSeriesSimilar,
}: PlayerSidePanelProps) {
  const { t } = useTranslation();
  const [liveSearch, setLiveSearch] = useState("");

  const panelTitle =
    activePanel === "info"
      ? t("player.info")
      : activePanel === "subtitles"
        ? t("player.subtitles")
        : t("player.audio");

  const liveResults =
    session.type === "live"
      ? session.zapping.filter((channel) =>
          channel.name.toLowerCase().includes(liveSearch.toLowerCase()),
        )
      : [];

  const subtitlePreviewStyle = useMemo(() => {
    const fontFamily =
      subtitlePreferences.fontFamily === "serif"
        ? "Georgia, Cambria, 'Times New Roman', serif"
        : subtitlePreferences.fontFamily === "mono"
          ? "'SFMono-Regular', Consolas, monospace"
          : subtitlePreferences.fontFamily === "casual"
            ? "'Comic Sans MS', cursive"
            : subtitlePreferences.fontFamily === "small-caps"
              ? "'Trebuchet MS', sans-serif"
              : "'Helvetica Neue', Arial, sans-serif";

    return {
      color: subtitlePreferences.textColor,
      backgroundColor: subtitlePreferences.backgroundColor,
      fontFamily,
      fontSize: `${Math.max(50, subtitlePreferences.size) / 100}rem`,
      fontVariant:
        subtitlePreferences.fontFamily === "small-caps" ? "small-caps" : undefined,
    } satisfies CSSProperties;
  }, [subtitlePreferences]);

  return (
    <aside className="h-full border-l border-white/10 bg-[#080808]/92 backdrop-blur-2xl shadow-[-24px_0_60px_rgba(0,0,0,0.4)]">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-white/8 px-6 py-5">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/40">
              Xtreamify
            </p>
            <h2 className="mt-1 text-xl font-semibold text-white">{panelTitle}</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-full border border-white/10 p-2 text-white/75 transition-colors hover:border-white/20 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {activePanel === "subtitles" && (
            <>
              <PanelSection title={t("player.track")}>
                <RadioList
                  items={[
                    { id: "off", label: t("player.disabled") },
                    ...subtitleTracks.map((track) => ({
                      id: track.id,
                      label: track.label,
                      meta: track.language || track.codec || undefined,
                      disabled: !track.available,
                    })),
                  ]}
                  selectedId={selectedSubtitleTrackId ?? "off"}
                  onSelect={(id) => onSelectSubtitle(id === "off" ? null : id)}
                />
              </PanelSection>

              <PanelSection title={t("player.appearance")}>
                <div className="rounded-2xl border border-white/6 bg-black/60 p-4">
                  <div className="flex h-28 items-end justify-center rounded-xl bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.08),_transparent_50%)] p-3">
                    <div
                      className="rounded px-3 py-2 text-center font-semibold"
                      style={subtitlePreviewStyle}
                    >
                      {t("player.subtitle_preview")}
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-4">
                  <label className="block">
                    <div className="mb-2 flex items-center justify-between text-sm text-white/70">
                      <span>{t("player.text_size")}</span>
                      <span>{subtitlePreferences.size}%</span>
                    </div>
                    <input
                      type="range"
                      min="50"
                      max="200"
                      step="25"
                      value={subtitlePreferences.size}
                      onChange={(event) =>
                        onSubtitlePreferenceChange({
                          size: Number(event.target.value),
                        })
                      }
                      className="w-full accent-accent"
                    />
                  </label>

                  <div>
                    <p className="mb-2 text-sm text-white/70">{t("player.font")}</p>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ["sans", t("player.font_sans")],
                          ["serif", t("player.font_serif")],
                          ["mono", t("player.font_mono")],
                          ["casual", t("player.font_casual")],
                          ["small-caps", t("player.font_small_caps")],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          onClick={() =>
                            onSubtitlePreferenceChange({ fontFamily: value })
                          }
                          className={cn(
                            "rounded-xl border px-3 py-2 text-sm transition-colors",
                            subtitlePreferences.fontFamily === value
                              ? "border-accent/50 bg-accent/12 text-white"
                              : "border-white/8 text-white/70 hover:border-white/20",
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-sm text-white/70">{t("player.text_color")}</p>
                    <div className="flex flex-wrap gap-2">
                      {TEXT_COLORS.map((color) => (
                        <button
                          key={color}
                          onClick={() => onSubtitlePreferenceChange({ textColor: color })}
                          className={cn(
                            "h-8 w-8 rounded-full border-2",
                            subtitlePreferences.textColor === color
                              ? "border-accent"
                              : "border-white/15",
                          )}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-sm text-white/70">
                      {t("player.background")}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {BACKGROUND_COLORS.map((color, index) => (
                        <button
                          key={`${color}-${index}`}
                          onClick={() =>
                            onSubtitlePreferenceChange({ backgroundColor: color })
                          }
                          className={cn(
                            "rounded-xl border px-3 py-2 text-sm transition-colors",
                            subtitlePreferences.backgroundColor === color
                              ? "border-accent/50 bg-accent/12 text-white"
                              : "border-white/8 text-white/70 hover:border-white/20",
                          )}
                        >
                          {t(`player.background_option_${index}`)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-sm text-white/70">{t("player.position")}</p>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ["top", t("player.position_top")],
                          ["center", t("player.position_center")],
                          ["bottom", t("player.position_bottom")],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          onClick={() => onSubtitlePreferenceChange({ position: value })}
                          className={cn(
                            "rounded-xl border px-3 py-2 text-sm transition-colors",
                            subtitlePreferences.position === value
                              ? "border-accent/50 bg-accent/12 text-white"
                              : "border-white/8 text-white/70 hover:border-white/20",
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={onSubtitleReset}
                    className="rounded-xl border border-white/10 px-3 py-2 text-sm text-white/70 transition-colors hover:border-white/20 hover:text-white"
                  >
                    {t("player.reset_subtitles")}
                  </button>
                </div>
              </PanelSection>
            </>
          )}

          {activePanel === "audio" && (
            <PanelSection title={t("player.available_tracks")}>
              <RadioList
                items={audioTracks.map((track) => ({
                  id: track.id,
                  label: track.label,
                  meta:
                    track.channels && track.channels > 0
                      ? `${track.codec.toUpperCase()} • ${track.channels}ch`
                      : track.codec.toUpperCase(),
                }))}
                selectedId={selectedAudioTrackId}
                onSelect={onSelectAudio}
              />
            </PanelSection>
          )}

          {activePanel === "info" && session.type === "movie" && (
            <>
              <PanelSection title={t("player.now_playing")}>
                <div className="space-y-2 text-sm text-white/70">
                  <p className="text-lg font-semibold text-white">{session.title}</p>
                  {session.tmdbDetail?.release_date && (
                    <p>{session.tmdbDetail.release_date.split("-")[0]}</p>
                  )}
                  {(session.tmdbDetail?.genres ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {session.tmdbDetail?.genres.slice(0, 4).map((genre) => (
                        <span
                          key={genre.id}
                          className="rounded-full bg-white/8 px-2.5 py-1 text-xs"
                        >
                          {genre.name}
                        </span>
                      ))}
                    </div>
                  )}
                  <p>{session.tmdbDetail?.overview || session.movie.plot || session.movie.description}</p>
                </div>
              </PanelSection>

              <PanelSection title={t("movies.cast")}>
                <div className="space-y-3">
                  {session.tmdbDetail?.cast?.slice(0, 6).map((member) => (
                    <div key={member.id} className="flex items-center gap-3">
                      <div className="h-12 w-12 overflow-hidden rounded-full bg-white/8">
                        {tmdbProfile(member.profile_path) ? (
                          <img
                            src={tmdbProfile(member.profile_path)}
                            alt={member.name}
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">
                          {member.name}
                        </p>
                        <p className="truncate text-xs text-white/45">
                          {member.character}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </PanelSection>

              <PanelSection title={t("player.similar_movies")}>
                {session.similar.length === 0 ? (
                  <p className="text-sm text-white/45">{t("player.no_similar")}</p>
                ) : (
                  <div className="space-y-3">
                    {session.similar.map((item) => (
                      <button
                        key={`${item.stream_id}-${item.tmdb_id}`}
                        onClick={() => onSelectMovieSimilar(item.stream_id)}
                        className="flex w-full items-center gap-3 rounded-2xl border border-white/6 p-3 text-left transition-colors hover:border-white/14 hover:bg-white/[0.04]"
                      >
                        <div className="h-16 w-12 overflow-hidden rounded-lg bg-white/6">
                          {tmdbPoster(item.poster_path, "w185") ? (
                            <img
                              src={tmdbPoster(item.poster_path, "w185")}
                              alt={item.title}
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-white">
                            {item.title}
                          </p>
                          <p className="mt-1 flex items-center gap-1 text-xs text-white/45">
                            <Star size={12} className="fill-current" />
                            {item.vote_average.toFixed(1)}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </PanelSection>
            </>
          )}

          {activePanel === "info" && session.type === "episode" && (
            <>
              <PanelSection title={t("player.current_episode")}>
                <div className="space-y-2 text-sm text-white/70">
                  <p className="text-lg font-semibold text-white">{session.title}</p>
                  <p>
                    {t("series.season")} {session.currentEpisode.season} •{" "}
                    {t("series.episode")} {session.currentEpisode.episode_num}
                  </p>
                  <p>{session.tmdbDetail?.overview || session.series.plot}</p>
                </div>
              </PanelSection>

              <PanelSection title={t("player.other_episodes")}>
                <div className="space-y-2">
                  {session.episodes.map((episode) => (
                    <button
                      key={episode.id}
                      onClick={() => onSelectEpisode(String(episode.id))}
                      className={cn(
                        "w-full rounded-2xl border px-4 py-3 text-left transition-colors",
                        String(episode.id) === String(session.episodeId)
                          ? "border-accent/50 bg-accent/12 text-white"
                          : "border-white/6 text-white/75 hover:border-white/14 hover:bg-white/[0.04]",
                      )}
                    >
                      <p className="text-sm font-medium">
                        S{String(episode.season).padStart(2, "0")}E
                        {String(episode.episode_num).padStart(2, "0")} • {episode.title}
                      </p>
                      {episode.info?.duration && (
                        <p className="mt-1 text-xs text-white/45">{episode.info.duration}</p>
                      )}
                    </button>
                  ))}
                </div>
              </PanelSection>

              <PanelSection title={t("player.similar_series")}>
                {session.similar.length === 0 ? (
                  <p className="text-sm text-white/45">{t("player.no_similar")}</p>
                ) : (
                  <div className="space-y-3">
                    {session.similar.map((item) => (
                      <button
                        key={`${item.stream_id}-${item.tmdb_id}`}
                        onClick={() => onSelectSeriesSimilar(item.stream_id)}
                        className="flex w-full items-center gap-3 rounded-2xl border border-white/6 p-3 text-left transition-colors hover:border-white/14 hover:bg-white/[0.04]"
                      >
                        <div className="h-16 w-12 overflow-hidden rounded-lg bg-white/6">
                          {tmdbPoster(item.poster_path, "w185") ? (
                            <img
                              src={tmdbPoster(item.poster_path, "w185")}
                              alt={item.title}
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-white">
                            {item.title}
                          </p>
                          <p className="mt-1 text-xs text-white/45">
                            {item.release_date?.split("-")[0]}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </PanelSection>
            </>
          )}

          {activePanel === "info" && session.type === "live" && (
            <>
              <PanelSection title={t("player.channel_guide")}>
                <input
                  type="text"
                  value={liveSearch}
                  onChange={(event) => setLiveSearch(event.target.value)}
                  placeholder={t("player.search_channels")}
                  className="mb-3 h-11 w-full rounded-2xl border border-white/8 bg-black/25 px-4 text-sm text-white outline-none placeholder:text-white/35 focus:border-accent/50"
                />
                <div className="space-y-2">
                  {liveResults.map((channel) => (
                    <button
                      key={channel.stream_id}
                      onClick={() => onZap(channel.stream_id)}
                      className={cn(
                        "w-full rounded-2xl border px-4 py-3 text-left transition-colors",
                        channel.stream_id === session.streamId
                          ? "border-accent/50 bg-accent/12 text-white"
                          : "border-white/6 text-white/75 hover:border-white/14 hover:bg-white/[0.04]",
                      )}
                    >
                      <p className="text-sm font-medium">{channel.name}</p>
                    </button>
                  ))}
                </div>
              </PanelSection>

              <PanelSection title={t("player.epg")}>
                {session.epg.length === 0 ? (
                  <p className="text-sm text-white/45">{t("player.no_epg")}</p>
                ) : (
                  <div className="space-y-3">
                    {session.epg.map((item) => (
                      <div
                        key={`${item.epg_id}-${item.start}-${item.end}`}
                        className="rounded-2xl border border-white/6 p-4"
                      >
                        <p className="text-xs uppercase tracking-[0.16em] text-white/35">
                          {item.start.slice(11, 16)} - {item.end.slice(11, 16)}
                        </p>
                        <p className="mt-2 text-sm font-medium text-white">
                          {item.title}
                        </p>
                        {item.description && (
                          <p className="mt-2 text-xs leading-relaxed text-white/45">
                            {item.description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </PanelSection>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
