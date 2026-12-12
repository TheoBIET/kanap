import { useMemo } from "react";
import { createAvatar } from "@dicebear/core";
import * as adventurer from "@dicebear/adventurer";
import * as bottts from "@dicebear/bottts";
import * as lorelei from "@dicebear/lorelei";
import * as pixelArt from "@dicebear/pixel-art";
import * as thumbs from "@dicebear/thumbs";

const STYLES: Record<string, Parameters<typeof createAvatar>[0]> = {
  adventurer,
  bottts,
  lorelei,
  "pixel-art": pixelArt,
  thumbs,
};

export const AVATAR_STYLES = Object.keys(STYLES);

interface DiceBearAvatarProps {
  style: string;
  seed: string;
  size?: number;
  className?: string;
  /** Decorative by default: the profile name is shown or labels the control. */
  alt?: string;
}

export function DiceBearAvatar({
  style,
  seed,
  size = 48,
  className,
  alt = "",
}: DiceBearAvatarProps) {
  const dataUri = useMemo(() => {
    const collection = STYLES[style] || STYLES.adventurer;
    const avatar = createAvatar(collection, { seed, size: 128 });
    return avatar.toDataUri();
  }, [style, seed]);

  return (
    <img
      src={dataUri}
      alt={alt}
      width={size}
      height={size}
      className={className}
      style={{ borderRadius: "50%" }}
    />
  );
}
