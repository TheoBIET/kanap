import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { invoke } from "@tauri-apps/api/core";
import { useTranslation } from "react-i18next";
import { ChevronLeft } from "lucide-react";
import { Spinner } from "../../../shared/components/Spinner";
import { useProfileStore } from "../../../shared/stores/profileStore";
import type {
  TmdbMovieDetail,
  TmdbTvDetail,
  WatchProgress,
} from "../../../shared/types/tmdb";
import type {
  PreparedStream,
  MediaTrack,
  PlayerSession,
} from "../../../shared/types/player";
import type {
  Episode,
  LiveStream,
  SeriesInfo,
  ShortEpgResponse,
  VodInfo,
  VodStream,
} from "../../../shared/types/xtream";
import {
  defaultSubtitlePreferences,
  usePlayerPreferencesStore,
} from "../stores/playerPreferencesStore";
import { PlayerSidePanel } from "./PlayerSidePanel";
import { VideoPlayer } from "./VideoPlayer";

type PlayerShellProps =
  | { kind: "movie"; vodId: number }
  | { kind: "live"; streamId: number }
  | { kind: "episode"; seriesId: number; episodeId: number };

function mergeTracks(primary: MediaTrack[], secondary: MediaTrack[]) {
  const trackMap = new Map<string, MediaTrack>();
  for (const track of [...primary, ...secondary]) {
    trackMap.set(track.id, track);
  }
  return Array.from(trackMap.values());
}

function findNextEpisode(
  episodesBySeason: Record<string, Episode[]>,
  currentEpisodeId: number,
) {
  const flattened = Object.values(episodesBySeason)
    .flat()
    .sort((a, b) => {
      if (a.season !== b.season) {
        return a.season - b.season;
      }
      return a.episode_num - b.episode_num;
    });
  const currentIndex = flattened.findIndex(
    (episode) => Number(episode.id) === currentEpisodeId,
  );
  return currentIndex >= 0 ? flattened[currentIndex + 1] ?? null : null;
}

function isValidTmdbId(tmdbId: string | undefined) {
  return !!tmdbId && tmdbId !== "0" && tmdbId !== "";
}

