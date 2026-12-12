import type { Episode } from "@/shared/types/xtream";
import type { SeriesProgress } from "@/shared/types/tmdb";

/** Past this share of an episode, it counts as watched. */
export const WATCHED_RATIO = 0.9;

export type PlaybackKind = "start" | "resume" | "next";

export interface PlaybackPlan {
  episode: Episode;
  kind: PlaybackKind;
}

/** Every episode of a series, in viewing order. */
export function orderedEpisodes(episodesBySeason: Record<string, Episode[]>): Episode[] {
  return Object.entries(episodesBySeason)
    .flatMap(([season, episodes]) =>
      episodes.map((episode) => ({ episode, season: Number(episode.season ?? season) || 0 })),
    )
    .sort((a, b) => a.season - b.season || a.episode.episode_num - b.episode.episode_num)
    .map(({ episode }) => episode);
}

/**
 * What the main button of a series plays: the last watched episode (resume),
 * the one after it once finished (next), or the very first one (start).
 */
export function planPlayback(
  episodesBySeason: Record<string, Episode[]>,
  progress: SeriesProgress | null | undefined,
): PlaybackPlan | null {
  const episodes = orderedEpisodes(episodesBySeason);
  if (episodes.length === 0) return null;

  const index = progress
    ? episodes.findIndex((episode) => Number(episode.id) === progress.episode_id)
    : -1;
  if (!progress || index < 0) return { episode: episodes[0], kind: "start" };

  const finished = progress.duration > 0 && progress.progress / progress.duration >= WATCHED_RATIO;
  if (!finished) return { episode: episodes[index], kind: "resume" };

  const next = episodes[index + 1];
  return next ? { episode: next, kind: "next" } : { episode: episodes[0], kind: "start" };
}

/** "S1:E3" */
export function episodeCode(episode: Pick<Episode, "season" | "episode_num">): string {
  return `S${episode.season}:E${episode.episode_num}`;
}
