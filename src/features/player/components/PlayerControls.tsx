import { useTranslation } from "react-i18next";
import {
  Captions,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Info,
  Languages,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
import type { PlayerPanel } from "./VideoPlayer";

interface PlayerControlsProps {
  title?: string;
  isLive: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  bufferedStart: number;
  bufferedEnd: number;
  volume: number;
  isMuted: boolean;
  isFullscreen: boolean;
  activePanel: PlayerPanel | null;
  subtitleEnabled: boolean;
  subtitleCount: number;
  audioCount: number;
  nextLabel?: string;
  onBack: () => void;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onSeekBy: (delta: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onTogglePanel: (panel: PlayerPanel) => void;
  onPlayNext?: () => void;
  onPreviousChannel?: () => void;
  onNextChannel?: () => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
}

const iconButton =
  "inline-flex h-11 w-11 items-center justify-center rounded-full text-white/85 transition-all hover:bg-white/15 hover:text-white focus-visible:scale-110 focus-visible:bg-white focus-visible:text-black focus-visible:outline-none disabled:pointer-events-none disabled:opacity-30";

const pillButton = (active: boolean) =>
  cn(
    "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-all focus-visible:scale-105 focus-visible:bg-white focus-visible:text-black focus-visible:outline-none disabled:pointer-events-none disabled:opacity-30",
    active ? "bg-white/20 text-white" : "text-white/80 hover:bg-white/15 hover:text-white",
  );

export function PlayerControls({
  title,
  isLive,
  isPlaying,
  currentTime,
  duration,
  bufferedStart,
  bufferedEnd,
  volume,
  isMuted,
  isFullscreen,
  activePanel,
  subtitleEnabled,
  subtitleCount,
  audioCount,
  nextLabel,
  onBack,
  onTogglePlay,
  onSeek,
  onSeekBy,
  onVolumeChange,
  onToggleMute,
  onToggleFullscreen,
  onTogglePanel,
  onPlayNext,
  onPreviousChannel,
  onNextChannel,
}: PlayerControlsProps) {
  const { t } = useTranslation();
  const percent = (value: number) => (duration > 0 ? Math.min(100, (value / duration) * 100) : 0);
  const VolumeIcon = isMuted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <>
      {/* Top: back, title */}
      <div className="absolute inset-x-0 top-0 flex items-start justify-between bg-gradient-to-b from-black/80 via-black/30 to-transparent px-10 pt-8 pb-16">
        <div className="flex min-w-0 items-center gap-4">
          <button onClick={onBack} aria-label={t("player.back")} className={iconButton}>
            <ChevronLeft size={28} />
          </button>
          {title && (
            <h1 className="truncate text-xl font-semibold text-white drop-shadow">{title}</h1>
          )}
          {isLive && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded bg-accent px-2 py-0.5 text-xs font-bold tracking-wider text-white uppercase">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
              {t("player.live")}
            </span>
          )}
        </div>
        <button
          onClick={() => onTogglePanel("info")}
          aria-pressed={activePanel === "info"}
          className={pillButton(activePanel === "info")}
        >
          <Info size={18} />
          <span>{t("player.info")}</span>
        </button>
      </div>

      {/* Center: big play state, clicks pass through to the video */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-14">
        {isLive ? (
          onPreviousChannel && (
            <button
              onClick={onPreviousChannel}
              aria-label={t("player.previous_channel")}
              className={cn(iconButton, "pointer-events-auto h-14 w-14 bg-black/30")}
            >
              <ChevronUp size={28} />
            </button>
          )
        ) : (
          <button
            onClick={() => onSeekBy(-10)}
            aria-label={t("player.rewind")}
            className={cn(iconButton, "pointer-events-auto h-14 w-14 bg-black/30")}
          >
            <RotateCcw size={26} />
          </button>
        )}
        <button
          data-player-primary
          onClick={onTogglePlay}
          aria-label={isPlaying ? t("player.pause") : t("player.play")}
          className={cn(iconButton, "pointer-events-auto h-20 w-20 bg-black/40")}
        >
          {isPlaying ? (
            <Pause size={38} fill="currentColor" />
          ) : (
            <Play size={38} fill="currentColor" className="ml-1" />
          )}
        </button>
        {isLive ? (
          onNextChannel && (
            <button
              onClick={onNextChannel}
              aria-label={t("player.next_channel")}
              className={cn(iconButton, "pointer-events-auto h-14 w-14 bg-black/30")}
            >
              <ChevronDown size={28} />
            </button>
          )
        ) : (
          <button
            onClick={() => onSeekBy(10)}
            aria-label={t("player.forward")}
            className={cn(iconButton, "pointer-events-auto h-14 w-14 bg-black/30")}
          >
            <RotateCw size={26} />
          </button>
        )}
      </div>

      {/* Bottom: seek bar and actions */}
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-gradient-to-t from-black/90 via-black/40 to-transparent px-10 pt-24 pb-8">
        {!isLive && (
          <div className="flex items-center gap-4">
            <div
              role="slider"
              tabIndex={0}
              aria-label={t("player.seek_bar")}
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              aria-valuetext={`${formatTime(currentTime)} / ${formatTime(duration)}`}
              onClick={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                onSeek(((event.clientX - rect.left) / rect.width) * duration);
              }}
              className="group/seek relative h-6 flex-1 cursor-pointer rounded-full focus-visible:outline-none"
            >
              <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/25 transition-all group-hover/seek:h-1.5 group-focus-visible/seek:h-2">
                <div
                  className="absolute inset-y-0 rounded-full bg-white/35"
                  style={{
                    left: `${percent(bufferedStart)}%`,
                    width: `${Math.max(0, percent(bufferedEnd) - percent(bufferedStart))}%`,
                  }}
                />
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-accent"
                  style={{ width: `${percent(currentTime)}%` }}
                />
              </div>
              <div
                className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 scale-0 rounded-full bg-accent shadow-lg transition-transform group-hover/seek:scale-100 group-focus-visible/seek:scale-125"
                style={{ left: `${percent(currentTime)}%` }}
              />
            </div>
            <span className="min-w-[4.5rem] text-right font-mono text-sm text-white/80 tabular-nums">
              {duration > 0
                ? `-${formatTime(Math.max(0, duration - currentTime))}`
                : formatTime(currentTime)}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <button
              onClick={onTogglePlay}
              aria-label={isPlaying ? t("player.pause") : t("player.play")}
              className={iconButton}
            >
              {isPlaying ? (
                <Pause size={22} fill="currentColor" />
              ) : (
                <Play size={22} fill="currentColor" />
              )}
            </button>
            {!isLive && (
              <>
                <button
                  onClick={() => onSeekBy(-10)}
                  aria-label={t("player.rewind")}
                  className={iconButton}
                >
                  <RotateCcw size={20} />
                </button>
                <button
                  onClick={() => onSeekBy(10)}
                  aria-label={t("player.forward")}
                  className={iconButton}
                >
                  <RotateCw size={20} />
                </button>
              </>
            )}
            <div className="group/volume flex items-center">
              <button
                onClick={onToggleMute}
                aria-label={isMuted ? t("player.unmute") : t("player.mute")}
                className={iconButton}
              >
                <VolumeIcon size={22} />
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                aria-label={t("player.volume")}
                data-nav-ignore
                tabIndex={-1}
                onChange={(event) => onVolumeChange(Number(event.target.value))}
                className="w-0 cursor-pointer accent-accent opacity-0 transition-all duration-200 group-hover/volume:w-24 group-hover/volume:opacity-100"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onPlayNext && nextLabel && !isLive && (
              <button onClick={onPlayNext} className={pillButton(false)}>
                <SkipForward size={18} fill="currentColor" />
                <span>
                  {t("player.next_episode")} · {nextLabel}
                </span>
              </button>
            )}
            <button
              onClick={() => onTogglePanel("subtitles")}
              disabled={subtitleCount === 0}
              aria-pressed={activePanel === "subtitles"}
              className={pillButton(activePanel === "subtitles" || subtitleEnabled)}
            >
              <Captions size={18} />
              <span>{t("player.subtitles")}</span>
            </button>
            <button
              onClick={() => onTogglePanel("audio")}
              disabled={audioCount < 2}
              aria-pressed={activePanel === "audio"}
              className={pillButton(activePanel === "audio")}
            >
              <Languages size={18} />
              <span>{t("player.audio")}</span>
            </button>
            <button
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? t("player.exit_fullscreen") : t("player.fullscreen")}
              className={iconButton}
            >
              {isFullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
