import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  type CSSProperties,
  type ReactNode,
} from "react";
import Hls from "hls.js";
import { cn } from "../../../shared/utils/cn";
import type { MediaTrack, SubtitlePreferences } from "../../../shared/types/player";
import { PlayerControls } from "./PlayerControls";

interface VideoPlayerProps {
  url: string;
  title?: string;
  isLive?: boolean;
  knownDuration?: number;
  streamKind?: "direct" | "hls";
  sourceStartOffset?: number;
  onBack?: () => void;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onError?: () => void;
  onSeekOutsideBuffered?: (time: number) => Promise<void> | void;
  startTime?: number;
  autoPlay?: boolean;
  mediaTracks?: MediaTrack[];
  selectedSubtitleTrackId?: string | null;
  selectedAudioTrackId?: string | null;
  subtitlePreferences: SubtitlePreferences;
  activePanel: "info" | "subtitles" | "audio" | null;
  sidePanel?: ReactNode;
  nextLabel?: string;
  onPlayNext?: () => void;
  onToggleInfo: () => void;
  onToggleSubtitles: () => void;
  onToggleAudio: () => void;
  onClosePanel: () => void;
  onDiscoveredTracks?: (tracks: MediaTrack[]) => void;
}

function getFiniteDuration(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

function subtitleStyle(preferences: SubtitlePreferences): CSSProperties {
  const fontFamily =
    preferences.fontFamily === "serif"
      ? "Georgia, Cambria, 'Times New Roman', serif"
      : preferences.fontFamily === "mono"
        ? "'SFMono-Regular', Consolas, 'Liberation Mono', monospace"
        : preferences.fontFamily === "casual"
          ? "'Comic Sans MS', 'Trebuchet MS', cursive"
          : preferences.fontFamily === "small-caps"
            ? "'Trebuchet MS', Verdana, sans-serif"
            : "'Helvetica Neue', Arial, sans-serif";

  const positionStyle =
    preferences.position === "top"
      ? { top: "10%" }
      : preferences.position === "center"
        ? { top: "50%", transform: "translateY(-50%)" }
        : { bottom: "8%" };

  return {
    ...positionStyle,
    fontFamily,
    fontSize: `${Math.max(50, preferences.size) / 100}rem`,
    color: preferences.textColor,
    backgroundColor: preferences.backgroundColor,
    fontVariant: preferences.fontFamily === "small-caps" ? "small-caps" : undefined,
  };
}

export function VideoPlayer({
  url,
  title,
  isLive = false,
  knownDuration,
  streamKind = "direct",
  sourceStartOffset = 0,
  onBack,
  onTimeUpdate,
  onError,
  onSeekOutsideBuffered,
  startTime = 0,
  autoPlay = true,
  mediaTracks = [],
  selectedSubtitleTrackId,
  selectedAudioTrackId,
  subtitlePreferences,
  activePanel,
  sidePanel,
  nextLabel,
  onPlayNext,
  onToggleInfo,
  onToggleSubtitles,
  onToggleAudio,
  onClosePanel,
  onDiscoveredTracks,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout>>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(getFiniteDuration(knownDuration));
  const [bufferedStart, setBufferedStart] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSeekingOutsideBuffered, setIsSeekingOutsideBuffered] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subtitleText, setSubtitleText] = useState("");

  const subtitleTracks = useMemo(
    () => mediaTracks.filter((track) => track.kind === "subtitle" && track.available),
    [mediaTracks],
  );
  const audioTracks = useMemo(
    () => mediaTracks.filter((track) => track.kind === "audio" && track.available),
    [mediaTracks],
  );
  const externalSubtitleTracks = useMemo(
    () => subtitleTracks.filter((track) => !!track.source),
    [subtitleTracks],
  );
  const effectiveDuration = useMemo(
    () => getFiniteDuration(knownDuration) || sourceStartOffset + mediaDuration,
    [knownDuration, mediaDuration, sourceStartOffset],
  );

  const resetHideTimeout = useCallback(() => {
    setShowControls(true);
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
    }
    hideTimeoutRef.current = setTimeout(() => {
      if (isPlaying && !activePanel) {
        setShowControls(false);
      }
    }, 3000);
  }, [activePanel, isPlaying]);

  const syncSubtitleCue = useCallback(() => {
    const video = videoRef.current;
    if (!video) {
      setSubtitleText("");
      return;
    }

    const activeTexts: string[] = [];
    for (const track of Array.from(video.textTracks)) {
      if (track.mode === "disabled") {
        continue;
      }
      const cues = Array.from(track.activeCues ?? []);
      for (const cue of cues) {
        if ("text" in cue && typeof cue.text === "string") {
          activeTexts.push(cue.text);
        }
      }
    }

    setSubtitleText(activeTexts.join("\n"));
  }, []);

  // Initialize player.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) {
      return;
    }

    setError(null);
    setIsLoading(true);
    setIsSeekingOutsideBuffered(false);
    setSubtitleText("");
    setCurrentTime(sourceStartOffset);
    setBufferedStart(sourceStartOffset);
    setBufferedEnd(sourceStartOffset);

    const isHls = url.includes(".m3u8");
    const cleanupFns: Array<() => void> = [];

    if (isHls && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        maxBufferLength: 30,
        maxMaxBufferLength: 60,
        manifestLoadingMaxRetry: 6,
        levelLoadingMaxRetry: 6,
        fragLoadingMaxRetry: 6,
      });
      hlsRef.current = hls;

      hls.loadSource(url);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        const discoveredTracks: MediaTrack[] = [
          ...hls.audioTracks.map((track, index) => ({
            id: `hls-audio:${index}`,
            kind: "audio" as const,
            index,
            label: track.name || track.lang || `Audio ${index + 1}`,
            language: track.lang || "",
            codec: "",
            channels: null,
            is_default: !!track.default,
            is_forced: false,
            source: null,
            available: true,
          })),
          ...hls.subtitleTracks.map((track, index) => ({
            id: `hls-subtitle:${index}`,
            kind: "subtitle" as const,
            index,
            label: track.name || track.lang || `Subtitle ${index + 1}`,
            language: track.lang || "",
            codec: "",
            channels: null,
            is_default: !!track.default,
            is_forced: false,
            source: null,
            available: true,
          })),
        ];
        onDiscoveredTracks?.(discoveredTracks);
        setIsLoading(false);
        if (autoPlay) {
          video.play().catch(() => {});
        }
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            hls.startLoad();
          } else {
            hls.destroy();
            hlsRef.current = null;
            if (onError) {
              onError();
            } else {
              setError("Playback error");
            }
          }
        }
      });

      cleanupFns.push(() => {
        hls.destroy();
        hlsRef.current = null;
      });
    } else {
      video.src = url;
      video.load();
      if (autoPlay) {
        video.play().catch(() => {});
      }
    }

    return () => {
      cleanupFns.forEach((cleanup) => cleanup());
    };
  }, [autoPlay, onDiscoveredTracks, onError, sourceStartOffset, url]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    const handleLoaded = () => {
      video.currentTime = Math.max(0, startTime - sourceStartOffset);
    };

    if (video.readyState >= 1) {
      handleLoaded();
    }

    video.addEventListener("loadedmetadata", handleLoaded);
    return () => video.removeEventListener("loadedmetadata", handleLoaded);
  }, [sourceStartOffset, startTime]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    setMediaDuration(getFiniteDuration(knownDuration));
  }, [knownDuration, url]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    const handleLoadedMetadata = () => {
      const nextDuration = getFiniteDuration(video.duration);
      if (nextDuration > 0) {
        setMediaDuration(nextDuration);
      }

      const discoveredSubtitleTracks = Array.from(video.textTracks).map((track, index) => ({
        id: `native-subtitle:${index}`,
        kind: "subtitle" as const,
        index,
        label: track.label || track.language || `Subtitle ${index + 1}`,
        language: track.language || "",
        codec: "",
        channels: null,
        is_default: false,
        is_forced: false,
        source: null,
        available: true,
      }));

      const maybeAudioTracks = (video as HTMLMediaElement & {
        audioTracks?: ArrayLike<{ label?: string; language?: string; enabled?: boolean }>;
      }).audioTracks;

      const discoveredAudioTracks = maybeAudioTracks
        ? Array.from(maybeAudioTracks).map((track, index) => ({
            id: `native-audio:${index}`,
            kind: "audio" as const,
            index,
            label: track.label || track.language || `Audio ${index + 1}`,
            language: track.language || "",
            codec: "",
            channels: null,
            is_default: !!track.enabled,
            is_forced: false,
            source: null,
            available: true,
          }))
        : [];

      if (discoveredSubtitleTracks.length > 0 || discoveredAudioTracks.length > 0) {
        onDiscoveredTracks?.([...discoveredAudioTracks, ...discoveredSubtitleTracks]);
      }
    };

    const updateBufferedState = () => {
      const nextMediaDuration = getFiniteDuration(video.duration);
      const nextDuration = getFiniteDuration(knownDuration) || sourceStartOffset + nextMediaDuration;

      if (nextMediaDuration > 0) {
        setMediaDuration(nextMediaDuration);
      }

      if (video.buffered.length > 0 && nextDuration > 0) {
        const relativeCurrentTime = video.currentTime;
        let rangeIndex = video.buffered.length - 1;

        for (let index = 0; index < video.buffered.length; index += 1) {
          const start = video.buffered.start(index);
          const end = video.buffered.end(index);
          if (relativeCurrentTime >= start && relativeCurrentTime <= end) {
            rangeIndex = index;
            break;
          }
        }

        const start = sourceStartOffset + video.buffered.start(rangeIndex);
        const end = sourceStartOffset + video.buffered.end(rangeIndex);
        setBufferedStart(Math.min(start, nextDuration));
        setBufferedEnd(Math.min(end, nextDuration));
        return;
      }

      setBufferedStart(sourceStartOffset);
      setBufferedEnd(sourceStartOffset);
    };

    const handleTimeUpdate = () => {
      const nextCurrentTime = sourceStartOffset + video.currentTime;
      const nextMediaDuration = getFiniteDuration(video.duration);
      const nextDuration = getFiniteDuration(knownDuration) || sourceStartOffset + nextMediaDuration;

      setCurrentTime(nextCurrentTime);
      if (nextMediaDuration > 0) {
        setMediaDuration(nextMediaDuration);
      }
      onTimeUpdate?.(nextCurrentTime, nextDuration);
      updateBufferedState();
    };

    const handlePlay = () => {
      setIsPlaying(true);
      setIsLoading(false);
      setIsSeekingOutsideBuffered(false);
    };
    const handlePause = () => setIsPlaying(false);
    const handleWaiting = () => setIsLoading(true);
    const handlePlaying = () => {
      setIsLoading(false);
      setIsSeekingOutsideBuffered(false);
    };
    const handleError = () => {
      if (onError) {
        onError();
      } else {
        setError("Failed to load video");
      }
    };

    video.addEventListener("loadedmetadata", handleLoadedMetadata);
    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("progress", updateBufferedState);
    video.addEventListener("durationchange", updateBufferedState);
    video.addEventListener("play", handlePlay);
    video.addEventListener("pause", handlePause);
    video.addEventListener("waiting", handleWaiting);
    video.addEventListener("playing", handlePlaying);
    video.addEventListener("error", handleError);

    return () => {
      video.removeEventListener("loadedmetadata", handleLoadedMetadata);
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("progress", updateBufferedState);
      video.removeEventListener("durationchange", updateBufferedState);
      video.removeEventListener("play", handlePlay);
      video.removeEventListener("pause", handlePause);
      video.removeEventListener("waiting", handleWaiting);
      video.removeEventListener("playing", handlePlaying);
      video.removeEventListener("error", handleError);
    };
  }, [knownDuration, onDiscoveredTracks, onError, onTimeUpdate, sourceStartOffset]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    const textTracks = Array.from(video.textTracks);
    for (const track of textTracks) {
      track.mode = "disabled";
      track.removeEventListener("cuechange", syncSubtitleCue);
    }

    const renderedSubtitleIndex = externalSubtitleTracks.findIndex(
      (track) => track.id === selectedSubtitleTrackId,
    );
    if (renderedSubtitleIndex >= 0 && textTracks[renderedSubtitleIndex]) {
      textTracks[renderedSubtitleIndex].mode = "hidden";
      textTracks[renderedSubtitleIndex].addEventListener("cuechange", syncSubtitleCue);
      syncSubtitleCue();
      return () => {
        textTracks[renderedSubtitleIndex]?.removeEventListener("cuechange", syncSubtitleCue);
      };
    }

    if (selectedSubtitleTrackId?.startsWith("native-subtitle:")) {
      const selectedIndex = Number(selectedSubtitleTrackId.split(":")[1] || "0");
      if (textTracks[selectedIndex]) {
        textTracks[selectedIndex].mode = "hidden";
        textTracks[selectedIndex].addEventListener("cuechange", syncSubtitleCue);
        syncSubtitleCue();
      }
    } else {
      setSubtitleText("");
    }

    return () => {
      for (const track of textTracks) {
        track.removeEventListener("cuechange", syncSubtitleCue);
      }
    };
  }, [externalSubtitleTracks, selectedSubtitleTrackId, syncSubtitleCue]);

  useEffect(() => {
    const hls = hlsRef.current;
    const video = videoRef.current;

    if (hls && selectedAudioTrackId?.startsWith("hls-audio:")) {
      const selectedIndex = Number(selectedAudioTrackId.split(":")[1] || "0");
      if (!Number.isNaN(selectedIndex)) {
        hls.audioTrack = selectedIndex;
      }
    }

    if (hls) {
      if (selectedSubtitleTrackId?.startsWith("hls-subtitle:")) {
        const selectedIndex = Number(selectedSubtitleTrackId.split(":")[1] || "0");
        if (!Number.isNaN(selectedIndex)) {
          hls.subtitleTrack = selectedIndex;
        }
      } else {
        hls.subtitleTrack = -1;
      }
    }

    if (video && selectedAudioTrackId?.startsWith("native-audio:")) {
      const maybeAudioTracks = (video as HTMLMediaElement & {
        audioTracks?: ArrayLike<{ enabled?: boolean }>;
      }).audioTracks;
      if (maybeAudioTracks) {
        const selectedIndex = Number(selectedAudioTrackId.split(":")[1] || "0");
        Array.from(maybeAudioTracks).forEach((track, index) => {
          track.enabled = index === selectedIndex;
        });
      }
    }
  }, [selectedAudioTrackId, selectedSubtitleTrackId]);

  useEffect(() => {
    return () => {
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (activePanel) {
      setShowControls(true);
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
      }
    } else {
      resetHideTimeout();
    }
  }, [activePanel, resetHideTimeout]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && activePanel) {
        onClosePanel();
        return;
      }
      if (event.key === " " || event.key === "k") {
        event.preventDefault();
        togglePlay();
      } else if (!isLive && event.key === "ArrowLeft") {
        event.preventDefault();
        seek(Math.max(0, currentTime - 10));
      } else if (!isLive && event.key === "ArrowRight") {
        event.preventDefault();
        seek(Math.min(effectiveDuration, currentTime + 10));
      } else if (event.key.toLowerCase() === "m") {
        toggleMute();
      } else if (event.key.toLowerCase() === "f") {
        toggleFullscreen();
      } else if (event.key.toLowerCase() === "c") {
        onToggleSubtitles();
      } else if (event.key.toLowerCase() === "i") {
        onToggleInfo();
      } else if (event.key.toLowerCase() === "a") {
        onToggleAudio();
      } else if (event.key.toLowerCase() === "n" && onPlayNext) {
        onPlayNext();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    activePanel,
    currentTime,
    effectiveDuration,
    isLive,
    onPlayNext,
    onToggleAudio,
    onClosePanel,
    onToggleInfo,
    onToggleSubtitles,
  ]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  };

  const seek = (time: number) => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    const maxSeekTime = isLive ? time : effectiveDuration || sourceStartOffset + getFiniteDuration(video.duration) || time;
    const nextTime = Math.max(0, Math.min(time, maxSeekTime));

    if (
      !isLive &&
      streamKind === "hls" &&
      onSeekOutsideBuffered &&
      !isSeekingOutsideBuffered
    ) {
      const seekable = video.seekable;
      const seekableStart =
        seekable.length > 0 ? sourceStartOffset + seekable.start(0) : sourceStartOffset;
      const seekableEnd =
        seekable.length > 0
          ? sourceStartOffset + seekable.end(seekable.length - 1)
          : sourceStartOffset + getFiniteDuration(video.duration);
      const isWithinCurrentManifestWindow =
        nextTime >= Math.max(0, seekableStart - 1) && nextTime <= seekableEnd + 1;

      if (!isWithinCurrentManifestWindow) {
        setIsSeekingOutsideBuffered(true);
        setIsLoading(true);
        setCurrentTime(nextTime);
        void Promise.resolve(onSeekOutsideBuffered(nextTime)).catch(() => {
          setIsSeekingOutsideBuffered(false);
          setIsLoading(false);
        });
        return;
      }
    }

    video.currentTime = Math.max(0, nextTime - sourceStartOffset);
    setCurrentTime(nextTime);
  };

  const changeVolume = (nextVolume: number) => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    video.volume = nextVolume;
    setVolume(nextVolume);
    if (nextVolume > 0) {
      video.muted = false;
      setIsMuted(false);
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    video.muted = !video.muted;
    setIsMuted(video.muted);
  };

  const toggleFullscreen = () => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void container.requestFullscreen();
    }
  };

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative w-full h-full bg-black group overflow-hidden",
        isFullscreen && "fixed inset-0 z-50",
        !showControls && "cursor-none",
      )}
      onMouseMove={resetHideTimeout}
      onClick={(event) => {
        if (
          event.target === event.currentTarget ||
          event.target === videoRef.current
        ) {
          togglePlay();
        }
      }}
    >
      <video
        ref={videoRef}
        className="w-full h-full object-contain"
        playsInline
        crossOrigin="anonymous"
      >
        {externalSubtitleTracks.map((track, index) => (
          <track
            key={track.id}
            src={track.source ?? undefined}
            kind="subtitles"
            label={track.label}
            srcLang={track.language || undefined}
            default={index === 0}
          />
        ))}
      </video>

      {subtitleText && selectedSubtitleTrackId && (
        <div className="pointer-events-none absolute inset-0 z-20">
          <div
            className="absolute left-1/2 max-w-[78%] -translate-x-1/2 rounded px-3 py-2 text-center font-semibold leading-relaxed whitespace-pre-line shadow-[0_6px_24px_rgba(0,0,0,0.35)]"
            style={subtitleStyle(subtitlePreferences)}
          >
            {subtitleText}
          </div>
        </div>
      )}

      {isLoading && (
        <div className="absolute inset-0 z-20 flex items-center justify-center">
          <div className="w-12 h-12 border-3 border-white/30 border-t-white rounded-full animate-spin" />
        </div>
      )}

      {error && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80">
          <div className="rounded-2xl border border-white/10 bg-black/70 p-6 text-center text-white">
            <p className="mb-4 text-lg">{error}</p>
            <button
              onClick={onBack}
              className="rounded-full border border-white/15 px-4 py-2 text-sm text-white/80 hover:text-white"
            >
              Retour
            </button>
          </div>
        </div>
      )}

      <div
        className={cn(
          "absolute inset-0 transition-opacity duration-300",
          showControls || activePanel ? "opacity-100" : "opacity-0",
        )}
      >
        <PlayerControls
          title={title}
          isLive={isLive}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={effectiveDuration}
          bufferedStart={bufferedStart}
          bufferedEnd={bufferedEnd}
          volume={volume}
          isMuted={isMuted}
          isFullscreen={isFullscreen}
          showSidebar={!!activePanel}
          activePanel={activePanel}
          subtitleEnabled={!!selectedSubtitleTrackId}
          subtitleCount={subtitleTracks.length}
          audioCount={audioTracks.length}
          nextLabel={nextLabel}
          onBack={onBack}
          onTogglePlay={togglePlay}
          onSeek={seek}
          onVolumeChange={changeVolume}
          onToggleMute={toggleMute}
          onToggleFullscreen={toggleFullscreen}
          onToggleInfo={onToggleInfo}
          onToggleSubtitles={onToggleSubtitles}
          onToggleAudio={onToggleAudio}
          onPlayNext={onPlayNext}
        />
      </div>

      {sidePanel && (
        <div className="absolute inset-y-0 right-0 z-30 w-full max-w-[420px]">
          {sidePanel}
        </div>
      )}
    </div>
  );
}
