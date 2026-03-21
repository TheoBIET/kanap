import { useParams } from "@tanstack/react-router";
import { PlayerShell } from "../../player/components/PlayerShell";

export function EpisodePlayerPage() {
  const { seriesId, episodeId } = useParams({ strict: false }) as {
    seriesId: string;
    episodeId: string;
  };

  if (!seriesId || !episodeId) {
    return null;
  }

  return (
    <PlayerShell
      kind="episode"
      seriesId={Number(seriesId)}
      episodeId={Number(episodeId)}
    />
  );
}
