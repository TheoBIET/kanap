import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Play } from "lucide-react";
import { focusElement } from "@/shared/tv/spatialNavigation";

interface NextEpisodeCardProps {
  label: string;
  /** Seconds left before the next episode starts on its own. */
  seconds: number;
  onPlay: () => void;
  onCancel: () => void;
}

/** Shown during the credits: the next episode starts when this one ends. */
export function NextEpisodeCard({ label, seconds, onPlay, onCancel }: NextEpisodeCardProps) {
  const { t } = useTranslation();
  const playRef = useRef<HTMLButtonElement>(null);

  // Put the remote on "Play now", like the credits overlay of streaming apps.
  useEffect(() => {
    if (playRef.current) focusElement(playRef.current);
  }, []);

  return (
    <div
      data-player-panel
      className="absolute right-10 bottom-40 z-20 w-80 animate-[fade-in-up_250ms_ease-out] rounded-lg border border-white/10 bg-black/80 p-5 text-white shadow-2xl backdrop-blur-md"
    >
      <p className="text-xs font-semibold tracking-[0.18em] text-white/50 uppercase">
        {t("player.next_episode")}
      </p>
      <p className="mt-1 text-lg font-bold">{label}</p>
      <p className="mt-1 text-sm text-white/60" aria-live="polite">
        {t("player.next_episode_in", { seconds })}
      </p>
      <div className="mt-4 flex gap-2">
        <button
          ref={playRef}
          onClick={onPlay}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-white px-4 py-2.5 text-sm font-semibold text-black transition-transform focus-visible:scale-105 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none"
        >
          <Play size={16} fill="currentColor" />
          {t("player.play_now")}
        </button>
        <button
          onClick={onCancel}
          className="rounded-md bg-white/15 px-4 py-2.5 text-sm font-semibold transition-transform hover:bg-white/25 focus-visible:scale-105 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none"
        >
          {t("player.cancel")}
        </button>
      </div>
    </div>
  );
}
