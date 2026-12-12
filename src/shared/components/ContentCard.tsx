import { useState, useRef, useCallback, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { invoke } from "@tauri-apps/api/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Play, Star, Bookmark } from "lucide-react";
import { tmdbPoster, tmdbBackdrop } from "../../../shared/utils/tmdb";
import { useProfileStore } from "../../../shared/stores/profileStore";
import type { HomeRowItem } from "../../../shared/types/tmdb";

const HOVER_DELAY = 800;
const CARD_WIDTH = 180;
const CARD_HEIGHT = CARD_WIDTH * 1.5; // 270px (2:3 ratio)
const EXPANDED_WIDTH = Math.round(CARD_HEIGHT * (16 / 9)); // 480px to keep same height at 16:9

export function ContentCard({ item }: { item: HomeRowItem }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const profileId = useProfileStore((s) => s.activeProfile?.id);

  const [expanded, setExpanded] = useState(false);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const poster = tmdbPoster(item.poster_path);
  const backdrop = tmdbBackdrop(item.backdrop_path, "w780");
  const path =
    item.stream_type === "vod"
      ? `/movies/${item.stream_id}`
      : `/series/${item.stream_id}`;

  const { data: isFav } = useQuery({
    queryKey: ["is-favorite", profileId, item.stream_id, item.stream_type],
    queryFn: () =>
      invoke<boolean>("is_favorite", {
        profileId,
        streamId: item.stream_id,
        streamType: item.stream_type === "vod" ? "vod" : "series",
      }),
    enabled: !!profileId,
    staleTime: 60 * 1000,
  });

  const { data: trailerKey } = useQuery({
    queryKey: ["tmdb-trailer", item.tmdb_id, item.media_type],
    queryFn: () =>
      invoke<string | null>("get_tmdb_trailer", {
        tmdbId: item.tmdb_id,
        mediaType: item.media_type,
        language: "fr",
      }),
    enabled: expanded && item.tmdb_id > 0,
    staleTime: Infinity,
  });

  const handleToggleFavorite = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!profileId) return;
    await invoke("toggle_favorite", {
      profileId,
      streamId: item.stream_id,
      streamType: item.stream_type === "vod" ? "vod" : "series",
    });
    queryClient.invalidateQueries({
      queryKey: ["is-favorite", profileId, item.stream_id, item.stream_type],
    });
    queryClient.invalidateQueries({ queryKey: ["favorites-list"] });
  };

  const handleMouseEnter = useCallback(() => {
    hoverTimerRef.current = setTimeout(() => setExpanded(true), HOVER_DELAY);
  }, []);

  const handleMouseLeave = useCallback(() => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setExpanded(false);
  }, []);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    };
  }, []);

  const previewMedia = trailerKey ? (
    <iframe
      src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=0&controls=0&modestbranding=1&rel=0&showinfo=0&iv_load_policy=3&loop=1&playlist=${trailerKey}`}
      className="absolute inset-0 w-full h-full"
      allow="autoplay; encrypted-media"
      title={item.title}
    />
  ) : backdrop ? (
    <img src={backdrop} alt={item.title} className="absolute inset-0 w-full h-full object-cover" />
  ) : poster ? (
    <img src={poster} alt={item.title} className="absolute inset-0 w-full h-full object-cover" />
  ) : null;

  return (
    <div
      className="shrink-0 text-left transition-[width] duration-300 ease-out"
      style={{ width: expanded ? EXPANDED_WIDTH : CARD_WIDTH }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div
        className="relative bg-bg-secondary rounded-xl overflow-hidden cursor-pointer"
        style={{ height: CARD_HEIGHT }}
        onClick={() => navigate({ to: path })}
      >
        {/* Poster (collapsed) */}
        {!expanded && poster && (
          <img
            src={poster}
            alt={item.title}
            className="absolute inset-0 w-full h-full object-cover"
            loading="lazy"
          />
        )}
        {!expanded && !poster && (
          <div className="absolute inset-0 flex items-center justify-center text-text-muted text-xs p-2 text-center">
            {item.title}
          </div>
        )}

        {/* Preview media (expanded) */}
        {expanded && (
          <div className="absolute inset-0 bg-black">
            {previewMedia}
          </div>
        )}

        {/* Gradient overlay */}
        {expanded && (
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent z-10" />
        )}

        {/* Collapsed: play icon on hover */}
        {!expanded && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/0 hover:bg-black/40 transition-colors duration-300">
            <div className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity duration-300 pointer-events-none">
              <Play size={20} className="text-bg-primary ml-0.5" />
            </div>
          </div>
        )}

        {/* Expanded: overlay content */}
        {expanded && (
          <div className="absolute inset-x-0 bottom-0 z-20 p-4 flex flex-col justify-end">
            <p className="text-base font-bold text-white truncate mb-1" style={{ textShadow: "0 1px 4px rgba(0,0,0,0.6)" }}>
              {item.title}
            </p>
            <div className="flex items-center gap-2 mb-3">
              {item.vote_average > 0 && (
                <span className="flex items-center gap-0.5 text-xs text-yellow-400">
                  <Star size={10} className="fill-yellow-400" />
                  {item.vote_average.toFixed(1)}
                </span>
              )}
              {item.release_date && (
                <span className="text-xs text-white/70">
                  {item.release_date.split("-")[0]}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigate({ to: path });
                }}
                className="h-8 px-4 rounded-md bg-white text-black text-xs font-semibold flex items-center gap-1.5 hover:bg-white/90 transition-colors cursor-pointer"
              >
                <Play size={13} fill="black" />
              </button>
              <button
                onClick={handleToggleFavorite}
                className="w-8 h-8 rounded-full border border-white/30 flex items-center justify-center hover:border-white/60 transition-colors cursor-pointer"
              >
                <Bookmark
                  size={13}
                  className={isFav ? "text-accent fill-accent" : "text-white"}
                />
              </button>
            </div>
          </div>
        )}

        {/* Collapsed: bookmark */}
        {!expanded && (
          <button
            onClick={handleToggleFavorite}
            className="absolute top-2 left-2 w-8 h-8 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center opacity-0 hover:opacity-100 hover:bg-black/70 transition-all cursor-pointer z-20"
          >
            <Bookmark
              size={14}
              className={isFav ? "text-accent fill-accent" : "text-white"}
            />
          </button>
        )}

        {/* Collapsed: rating */}
        {!expanded && item.vote_average > 0 && (
          <div className="absolute top-2 right-2 flex items-center gap-0.5 px-1.5 py-0.5 bg-black/70 backdrop-blur-sm rounded text-xs text-yellow-400 z-20">
            <Star size={10} className="fill-yellow-400" />
            {item.vote_average.toFixed(1)}
          </div>
        )}
      </div>

      {/* Title below (collapsed only) */}
      {!expanded && (
        <>
          <p
            className="mt-2 text-sm text-text-primary truncate cursor-pointer"
            onClick={() => navigate({ to: path })}
          >
            {item.title}
          </p>
          {item.release_date && (
            <p className="text-xs text-text-muted">
              {item.release_date.split("-")[0]}
            </p>
          )}
        </>
      )}
    </div>
  );
}
