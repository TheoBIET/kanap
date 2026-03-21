import { useParams } from "@tanstack/react-router";
import { PlayerShell } from "../../player/components/PlayerShell";

export function LivePlayerPage() {
  const { streamId } = useParams({ strict: false }) as { streamId: string };

  if (!streamId) {
    return null;
  }

  return <PlayerShell kind="live" streamId={Number(streamId)} />;
}
