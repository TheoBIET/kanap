import { useParams } from '@tanstack/react-router';

import { PlayerShell } from '../components/PlayerShell';

export function MoviePlayerPage() {
  const { vodId } = useParams({ strict: false }) as { vodId: string };

  if (!vodId) {
    return null;
  }

  return <PlayerShell kind="movie" vodId={Number(vodId)} />;
}
