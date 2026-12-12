import { User } from 'lucide-react';

import type { TmdbCastMember } from '../types/tmdb';
import { tmdbProfile } from '../utils/tmdb';

export function CastCard({ member }: { member: TmdbCastMember }) {
  const photo = tmdbProfile(member.profile_path);

  return (
    <div className="w-[120px] shrink-0 text-center">
      <div className="mx-auto h-[120px] w-[120px] overflow-hidden rounded-full bg-bg-secondary">
        {photo ? (
          <img src={photo} alt={member.name} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <User size={32} className="text-text-muted" />
          </div>
        )}
      </div>
      <p className="mt-2 truncate text-sm text-text-primary">{member.name}</p>
      <p className="truncate text-xs text-text-muted">{member.character}</p>
    </div>
  );
}
