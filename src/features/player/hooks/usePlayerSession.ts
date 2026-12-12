import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { TmdbMovieDetail, TmdbTvDetail, WatchProgress } from "@/shared/types/tmdb";
import type { PlayerSession, PreparedStream } from "@/shared/types/player";
import type {
  Episode,
  LiveStream,
  SeriesInfo,
  ShortEpgResponse,
  VodInfo,
  VodStream,
} from "@/shared/types/xtream";

export type PlayerTarget =
  | { kind: "movie"; vodId: number }
  | { kind: "live"; streamId: number }
  | { kind: "episode"; seriesId: number; episodeId: number };

export function targetKey(target: PlayerTarget) {
  switch (target.kind) {
    case "movie":
      return `movie:${target.vodId}`;
    case "live":
      return `live:${target.streamId}`;
    case "episode":
      return `episode:${target.seriesId}:${target.episodeId}`;
  }
}

/** Saved position worth resuming from: started, and not finished. */
export function resumePosition(progress: WatchProgress | null | undefined): number {
  if (!progress || progress.duration <= 0) return 0;
  const ratio = progress.progress / progress.duration;
  return progress.progress > 30 && ratio < 0.92 ? progress.progress : 0;
}

export function sortEpisodes(episodes: Episode[]) {
  return [...episodes].sort((a, b) =>
    a.season !== b.season ? a.season - b.season : a.episode_num - b.episode_num,
  );
}

export function findNextEpisode(episodesBySeason: Record<string, Episode[]>, episodeId: number) {
  const ordered = sortEpisodes(Object.values(episodesBySeason).flat());
  const index = ordered.findIndex((episode) => Number(episode.id) === episodeId);
  return index >= 0 ? (ordered[index + 1] ?? null) : null;
}

function validTmdbId(id: string | undefined) {
  return id && id !== "0" ? Number(id) : null;
}

function prepare(
  profileId: number,
  kind: "live" | "movie" | "episode",
  id: number,
  extension: string | null,
  startSeconds: number,
  audioStreamIndex: number | null = null,
) {
  return invoke<PreparedStream>("prepare_playback", {
    profileId,
    kind,
    id,
    extension,
    startSeconds,
    audioStreamIndex,
  });
}

export type LoadingKey =
  "player.loading_movie" | "player.loading_episode" | "player.loading_channel";

interface State {
  session: PlayerSession | null;
  /** Position to start at, in seconds of the whole title. */
  startTime: number;
  error: unknown;
  loading: boolean;
}

/**
 * Loads everything the player needs for a title: catalogue entry, provider
 * info, TMDB metadata (in parallel, optional), saved position, and a
 * playback URL prepared by the backend at that position.
 */