export function PlayerShell(props: PlayerShellProps) {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const profileId = useProfileStore((state) => state.activeProfile?.id);
  const subtitlePreferences = usePlayerPreferencesStore((state) =>
    profileId
      ? state.subtitleByProfile[String(profileId)] ?? defaultSubtitlePreferences
      : defaultSubtitlePreferences,
  );
  const setSubtitlePreferences = usePlayerPreferencesStore(
    (state) => state.setSubtitlePreferences,
  );
  const resetSubtitlePreferences = usePlayerPreferencesStore(
    (state) => state.resetSubtitlePreferences,
  );

  const [session, setSession] = useState<PlayerSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingStatus, setLoadingStatus] = useState("Chargement...");
  const [error, setError] = useState<string | null>(null);
  const [activePanel, setActivePanel] = useState<"info" | "subtitles" | "audio" | null>(
    null,
  );
  const [selectedAudioTrackId, setSelectedAudioTrackId] = useState<string | null>(null);
  const [discoveredTracks, setDiscoveredTracks] = useState<MediaTrack[]>([]);
  const [backendAudioTrackId, setBackendAudioTrackId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [resumeTime, setResumeTime] = useState(0);
  const lastProgressSaveRef = useRef(0);
  const propsKey =
    props.kind === "movie"
      ? `movie:${props.vodId}`
      : props.kind === "live"
        ? `live:${props.streamId}`
        : `episode:${props.seriesId}:${props.episodeId}`;

  const mergedTracks = useMemo(() => {
    if (!session) {
      return [];
    }
    return mergeTracks(session.stream.media_tracks, discoveredTracks);
  }, [discoveredTracks, session]);

  const subtitleTracks = useMemo(
    () => mergedTracks.filter((track) => track.kind === "subtitle" && track.available),
    [mergedTracks],
  );
  const audioTracks = useMemo(
    () => mergedTracks.filter((track) => track.kind === "audio" && track.available),
    [mergedTracks],
  );
  const handleDiscoveredTracks = useCallback((tracks: MediaTrack[]) => {
    setDiscoveredTracks((current) => {
      if (
        current.length === tracks.length &&
        current.every(
          (track, index) =>
            track.id === tracks[index]?.id &&
            track.available === tracks[index]?.available &&
            track.source === tracks[index]?.source,
        )
      ) {
        return current;
      }
      return tracks;
    });
  }, []);

  useEffect(() => {
    setActivePanel(null);
    setSelectedAudioTrackId(null);
    setBackendAudioTrackId(null);
    setResumeTime(0);
    lastProgressSaveRef.current = 0;
  }, [propsKey]);

  useEffect(() => {
    let cancelled = false;

    async function loadSession() {
      if (!profileId) {
        return;
      }

      setIsLoading(true);
      setError(null);
      setDiscoveredTracks([]);
      setResumeTime(0);

      try {
        if (props.kind === "movie") {
          setLoadingStatus("Chargement du film...");
          const movie = await invoke<VodStream | null>("get_vod_stream_by_id", {
            profileId,
            streamId: props.vodId,
          });
          if (!movie) {
            throw new Error("Film introuvable");
          }

          const info = await invoke<VodInfo>("get_vod_info", {
            profileId,
            vodId: props.vodId,
          });
          const extension = movie.container_extension || "mkv";
          const remoteUrl = await invoke<string>("get_vod_stream_url", {
            profileId,
            streamId: props.vodId,
            extension,
          });
          const prepared = await invoke<PreparedStream>("prepare_stream", {
            remoteUrl,
            containerExtension: extension,
            selectedAudioTrackIndex: backendAudioTrackId?.startsWith("audio:")
              ? Number(backendAudioTrackId.split(":")[1])
              : null,
            startOffsetSeconds: null,
          });

          let tmdbDetail: TmdbMovieDetail | null = null;
          const tmdbId = info.info.tmdb_id || movie.tmdb;
          if (isValidTmdbId(tmdbId)) {
            try {
              tmdbDetail = await invoke<TmdbMovieDetail>("get_tmdb_movie_detail", {
                profileId,
                tmdbId: Number(tmdbId),
                language: i18n.language,
              });
            } catch {
              tmdbDetail = null;
            }
          }

          const watchProgress = await invoke<WatchProgress | null>("get_watch_progress", {
            profileId,
            streamId: props.vodId,
            streamType: "vod",
          }).catch(() => null);

          if (cancelled) {
            return;
          }

          setSession({
            type: "movie",
            vodId: props.vodId,
            title: movie.name,
            stream: prepared,
            duration: info.info.duration_secs || 0,
            movie: info.info,
            tmdbDetail,
            similar: tmdbDetail?.similar ?? [],
          });
          setResumeTime(
            watchProgress &&
              watchProgress.progress > 30 &&
              watchProgress.duration > 0 &&
              watchProgress.progress / watchProgress.duration < 0.9
              ? watchProgress.progress
              : 0,
          );
          setSelectedAudioTrackId(prepared.selected_audio_track_id ?? null);
        } else if (props.kind === "episode") {
          setLoadingStatus("Chargement de la série...");
          const info = await invoke<SeriesInfo>("get_series_info", {
            profileId,
            seriesId: props.seriesId,
          });
          const allEpisodes = Object.values(info.episodes).flat();
          const currentEpisode = allEpisodes.find(
            (episode) => Number(episode.id) === props.episodeId,
          );
          if (!currentEpisode) {
            throw new Error("Épisode introuvable");
          }

          const seasonEpisodes =
            info.episodes[String(currentEpisode.season)] ?? [];
          const extension = currentEpisode.container_extension || "mkv";
          const remoteUrl = await invoke<string>("get_series_stream_url", {
            profileId,
            episodeId: props.episodeId,
            extension,
          });
          const prepared = await invoke<PreparedStream>("prepare_stream", {
            remoteUrl,
            containerExtension: extension,
            selectedAudioTrackIndex: backendAudioTrackId?.startsWith("audio:")
              ? Number(backendAudioTrackId.split(":")[1])
              : null,
            startOffsetSeconds: null,
          });

          let tmdbDetail: TmdbTvDetail | null = null;
          if (isValidTmdbId(info.info.tmdb)) {
            try {
              tmdbDetail = await invoke<TmdbTvDetail>("get_tmdb_tv_detail", {
                profileId,
                tmdbId: Number(info.info.tmdb),
                language: i18n.language,
              });
            } catch {
              tmdbDetail = null;
            }
          }

          const watchProgress = await invoke<WatchProgress | null>("get_watch_progress", {
            profileId,
            streamId: props.episodeId,
            streamType: "series_episode",
          }).catch(() => null);

          if (cancelled) {
            return;
          }

          setSession({
            type: "episode",
            seriesId: props.seriesId,
            episodeId: props.episodeId,
            title: `${info.info.name} — S${String(currentEpisode.season).padStart(2, "0")}E${String(currentEpisode.episode_num).padStart(2, "0")} — ${currentEpisode.title}`,
            stream: prepared,
            duration: currentEpisode.info?.duration_secs || 0,
            series: info.info,
            currentEpisode,
            episodes: seasonEpisodes,
            tmdbDetail,
            similar: tmdbDetail?.similar ?? [],
            nextEpisode: findNextEpisode(info.episodes, props.episodeId),
          });
          setResumeTime(
            watchProgress &&
              watchProgress.progress > 30 &&
              watchProgress.duration > 0 &&
              watchProgress.progress / watchProgress.duration < 0.9
              ? watchProgress.progress
              : 0,
          );
          setSelectedAudioTrackId(prepared.selected_audio_track_id ?? null);
        } else {
          setLoadingStatus("Chargement de la chaîne...");
          const stream = await invoke<LiveStream | null>("get_live_stream_by_id", {
            profileId,
            streamId: props.streamId,
          });
          if (!stream) {
            throw new Error("Chaîne introuvable");
          }

          const playbackUrl = await invoke<string>("get_live_stream_url", {
            profileId,
            streamId: props.streamId,
            extension: "m3u8",
          });

          const [epgResponse, zapping] = await Promise.all([
            invoke<ShortEpgResponse>("get_short_epg", {
              profileId,
              streamId: props.streamId,
              limit: 12,
            }).catch(() => ({ epg_listings: [] })),
            invoke<LiveStream[]>("get_live_player_streams", {
              profileId,
              categoryId: stream.category_id || null,
              query: null,
              limit: 200,
            }).catch(() => []),
          ]);

          if (cancelled) {
            return;
          }

          setSession({
            type: "live",
            streamId: props.streamId,
            title: stream.name,
            stream: {
              playback_url: playbackUrl,
              stream_kind: "hls",
              media_tracks: [],
              selected_audio_track_id: null,
              start_offset_seconds: 0,
            },
            currentChannel: stream,
            epg: epgResponse.epg_listings,
            zapping,
          });
          setResumeTime(0);
          setSelectedAudioTrackId(null);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : String(loadError));
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadSession();

    return () => {
      cancelled = true;
    };
  }, [
    backendAudioTrackId,
    i18n.language,
    profileId,
    props.kind,
    propsKey,
    props.kind === "episode" ? props.episodeId : null,
    props.kind === "episode" ? props.seriesId : null,
    props.kind === "live" ? props.streamId : null,
    props.kind === "movie" ? props.vodId : null,
  ]);

  useEffect(() => {
    if (!subtitlePreferences.trackId || subtitleTracks.length === 0) {
      return;
    }
    const exists = subtitleTracks.some((track) => track.id === subtitlePreferences.trackId);
    if (!exists) {
      setSubtitlePreferences(profileId, { trackId: null });
    }
  }, [profileId, setSubtitlePreferences, subtitlePreferences.trackId, subtitleTracks]);

  useEffect(() => {
    if (selectedAudioTrackId || audioTracks.length === 0) {
      return;
    }
    const defaultTrack = audioTracks.find((track) => track.is_default) ?? audioTracks[0];
    setSelectedAudioTrackId(defaultTrack.id);
  }, [audioTracks, selectedAudioTrackId]);

  const handleBack = () => {
    if (!session) {
      if (props.kind === "live") {
        void navigate({ to: "/live" });
      } else if (props.kind === "movie") {
        void navigate({
          to: "/movies/$vodId",
          params: { vodId: String(props.vodId) },
        });
      } else {
        void navigate({
          to: "/series/$seriesId",
          params: { seriesId: String(props.seriesId) },
        });
      }
      return;
    }
    if (session.type === "live") {
      void navigate({ to: "/live" });
    } else if (session.type === "movie") {
      void navigate({
        to: "/movies/$vodId",
        params: { vodId: String(session.vodId) },
      });
    } else {
      void navigate({
        to: "/series/$seriesId",
        params: { seriesId: String(session.seriesId) },
      });
    }
  };

  const handleTogglePanel = (panel: "info" | "subtitles" | "audio") => {
    setActivePanel((current) => (current === panel ? null : panel));
  };

  const handleSelectAudio = (trackId: string) => {
    setSelectedAudioTrackId(trackId);
    if (trackId.startsWith("audio:")) {
      setBackendAudioTrackId(trackId);
      return;
    }
    setBackendAudioTrackId(null);
  };

  const handleSeekOutsideBuffered = useCallback(
    async (time: number) => {
      if (!profileId || !session || session.type === "live") {
        return;
      }

      const extension =
        session.type === "movie"
          ? session.movie.container_extension || "mkv"
          : session.currentEpisode.container_extension || "mkv";

      if (extension === "mp4") {
        return;
      }

      const remoteUrl =
        session.type === "movie"
          ? await invoke<string>("get_vod_stream_url", {
              profileId,
              streamId: session.vodId,
              extension,
            })
          : await invoke<string>("get_series_stream_url", {
              profileId,
              episodeId: session.episodeId,
              extension,
            });

      const startOffsetSeconds = Math.max(0, Math.floor(time - 12));
      const prepared = await invoke<PreparedStream>("prepare_stream", {
        remoteUrl,
        containerExtension: extension,
        selectedAudioTrackIndex: backendAudioTrackId?.startsWith("audio:")
          ? Number(backendAudioTrackId.split(":")[1])
          : null,
        startOffsetSeconds,
      });

      setSession((current) => {
        if (!current || current.type === "live") {
          return current;
        }
        return {
          ...current,
          stream: prepared,
        };
      });
      setResumeTime(time);
      setSelectedAudioTrackId(prepared.selected_audio_track_id ?? selectedAudioTrackId);
    },
    [backendAudioTrackId, profileId, selectedAudioTrackId, session],
  );

  const handleSelectEpisode = (episodeId: string) => {
    if (!session || session.type !== "episode") {
      return;
    }
    void navigate({
      to: "/series/$seriesId/$episodeId",
      params: {
        seriesId: String(session.seriesId),
        episodeId,
      },
    });
  };

  const handleSelectMovieSimilar = (vodId: number) => {
    void navigate({
      to: "/movies/$vodId/play",
      params: { vodId: String(vodId) },
    });
  };

  const handleSelectSeriesSimilar = async (seriesId: number) => {
    if (!profileId) {
      return;
    }

    try {
      setActionLoading(true);
      const info = await invoke<SeriesInfo>("get_series_info", {
        profileId,
        seriesId,
      });
      const firstEpisode = Object.values(info.episodes)
        .flat()
        .sort((a, b) => {
          if (a.season !== b.season) {
            return a.season - b.season;
          }
          return a.episode_num - b.episode_num;
        })[0];
      if (!firstEpisode) {
        return;
      }
      await navigate({
        to: "/series/$seriesId/$episodeId",
        params: {
          seriesId: String(seriesId),
          episodeId: String(firstEpisode.id),
        },
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleZap = (streamId: number) => {
    void navigate({
      to: "/live/$streamId",
      params: { streamId: String(streamId) },
    });
  };

  if (!profileId) {
    return null;
  }

  if (error || isLoading || !session) {
    return (
      <div className="relative h-full flex flex-col items-center justify-center bg-black gap-4">
        <button
          onClick={handleBack}
          className="absolute top-4 left-4 flex items-center gap-1 rounded-full bg-white/10 px-3 py-2 text-white/75 hover:bg-white/20 hover:text-white transition-colors"
        >
          <ChevronLeft size={20} />
          <span className="text-sm">Retour</span>
        </button>
        {error ? (
          <p className="text-red-400 text-lg">{error}</p>
        ) : (
          <>
            <Spinner size="lg" />
            <p className="text-white/50 text-sm">{loadingStatus}</p>
          </>
        )}
      </div>
    );
  }

  const selectedSubtitleTrackId = subtitlePreferences.trackId;
  const nextLabel =
    session.type === "episode" && session.nextEpisode
      ? `S${String(session.nextEpisode.season).padStart(2, "0")}E${String(session.nextEpisode.episode_num).padStart(2, "0")}`
      : undefined;
  const handleTimeUpdate = (currentTime: number, duration: number) => {
    if (!profileId || duration <= 0 || !session || session.type === "live") {
      return;
    }

    const now = Date.now();
    if (now - lastProgressSaveRef.current < 10000) {
      return;
    }
    lastProgressSaveRef.current = now;

    const payload =
      session.type === "movie"
        ? {
            streamId: session.vodId,
            streamType: "vod",
          }
        : {
            streamId: session.episodeId,
            streamType: "series_episode",
          };

    void invoke("save_watch_progress", {
      profileId,
      streamId: payload.streamId,
      streamType: payload.streamType,
      progress: currentTime,
      duration,
    }).catch(() => {});
  };

  return (
    <div className="relative h-full bg-black">
      <VideoPlayer
        url={session.stream.playback_url}
        title={session.title}
        isLive={session.type === "live"}
        knownDuration={session.type === "live" ? undefined : session.duration}
        streamKind={session.stream.stream_kind}
        sourceStartOffset={session.stream.start_offset_seconds}
        onBack={handleBack}
        onTimeUpdate={handleTimeUpdate}
        onSeekOutsideBuffered={handleSeekOutsideBuffered}
        startTime={resumeTime}
        autoPlay
        mediaTracks={mergedTracks}
        selectedSubtitleTrackId={selectedSubtitleTrackId}
        selectedAudioTrackId={selectedAudioTrackId}
        subtitlePreferences={subtitlePreferences}
        activePanel={activePanel}
        nextLabel={nextLabel}
        onPlayNext={
          session.type === "episode" && session.nextEpisode
            ? () => handleSelectEpisode(String(session.nextEpisode.id))
            : undefined
        }
        onToggleInfo={() => handleTogglePanel("info")}
        onToggleSubtitles={() => handleTogglePanel("subtitles")}
        onToggleAudio={() => handleTogglePanel("audio")}
        onClosePanel={() => setActivePanel(null)}
        onDiscoveredTracks={handleDiscoveredTracks}
        sidePanel={
          activePanel ? (
            <PlayerSidePanel
              activePanel={activePanel}
              session={session}
              subtitlePreferences={subtitlePreferences}
              subtitleTracks={subtitleTracks}
              audioTracks={audioTracks}
              selectedSubtitleTrackId={selectedSubtitleTrackId}
              selectedAudioTrackId={selectedAudioTrackId}
              onClose={() => setActivePanel(null)}
              onSelectSubtitle={(trackId) =>
                setSubtitlePreferences(profileId, { trackId })
              }
              onSelectAudio={handleSelectAudio}
              onSubtitlePreferenceChange={(patch) =>
                setSubtitlePreferences(profileId, patch)
              }
              onSubtitleReset={() => resetSubtitlePreferences(profileId)}
              onZap={handleZap}
              onSelectEpisode={handleSelectEpisode}
              onSelectMovieSimilar={handleSelectMovieSimilar}
              onSelectSeriesSimilar={handleSelectSeriesSimilar}
            />
          ) : null
        }
      />

      {actionLoading && (
        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-black/40">
          <Spinner size="lg" />
        </div>
      )}
    </div>
  );
}
