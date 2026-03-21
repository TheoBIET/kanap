import { tmdbProfile } from "../utils/tmdb";
import type { TmdbCastMember } from "../types/tmdb";
import { User } from "lucide-react";

export function CastCard({ member }: { member: TmdbCastMember }) {
  const photo = tmdbProfile(member.profile_path);

  return (
    <div className="shrink-0 w-[120px] text-center">
      <div className="w-[120px] h-[120px] rounded-full overflow-hidden bg-bg-secondary mx-auto">
        {photo ? (
          <img
            src={photo}
            alt={member.name}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <User size={32} className="text-text-muted" />
          </div>
        )}
      </div>
      <p className="mt-2 text-sm text-text-primary truncate">{member.name}</p>
      <p className="text-xs text-text-muted truncate">{member.character}</p>
    </div>
  );
}