export function usePlayerSession(
  profileId: number | undefined,
  target: PlayerTarget,
  language: string,
) {
  const [state, setState] = useState<State>({
    session: null,
    startTime: 0,
    error: null,
    loading: true,
  });
  const [attempt, setAttempt] = useState(0);
  // Every load and restart gets an id; stale results are dropped.
  const requestRef = useRef(0);
  const key = targetKey(target);
  // The language only matters for the first load: never restart playback for it.
  const languageRef = useRef(language);

  useEffect(() => {
    if (!profileId) return;
    const request = ++requestRef.current;
    const current = () => request === requestRef.current;
    const lang = languageRef.current;
    setState((s) => ({ ...s, loading: true, error: null }));

    async function load(): Promise<{ session: PlayerSession; startTime: number }> {
      const pid = profileId!;
      if (target.kind === "live") {
        const channel = await invoke<LiveStream | null>("get_live_stream_by_id", {
          profileId: pid,
          streamId: target.streamId,
        });
        if (!channel) throw new Error("NOT_FOUND");
        const [stream, epg, zapping] = await Promise.all([
          prepare(pid, "live", target.streamId, null, 0),
          invoke<ShortEpgResponse>("get_short_epg", {
            profileId: pid,
            streamId: target.streamId,
            limit: 12,
          }).catch(() => ({ epg_listings: [] })),
          invoke<LiveStream[]>("get_live_player_streams", {
            profileId: pid,
            categoryId: channel.category_id || null,
            query: null,
            limit: 500,
          }).catch(() => [] as LiveStream[]),
        ]);
        return {
          startTime: 0,
          session: {
            type: "live",
            streamId: target.streamId,
            title: channel.name,
            stream,
            currentChannel: channel,
            epg: epg.epg_listings,
            zapping,
          },
        };
      }

      if (target.kind === "movie") {
        const [movie, info, progress] = await Promise.all([
          invoke<VodStream | null>("get_vod_stream_by_id", {
            profileId: pid,
            streamId: target.vodId,
          }),
          invoke<VodInfo>("get_vod_info", { profileId: pid, vodId: target.vodId }),
          invoke<WatchProgress | null>("get_watch_progress", {
            profileId: pid,
            streamId: target.vodId,
            streamType: "vod",
          }).catch(() => null),
        ]);
        if (!movie) throw new Error("NOT_FOUND");
        const extension = movie.container_extension || "mp4";
        const startTime = resumePosition(progress);
        const tmdbId = validTmdbId(info.info.tmdb_id || movie.tmdb);
        const [stream, tmdbDetail] = await Promise.all([
          prepare(pid, "movie", target.vodId, extension, startTime),
          tmdbId
            ? invoke<TmdbMovieDetail>("get_tmdb_movie_detail", {
                profileId: pid,
                tmdbId,
                language: lang,
              }).catch(() => null)
            : Promise.resolve(null),
        ]);
        return {
          startTime,
          session: {
            type: "movie",
            vodId: target.vodId,
            title: movie.name,
            stream,
            duration: info.info.duration_secs || 0,
            movie: info.info,
            containerExtension: extension,
            tmdbDetail,
            similar: tmdbDetail?.similar ?? [],
          },
        };
      }

      const [info, progress] = await Promise.all([
        invoke<SeriesInfo>("get_series_info", { profileId: pid, seriesId: target.seriesId }),
        invoke<WatchProgress | null>("get_watch_progress", {
          profileId: pid,
          streamId: target.episodeId,
          streamType: "series_episode",
        }).catch(() => null),
      ]);
      const episode = Object.values(info.episodes)
        .flat()
        .find((e) => Number(e.id) === target.episodeId);
      if (!episode) throw new Error("NOT_FOUND");
      const extension = episode.container_extension || "mp4";
      const startTime = resumePosition(progress);
      const tmdbId = validTmdbId(info.info.tmdb);
      const [stream, tmdbDetail] = await Promise.all([
        prepare(pid, "episode", target.episodeId, extension, startTime),
        tmdbId
          ? invoke<TmdbTvDetail>("get_tmdb_tv_detail", {
              profileId: pid,
              tmdbId,
              language: lang,
            }).catch(() => null)
          : Promise.resolve(null),
      ]);
      const code = `S${String(episode.season).padStart(2, "0")}E${String(episode.episode_num).padStart(2, "0")}`;
      return {
        startTime,
        session: {
          type: "episode",
          seriesId: target.seriesId,
          episodeId: target.episodeId,
          title: `${info.info.name} · ${code}${episode.title ? ` · ${episode.title}` : ""}`,
          stream,
          duration: episode.info?.duration_secs || 0,
          series: info.info,
          currentEpisode: episode,
          episodes: sortEpisodes(info.episodes[String(episode.season)] ?? []),
          tmdbDetail,
          similar: tmdbDetail?.similar ?? [],
          nextEpisode: findNextEpisode(info.episodes, target.episodeId),
          containerExtension: extension,
        },
      };
    }

    load().then(
      ({ session, startTime }) => {
        if (current()) setState({ session, startTime, error: null, loading: false });
      },
      (error: unknown) => {
        if (current()) setState({ session: null, startTime: 0, error, loading: false });
      },
    );
    // `target` is described by `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId, key, attempt]);

  // Leaving the player (or switching title) stops any backend remux.
  useEffect(() => {
    return () => {
      void invoke("stop_playback").catch(() => {});
    };
  }, [key]);

  /**
   * Prepares the stream again from `time` (seconds of the whole title), for
   * a seek outside what the remux produced or another audio track.
   */
  const restartAt = useCallback(
    async (time: number, audioStreamIndex: number | null = null) => {
      const session = state.session;
      if (!profileId || !session || session.type === "live") return;
      const request = ++requestRef.current;
      const id = session.type === "movie" ? session.vodId : session.episodeId;
      try {
        const stream = await prepare(
          profileId,
          session.type,
          id,
          session.containerExtension,
          time,
          audioStreamIndex,
        );
        if (request !== requestRef.current) return;
        setState((s) =>
          s.session && s.session.type !== "live"
            ? { ...s, session: { ...s.session, stream } as PlayerSession, startTime: time }
            : s,
        );
      } catch (error) {
        if (request === requestRef.current) setState((s) => ({ ...s, error }));
      }
    },
    [profileId, state.session],
  );

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const loadingKey: LoadingKey =
    target.kind === "movie"
      ? "player.loading_movie"
      : target.kind === "episode"
        ? "player.loading_episode"
        : "player.loading_channel";

  return { ...state, loadingKey, restartAt, retry };
}
