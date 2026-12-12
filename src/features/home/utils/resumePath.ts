import type { ContinueWatchingItem } from "@/shared/types/tmdb";

/** Where "continue watching" resumes: straight into the player when possible. */
export function resumePath(
  item: Pick<ContinueWatchingItem, "stream_type" | "stream_id" | "episode_id">,
): string {
  if (item.stream_type === "vod") return `/movies/${item.stream_id}/play`;
  return item.episode_id
    ? `/series/${item.stream_id}/${item.episode_id}`
    : `/series/${item.stream_id}`;
}
