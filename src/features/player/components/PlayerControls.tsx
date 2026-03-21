import {
  Play,
  Pause,
  Volume2,
  Volume1,
  VolumeX,
  Maximize,
  Minimize,
  ChevronLeft,
  RotateCcw,
  RotateCw,
  Info,
  Captions,
  Languages,
  SkipForward,
} from "lucide-react";

interface PlayerControlsProps {
  title?: string;
  isLive?: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  bufferedStart: number;
  bufferedEnd: number;
  volume: number;
  isMuted: boolean;
  isFullscreen: boolean;
  showSidebar: boolean;
  activePanel: "info" | "subtitles" | "audio" | null;
  subtitleEnabled: boolean;
  subtitleCount: number;
  audioCount: number;
  nextLabel?: string;
  onBack?: () => void;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onToggleInfo: () => void;
  onToggleSubtitles: () => void;
  onToggleAudio: () => void;
  onPlayNext?: () => void;
}

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return "0:00";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function PlayerControls({
  title,
  isLive = false,
  isPlaying,
  currentTime,
  duration,
  bufferedStart,
  bufferedEnd,
  volume,
  isMuted,
  isFullscreen,
  showSidebar,
  activePanel,
  subtitleEnabled,
  subtitleCount,
  audioCount,
  nextLabel,
  onBack,
  onTogglePlay,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleFullscreen,
  onToggleInfo,
  onToggleSubtitles,
  onToggleAudio,
  onPlayNext,
}: PlayerControlsProps) {
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedLeft = duration > 0 ? (bufferedStart / duration) * 100 : 0;
  const bufferedWidth =
    duration > 0 ? Math.max(((bufferedEnd - bufferedStart) / duration) * 100, 0) : 0;

  const VolumeIcon =
    isMuted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  const panelButtonClass = (active: boolean, disabled = false) =>
    [
      "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors",
      disabled
        ? "cursor-not-allowed border-white/10 text-white/30"
        : active
          ? "border-accent/70 bg-accent/20 text-white"
          : "border-white/10 text-white/75 hover:border-white/20 hover:text-white",
    ].join(" ");

  return (
    <>
      {/* ZONE TOP — gradient + back + title */}
      <div className="absolute top-0 left-0 right-0 h-[120px] bg-gradient-to-b from-black/60 to-transparent flex items-start justify-between px-10 pt-10">
        <div className="flex items-center gap-4">
          {onBack && (
            <button
              onClick={onBack}
              className="text-white hover:text-white/80 transition-colors cursor-pointer"
            >
              <ChevronLeft size={24} />
            </button>
          )}
          {title && (
            <h2 className="text-white text-lg font-semibold truncate">
              {title}
            </h2>
          )}
          {isLive && (
            <span className="bg-accent px-2 py-0.5 rounded text-xs font-bold text-white uppercase">
              Live
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onToggleInfo}
            className={panelButtonClass(activePanel === "info")}
          >
            <Info size={16} />
            <span>Infos</span>
          </button>
        </div>
      </div>

      {/* ZONE CENTER — play/pause + skip controls */}
      <div className="absolute inset-0 flex items-center justify-center gap-12 pointer-events-none">
        {!isLive && (
          <button
            onClick={() => onSeek(Math.max(0, currentTime - 10))}
            className="w-12 h-12 rounded-full bg-white/15 flex items-center justify-center text-white hover:bg-white/25 transition-colors cursor-pointer pointer-events-auto"
          >
            <RotateCcw size={20} />
          </button>
        )}
        <button
          onClick={onTogglePlay}
          className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition-colors cursor-pointer pointer-events-auto"
        >
          {isPlaying ? (
            <Pause size={28} />
          ) : (
            <Play size={28} className="ml-1" />
          )}
        </button>
        {!isLive && (
          <button
            onClick={() => onSeek(Math.min(duration, currentTime + 10))}
            className="w-12 h-12 rounded-full bg-white/15 flex items-center justify-center text-white hover:bg-white/25 transition-colors cursor-pointer pointer-events-auto"
          >
            <RotateCw size={20} />
          </button>
        )}
      </div>

      {/* ZONE BOTTOM — progress + controls */}
      <div className="absolute bottom-0 left-0 right-0 h-[160px] bg-gradient-to-t from-black/70 to-transparent flex flex-col justify-end px-10 pb-8 gap-4">
        {/* Progress bar — hidden for live */}
        {!isLive && (
          <div
            className="w-full h-1 bg-white/20 rounded-full cursor-pointer group/progress hover:h-2 transition-all relative"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = e.clientX - rect.left;
              const pct = x / rect.width;
              onSeek(pct * duration);
            }}
          >
            {/* Buffered range (gray, like YouTube) */}
            <div
              className="absolute top-0 left-0 h-full bg-white/30 rounded-full"
              style={{
                left: `${bufferedLeft}%`,
                width: `${bufferedWidth}%`,
              }}
            />
            {/* Playback progress (accent color) */}
            <div
              className="absolute top-0 left-0 h-full bg-accent rounded-full"
              style={{ width: `${progress}%` }}
            >
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-4 h-4 bg-accent rounded-full shadow-md opacity-0 group-hover/progress:opacity-100 transition-opacity" />
            </div>
          </div>
        )}

        {/* Controls row */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-5">
            {/* Play/Pause */}
            <button
              onClick={onTogglePlay}
              className="text-white hover:text-white/80 transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause size={20} /> : <Play size={20} />}
            </button>

            {onPlayNext && nextLabel && !isLive && (
              <button
                onClick={onPlayNext}
                className="inline-flex items-center gap-2 text-white/75 hover:text-white transition-colors cursor-pointer"
                title={nextLabel}
              >
                <SkipForward size={18} />
                <span className="text-sm">{nextLabel}</span>
              </button>
            )}

            {/* Volume */}
            <div className="flex items-center gap-2 group/volume">
              <button
                onClick={onToggleMute}
                className="text-white hover:text-white/80 transition-colors cursor-pointer"
              >
                <VolumeIcon size={20} />
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                className="w-0 group-hover/volume:w-20 transition-all duration-200 accent-accent cursor-pointer overflow-hidden"
              />
            </div>

            {/* Time — show elapsed for live, full time for VOD */}
            <span className="text-white/70 text-sm font-mono tabular-nums">
              {isLive ? (
                formatTime(currentTime)
              ) : (
                <>
                  {formatTime(currentTime)}
                  {duration > 0 && (
                    <span className="text-white/40">
                      {" "}
                      / {formatTime(duration)}
                    </span>
                  )}
                </>
              )}
            </span>
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-4">
            <button
              onClick={onToggleSubtitles}
              className={panelButtonClass(
                activePanel === "subtitles",
                subtitleCount === 0,
              )}
              disabled={subtitleCount === 0}
            >
              <Captions size={16} />
              <span>{subtitleEnabled ? "Sous-titres" : "CC"}</span>
            </button>
            <button
              onClick={onToggleAudio}
              className={panelButtonClass(activePanel === "audio", audioCount === 0)}
              disabled={audioCount === 0}
            >
              <Languages size={16} />
              <span>Audio</span>
            </button>
            <button
              onClick={onToggleFullscreen}
              className="text-white hover:text-white/80 transition-colors cursor-pointer"
            >
              {isFullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
            </button>
          </div>
        </div>
      </div>

      {showSidebar && (
        <div className="absolute inset-0 bg-black/25 pointer-events-none" />
      )}
    </>
  );
}
