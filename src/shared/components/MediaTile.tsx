import { useState, type ComponentType } from "react";
import { Link } from "@tanstack/react-router";
import { Star } from "lucide-react";
import { cn } from "../utils/cn";

interface MediaTileProps {
  /** Resolved path of the destination screen. */
  to: string;
  title: string;
  image?: string | null;
  aspect: "poster" | "landscape";
  /** Shown when there is no image or it fails to load. */
  fallbackIcon: ComponentType<{ size?: number; className?: string }>;
  rating?: number | null;
  badge?: React.ReactNode;
  /** Logos (channels) are contained, artwork covers the tile. */
  fit?: "cover" | "contain";
}

/**
 * A catalog tile: a real link (Enter opens it), the poster carries the
 * focus ring, the title follows.
 */
export function MediaTile({
  to,
  title,
  image,
  aspect,
  fallbackIcon: FallbackIcon,
  rating,
  badge,
  fit = "cover",
}: MediaTileProps) {
  const [failed, setFailed] = useState(false);
  const showImage = !!image && !failed;

  return (
    <Link to={to} className="group block rounded-xl focus-none outline-none" title={title}>
      <div
        className={cn(
          "focus-frame relative overflow-hidden rounded-xl bg-bg-secondary transition-[scale,box-shadow] duration-200 group-hover:scale-[1.03] group-hover:shadow-[0_12px_32px_rgba(0,0,0,0.55)]",
          aspect === "poster" ? "aspect-[2/3]" : "aspect-video border border-white/[0.06]",
        )}
      >
        {showImage ? (
          <img
            src={image}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            className={cn(
              "h-full w-full",
              fit === "contain" ? "object-contain p-[12%]" : "object-cover",
            )}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-bg-tertiary to-bg-secondary p-3 text-center">
            <FallbackIcon size={28} className="text-text-muted/50" />
            <span className="line-clamp-2 text-xs text-text-muted">{title}</span>
          </div>
        )}
        {rating != null && rating > 0 && (
          <div className="absolute right-2 top-2 flex items-center gap-1 rounded-md bg-black/70 px-2 py-0.5 text-xs backdrop-blur-sm">
            <Star size={10} className="fill-yellow-400 text-yellow-400" />
            <span className="font-semibold text-white">{rating.toFixed(1)}</span>
          </div>
        )}
        {badge}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100" />
      </div>
      <p className="mt-2.5 truncate text-sm text-text-secondary transition-colors group-hover:text-text-primary group-focus-visible:text-text-primary">
        {title}
      </p>
    </Link>
  );
}
