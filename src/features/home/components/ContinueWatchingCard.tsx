import { useNavigate } from "@tanstack/react-router";
import { Play } from "lucide-react";
import type { ContinueWatchingItem } from "../../../shared/types/tmdb";

export function ContinueWatchingCard({
  item,
}: {
  item: ContinueWatchingItem;
}) {
  const navigate = useNavigate();
  const progressPercent = item.duration > 0 ? (item.progress / item.duration) * 100 : 0;

  const path =
    item.stream_type === "vod"
      ? `/movies/${item.stream_id}`
      : `/series/${item.stream_id}`;

  return (
    <button
      onClick={() => navigate({ to: path })}
      className="shrink-0 w-[280px] group text-left cursor-pointer"
    >
      <div className="relative aspect-video bg-bg-secondary rounded-lg overflow-hidden">
        {item.poster_path ? (
          <img
            src={item.poster_path}
            alt={item.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-text-muted text-xs p-2 text-center">
            {item.name}
          </div>
        )}

        {/* Hover play overlay */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors duration-300 flex items-center justify-center">
          <div className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center opacity-0 group-hover:opacity-100 scale-75 group-hover:scale-100 transition-all duration-300">
            <Play size={20} className="text-bg-primary ml-0.5" />
          </div>
        </div>

        {/* Progress bar */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
          <div
            className="h-full bg-accent"
            style={{ width: `${Math.min(progressPercent, 100)}%` }}
          />
        </div>
      </div>

      <p className="mt-2 text-sm text-text-primary truncate">{item.name}</p>
    </button>
  );
}
