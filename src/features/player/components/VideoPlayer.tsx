import { getCurrentWindow } from '@tauri-apps/api/window';
import Hls from 'hls.js';
import { AlertTriangle, ChevronLeft, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { findNextElement, focusElement, KEY_DIRECTIONS } from '@/shared/tv/spatialNavigation';
import type { MediaTrack, SubtitlePreferences } from '@/shared/types/player';
import { cn } from '@/shared/utils/cn';

import { playerErrorKey } from '../i18n';
import { NextEpisodeCard } from './NextEpisodeCard';
import { PlayerControls } from './PlayerControls';

export type PlayerPanel = 'info' | 'subtitles' | 'audio';
export type ProgressReason = 'tick' | 'pause' | 'ended';

interface VideoPlayerProps {
  url: string;
  title?: string;
  isLive?: boolean;
  knownDuration?: number;
  streamKind?: 'direct' | 'hls';
  /** Seconds of the title at which the stream's own time 0 sits. */
  sourceStartOffset?: number;
  /** Position to start at, in seconds of the title. */
  startTime?: number;
  mediaTracks?: MediaTrack[];
  selectedSubtitleTrackId?: string | null;
  selectedAudioTrackId?: string | null;
  subtitlePreferences: SubtitlePreferences;
  activePanel: PlayerPanel | null;
  sidePanel?: ReactNode;
  nextLabel?: string;
  /** External error (preparing a new position failed). */
  externalError?: unknown;
  onBack: () => void;
  onRetry: () => void;
  onProgress?: (time: number, duration: number, reason: ProgressReason) => void;
  /** Seek to a position the current stream cannot reach: prepare it again. */
  onSeekOutsideStream?: (time: number) => void;
  onPlayNext?: () => void;
  onPreviousChannel?: () => void;
  onNextChannel?: () => void;
  onTogglePanel: (panel: PlayerPanel) => void;
  onClosePanel: () => void;
  onDiscoveredTracks?: (tracks: MediaTrack[]) => void;
}

const BACK_KEYS = new Set(['Escape', 'GoBack', 'BrowserBack', 'Backspace']);
const SEEK_STEP = 10;
const HIDE_DELAY_MS = 3500;
const MAX_NETWORK_RETRIES = 3;
/** Seconds before the end at which the next-episode card appears. */
const NEXT_EPISODE_LEAD = 20;
/** Remote presses in a row add up before a far seek restarts the stream. */
const FAR_SEEK_DEBOUNCE_MS = 700;

function finite(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

function isTypingTarget(target: EventTarget | null) {
  if (target instanceof HTMLTextAreaElement) return true;
  return (
    target instanceof HTMLInputElement &&
    !['button', 'checkbox', 'radio', 'range', 'submit', 'reset', 'color'].includes(target.type)
  );
}

function subtitlePosition(position: SubtitlePreferences['position']): CSSProperties {
  if (position === 'top') return { top: '10%' };
  if (position === 'center') return { top: '50%', transform: 'translate(-50%, -50%)' };
  return { bottom: '9%' };
}

function subtitleStyle(preferences: SubtitlePreferences): CSSProperties {
  const fontFamily = {
    serif: "Georgia, Cambria, 'Times New Roman', serif",
    mono: "'SFMono-Regular', Consolas, 'Liberation Mono', monospace",
    casual: "'Comic Sans MS', 'Trebuchet MS', cursive",
    'small-caps': "'Trebuchet MS', Verdana, sans-serif",
    sans: "Inter, 'Helvetica Neue', Arial, sans-serif",
  }[preferences.fontFamily];
  return {
    ...subtitlePosition(preferences.position),
    fontFamily,
    fontSize: `${(Math.max(50, preferences.size) / 100) * 1.6}rem`,
    color: preferences.textColor,
    backgroundColor: preferences.backgroundColor,
    fontVariant: preferences.fontFamily === 'small-caps' ? 'small-caps' : undefined,
  };
}

function hlsTracks(hls: Hls): MediaTrack[] {
  const base = { codec: '', channels: null, is_forced: false, source: null, available: true };
  return [
    ...hls.audioTracks.map((track, index) => ({
      ...base,
      id: `hls-audio:${index}`,
      kind: 'audio' as const,
      index,
      label: track.name || track.lang || `Audio ${index + 1}`,
      language: track.lang || '',
      is_default: !!track.default,
    })),
    ...hls.subtitleTracks.map((track, index) => ({
      ...base,
      id: `hls-subtitle:${index}`,
      kind: 'subtitle' as const,
      index,
      label: track.name || track.lang || `Subtitle ${index + 1}`,
      language: track.lang || '',
      is_default: !!track.default,
    })),
  ];
}

function nativeTextTracks(video: HTMLVideoElement): MediaTrack[] {
  return Array.from(video.textTracks).map((track, index) => ({
    id: `native-subtitle:${index}`,
    kind: 'subtitle' as const,
    index,
    label: track.label || track.language || `Subtitle ${index + 1}`,
    language: track.language || '',
    codec: '',
    channels: null,
    is_default: false,
    is_forced: false,
    source: null,
    available: true,
  }));
}

export function VideoPlayer({
  url,
  title,
  isLive = false,
  knownDuration,
  streamKind = 'direct',
  sourceStartOffset = 0,
  startTime = 0,
  mediaTracks = [],
  selectedSubtitleTrackId,
  selectedAudioTrackId,
  subtitlePreferences,
  activePanel,
  sidePanel,
  nextLabel,
  externalError,
  onBack,
  onRetry,
  onProgress,
  onSeekOutsideStream,
  onPlayNext,
  onPreviousChannel,
  onNextChannel,
  onTogglePanel,
  onClosePanel,
  onDiscoveredTracks,
}: VideoPlayerProps) {
  const { t } = useTranslation();
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const farSeekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Where a burst of remote seeks is heading (seconds of the title). */
  const seekTargetRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(startTime);
  const [mediaDuration, setMediaDuration] = useState(0);
  const [buffered, setBuffered] = useState({ start: 0, end: 0 });
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isBuffering, setIsBuffering] = useState(true);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [subtitleText, setSubtitleText] = useState('');
  const [nextDismissed, setNextDismissed] = useState(false);

  // Keep the latest callbacks without restarting media effects.
  const callbacks = useRef({ onProgress, onDiscoveredTracks, onPlayNext });
  useEffect(() => {
    callbacks.current = { onProgress, onDiscoveredTracks, onPlayNext };
  });

  const duration = useMemo(
    () => finite(knownDuration) || (mediaDuration > 0 ? sourceStartOffset + mediaDuration : 0),
    [knownDuration, mediaDuration, sourceStartOffset],
  );
  const durationRef = useRef(duration);
  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);

  const subtitleTracks = useMemo(
    () => mediaTracks.filter((track) => track.kind === 'subtitle' && track.available),
    [mediaTracks],
  );
  const audioTracks = useMemo(
    () => mediaTracks.filter((track) => track.kind === 'audio' && track.available),
    [mediaTracks],
  );
  const externalSubtitleTracks = useMemo(() => subtitleTracks.filter((track) => !!track.source), [subtitleTracks]);

  // ── Controls visibility ────────────────────────────────────────────────
  // Any input bumps `activity`; the controls hide after a quiet delay while
  // playing. Paused or in a panel they stay (see `controlsVisible`).
  const [activity, setActivity] = useState(0);
  const revealControls = useCallback(() => {
    setShowControls(true);
    setActivity((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!isPlaying || activePanel) return;
    const timer = setTimeout(() => setShowControls(false), HIDE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [activePanel, activity, isPlaying]);

  useEffect(
    () => () => {
      if (farSeekTimerRef.current) clearTimeout(farSeekTimerRef.current);
    },
    [],
  );

  // ── Media source ───────────────────────────────────────────────────────
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) return;

    setMediaError(null);
    setIsBuffering(true);
    setSubtitleText('');
    setNextDismissed(false);
    seekTargetRef.current = null;
    const relativeStart = Math.max(0, startTime - sourceStartOffset);
    setCurrentTime(isLive ? 0 : startTime);
    setBuffered({ start: sourceStartOffset, end: sourceStartOffset });

    const play = () => void video.play().catch(() => {});

    if (streamKind === 'hls' && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        startPosition: isLive ? -1 : relativeStart,
        maxBufferLength: 30,
        maxMaxBufferLength: 90,
        backBufferLength: isLive ? 30 : 90,
        manifestLoadingMaxRetry: 4,
        levelLoadingMaxRetry: 4,
        fragLoadingMaxRetry: 4,
        liveSyncDurationCount: 3,
      });
      hlsRef.current = hls;
      let networkRetries = 0;
      let mediaRecoveries = 0;

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        callbacks.current.onDiscoveredTracks?.(hlsTracks(hls));
        play();
      });
      hls.on(Hls.Events.FRAG_LOADED, () => {
        networkRetries = 0;
      });
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRetries < MAX_NETWORK_RETRIES) {
          networkRetries += 1;
          setTimeout(() => hls.startLoad(), 1000 * networkRetries);
          return;
        }
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR && mediaRecoveries < 2) {
          mediaRecoveries += 1;
          if (mediaRecoveries === 2) hls.swapAudioCodec();
          hls.recoverMediaError();
          return;
        }
        setMediaError(data.type === Hls.ErrorTypes.MEDIA_ERROR ? 'DECODE' : 'NETWORK');
        hls.destroy();
        hlsRef.current = null;
      });

      hls.loadSource(url);
      hls.attachMedia(video);
      return () => {
        hls.destroy();
        hlsRef.current = null;
      };
    }

    // Direct file, or HLS played natively (Safari / Android WebView).
    const seekToStart = () => {
      if (!isLive && relativeStart > 0) video.currentTime = relativeStart;
      callbacks.current.onDiscoveredTracks?.(nativeTextTracks(video));
    };
    video.addEventListener('loadedmetadata', seekToStart, { once: true });
    video.src = url;
    video.load();
    play();
    return () => {
      video.removeEventListener('loadedmetadata', seekToStart);
      video.removeAttribute('src');
      video.load();
    };
    // startTime is read when the URL changes, never on its own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, streamKind, isLive, sourceStartOffset]);

  // ── Media events ───────────────────────────────────────────────────────
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const position = () => sourceStartOffset + video.currentTime;

    const updateBuffered = () => {
      const ranges = video.buffered;
      if (ranges.length === 0) return;
      let index = ranges.length - 1;
      for (let i = 0; i < ranges.length; i += 1) {
        if (video.currentTime >= ranges.start(i) && video.currentTime <= ranges.end(i)) {
          index = i;
          break;
        }
      }
      setBuffered({
        start: sourceStartOffset + ranges.start(index),
        end: sourceStartOffset + ranges.end(index),
      });
    };
    const onTime = () => {
      if (seekTargetRef.current === null) setCurrentTime(position());
      const media = finite(video.duration);
      if (media > 0) setMediaDuration(media);
      updateBuffered();
      if (!isLive) callbacks.current.onProgress?.(position(), durationRef.current, 'tick');
    };
    const onDurationChange = () => {
      const media = finite(video.duration);
      if (media > 0) setMediaDuration(media);
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => {
      setIsPlaying(false);
      if (!isLive && !video.ended) {
        callbacks.current.onProgress?.(position(), durationRef.current, 'pause');
      }
    };
    const onWaiting = () => setIsBuffering(true);
    const onPlaying = () => {
      setIsBuffering(false);
      seekTargetRef.current = null;
    };
    const onCanPlay = () => setIsBuffering(false);
    const onEnded = () => {
      setIsPlaying(false);
      if (isLive) return;
      callbacks.current.onProgress?.(durationRef.current || position(), durationRef.current, 'ended');
      callbacks.current.onPlayNext?.();
    };
    const onError = () => {
      // HLS.js reports its own errors; this is for direct playback.
      if (hlsRef.current) return;
      const code = video.error?.code;
      setMediaError(code === MediaError.MEDIA_ERR_NETWORK ? 'NETWORK' : 'DECODE');
    };

    video.addEventListener('timeupdate', onTime);
    video.addEventListener('progress', updateBuffered);
    video.addEventListener('durationchange', onDurationChange);
    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('canplay', onCanPlay);
    video.addEventListener('ended', onEnded);
    video.addEventListener('error', onError);
    return () => {
      video.removeEventListener('timeupdate', onTime);
      video.removeEventListener('progress', updateBuffered);
      video.removeEventListener('durationchange', onDurationChange);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('error', onError);
    };
  }, [isLive, sourceStartOffset]);

  // ── Subtitles rendered by us (styled), from text tracks ────────────────
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const tracks = Array.from(video.textTracks);
    const render = () => {
      const lines: string[] = [];
      for (const track of tracks) {
        if (track.mode === 'disabled') continue;
        for (const cue of Array.from(track.activeCues ?? [])) {
          if ('text' in cue && typeof cue.text === 'string') lines.push(cue.text);
        }
      }
      setSubtitleText(lines.join('\n'));
    };

    for (const track of tracks) track.mode = 'disabled';
    let index = externalSubtitleTracks.findIndex((track) => track.id === selectedSubtitleTrackId);
    if (index < 0 && selectedSubtitleTrackId?.startsWith('native-subtitle:')) {
      index = Number(selectedSubtitleTrackId.split(':')[1]);
    }
    const selected = index >= 0 ? tracks[index] : undefined;
    if (!selected) {
      setSubtitleText('');
      return;
    }
    selected.mode = 'hidden';
    selected.addEventListener('cuechange', render);
    render();
    return () => selected.removeEventListener('cuechange', render);
  }, [externalSubtitleTracks, selectedSubtitleTrackId]);

  // ── Tracks switched in the browser (HLS renditions, native tracks) ─────
  useEffect(() => {
    const hls = hlsRef.current;
    const video = videoRef.current;
    const index = (id: string | null | undefined) => Number(id?.split(':')[1] ?? -1);

    if (hls && selectedAudioTrackId?.startsWith('hls-audio:')) {
      hls.audioTrack = index(selectedAudioTrackId);
    }
    if (hls) {
      hls.subtitleTrack = selectedSubtitleTrackId?.startsWith('hls-subtitle:') ? index(selectedSubtitleTrackId) : -1;
    }
    // Native audio tracks are missing from the DOM typings (and from Chromium).
    const videoWithTracks: (HTMLVideoElement & { audioTracks?: ArrayLike<{ enabled: boolean }> }) | null = video;
    const nativeAudio = videoWithTracks?.audioTracks;
    if (nativeAudio && selectedAudioTrackId?.startsWith('native-audio:')) {
      Array.from(nativeAudio).forEach((track, i) => {
        track.enabled = i === index(selectedAudioTrackId);
      });
    }
  }, [selectedAudioTrackId, selectedSubtitleTrackId, url]);

  // ── Fullscreen (the Tauri window, so it also works in WKWebView) ───────
  useEffect(() => {
    const sync = () => {
      getCurrentWindow()
        .isFullscreen()
        .then(setIsFullscreen)
        .catch(() => setIsFullscreen(!!document.fullscreenElement));
    };
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      const win = getCurrentWindow();
      const next = !(await win.isFullscreen());
      await win.setFullscreen(next);
      setIsFullscreen(next);
    } catch {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await containerRef.current?.requestFullscreen();
    }
  }, []);

  // Leaving the player leaves full screen too.
  useEffect(
    () => () => {
      void getCurrentWindow()
        .setFullscreen(false)
        .catch(() => {});
    },
    [],
  );

  // ── Actions ────────────────────────────────────────────────────────────
  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => {});
    else video.pause();
  }, []);

  /** Whether `time` (seconds of the title) is inside what the stream can seek to. */
  const reachable = useCallback(
    (time: number) => {
      const video = videoRef.current;
      if (!video || streamKind !== 'hls') return true;
      const ranges = video.seekable;
      if (ranges.length === 0) return time >= sourceStartOffset;
      const start = sourceStartOffset + ranges.start(0);
      const end = sourceStartOffset + ranges.end(ranges.length - 1);
      return time >= start - 1 && time <= end + 1;
    },
    [sourceStartOffset, streamKind],
  );

  const seekTo = useCallback(
    (time: number) => {
      const video = videoRef.current;
      if (!video || isLive) return;
      const max = durationRef.current || Number.POSITIVE_INFINITY;
      const target = Math.max(0, Math.min(time, max - 1));
      seekTargetRef.current = target;
      setCurrentTime(target);
      if (farSeekTimerRef.current) clearTimeout(farSeekTimerRef.current);

      if (reachable(target) || !onSeekOutsideStream) {
        video.currentTime = Math.max(0, target - sourceStartOffset);
        return;
      }
      // The remux has not produced that part yet: wait for the remote burst
      // to settle, then prepare the stream again from there.
      farSeekTimerRef.current = setTimeout(() => {
        setIsBuffering(true);
        onSeekOutsideStream(target);
      }, FAR_SEEK_DEBOUNCE_MS);
    },
    [isLive, onSeekOutsideStream, reachable, sourceStartOffset],
  );

  const seekBy = useCallback(
    (delta: number) => {
      const video = videoRef.current;
      if (!video) return;
      const from = seekTargetRef.current ?? sourceStartOffset + video.currentTime;
      seekTo(from + delta);
    },
    [seekTo, sourceStartOffset],
  );

  const changeVolume = useCallback((next: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = next;
    video.muted = next === 0;
    setVolume(next);
    setIsMuted(next === 0);
  }, []);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  }, []);

  const focusPrimaryControl = useCallback(() => {
    const play = controlsRef.current?.querySelector<HTMLElement>('[data-player-primary]');
    if (play) focusElement(play);
  }, []);

  // ── Keyboard and TV remote ─────────────────────────────────────────────
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (isTypingTarget(event.target) && event.key !== 'Escape') return;

      // With a panel open, the app's spatial navigation drives it; only Back is ours.
      if (activePanel) {
        if (BACK_KEYS.has(event.key) && !isTypingTarget(event.target)) {
          event.preventDefault();
          onClosePanel();
          focusPrimaryControl();
        }
        return;
      }

      const wasHidden = !showControls;
      revealControls();
      const focused = document.activeElement as HTMLElement | null;
      const inControls = !!focused && !!controlsRef.current?.contains(focused);
      const onSeekBar = focused?.getAttribute('role') === 'slider';
      const key = event.key;

      if (BACK_KEYS.has(key)) {
        event.preventDefault();
        onBack();
        return;
      }
      if (key === ' ' || key === 'k' || key === 'MediaPlayPause') {
        event.preventDefault();
        togglePlay();
        return;
      }
      if (key === 'MediaPlay') return void videoRef.current?.play().catch(() => {});
      if (key === 'MediaPause') return void videoRef.current?.pause();
      if (key === 'MediaFastForward' || key === 'MediaTrackNext') {
        if (isLive) onNextChannel?.();
        else seekBy(SEEK_STEP * 3);
        return;
      }
      if (key === 'MediaRewind' || key === 'MediaTrackPrevious') {
        if (isLive) onPreviousChannel?.();
        else seekBy(-SEEK_STEP * 3);
        return;
      }
      if (key === 'ChannelUp' || key === 'PageUp') {
        event.preventDefault();
        onPreviousChannel?.();
        return;
      }
      if (key === 'ChannelDown' || key === 'PageDown') {
        event.preventDefault();
        onNextChannel?.();
        return;
      }

      const direction = KEY_DIRECTIONS[key];
      if (direction) {
        event.preventDefault();
        // Left/Right seek, unless the user is moving between buttons.
        const horizontal = direction === 'left' || direction === 'right';
        if (horizontal && (!inControls || onSeekBar || wasHidden)) {
          if (isLive) {
            if (direction === 'left') onPreviousChannel?.();
            else onNextChannel?.();
          } else {
            seekBy(direction === 'left' ? -SEEK_STEP : SEEK_STEP);
          }
          return;
        }
        if (!focused || !inControls || wasHidden) {
          focusPrimaryControl();
          return;
        }
        const next = findNextElement(focused, direction);
        if (next) focusElement(next);
        return;
      }

      if (key === 'Enter' && !inControls) {
        event.preventDefault();
        togglePlay();
        return;
      }
      if (wasHidden && key === 'Enter') {
        // The first press only wakes the controls.
        event.preventDefault();
        return;
      }

      switch (key.toLowerCase()) {
        case 'm':
          toggleMute();
          break;
        case 'f':
          void toggleFullscreen();
          break;
        case 'c':
          if (subtitleTracks.length > 0) onTogglePanel('subtitles');
          break;
        case 'a':
          if (audioTracks.length > 0) onTogglePanel('audio');
          break;
        case 'i':
          onTogglePanel('info');
          break;
        case 'n':
          onPlayNext?.();
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activePanel,
    audioTracks.length,
    focusPrimaryControl,
    isLive,
    onBack,
    onClosePanel,
    onNextChannel,
    onPlayNext,
    onPreviousChannel,
    onTogglePanel,
    revealControls,
    seekBy,
    showControls,
    subtitleTracks.length,
    toggleFullscreen,
    toggleMute,
    togglePlay,
  ]);

  // ── Next episode card ──────────────────────────────────────────────────
  const remaining = duration > 0 ? duration - currentTime : Number.POSITIVE_INFINITY;
  const showNextCard = !!onPlayNext && !!nextLabel && !nextDismissed && remaining <= NEXT_EPISODE_LEAD && !isLive;

  const shownError = externalError || mediaError;
  const errorKey = shownError ? playerErrorKey(shownError) : null;
  const controlsVisible = showControls || !!activePanel || !isPlaying;

  return (
    <div
      ref={containerRef}
      data-nav-capture={activePanel ? undefined : ''}
      className={cn('relative h-full w-full overflow-hidden bg-black select-none', !controlsVisible && 'cursor-none')}
      onMouseMove={revealControls}
      onClick={(event) => {
        if ((event.target as Element).closest('button, input, [role=slider], [data-player-panel]')) {
          return;
        }
        togglePlay();
        revealControls();
      }}
      onDoubleClick={(event) => {
        if ((event.target as Element).closest('button, input, [role=slider], [data-player-panel]')) {
          return;
        }
        void toggleFullscreen();
      }}
    >
      <video ref={videoRef} className="h-full w-full object-contain" playsInline>
        {externalSubtitleTracks.map((track) => (
          <track
            key={track.id}
            src={track.source ?? undefined}
            kind="subtitles"
            label={track.label}
            srcLang={track.language || undefined}
          />
        ))}
      </video>

      {subtitleText && selectedSubtitleTrackId && (
        <div className="pointer-events-none absolute inset-0 z-20">
          <div
            className="absolute left-1/2 max-w-[80%] -translate-x-1/2 rounded-md px-3 py-1.5 text-center leading-snug font-semibold whitespace-pre-line [text-shadow:0_2px_6px_rgba(0,0,0,0.8)]"
            style={subtitleStyle(subtitlePreferences)}
          >
            {subtitleText}
          </div>
        </div>
      )}

      {isBuffering && !errorKey && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="h-14 w-14 animate-spin rounded-full border-[3px] border-white/20 border-t-accent" />
        </div>
      )}

      <div
        ref={controlsRef}
        data-nav-scope={activePanel ? undefined : ''}
        aria-hidden={!controlsVisible}
        className={cn(
          'absolute inset-0 z-10 transition-opacity duration-300',
          controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      >
        <PlayerControls
          title={title}
          isLive={isLive}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          bufferedStart={buffered.start}
          bufferedEnd={buffered.end}
          volume={volume}
          isMuted={isMuted}
          isFullscreen={isFullscreen}
          activePanel={activePanel}
          subtitleEnabled={!!selectedSubtitleTrackId}
          subtitleCount={subtitleTracks.length}
          audioCount={audioTracks.length}
          nextLabel={nextLabel}
          onBack={onBack}
          onTogglePlay={togglePlay}
          onSeek={seekTo}
          onSeekBy={seekBy}
          onVolumeChange={changeVolume}
          onToggleMute={toggleMute}
          onToggleFullscreen={() => void toggleFullscreen()}
          onTogglePanel={onTogglePanel}
          onPlayNext={onPlayNext}
          onPreviousChannel={onPreviousChannel}
          onNextChannel={onNextChannel}
        />
      </div>

      {showNextCard && onPlayNext && nextLabel && (
        <NextEpisodeCard
          label={nextLabel}
          seconds={Math.max(0, Math.ceil(remaining))}
          onPlay={onPlayNext}
          onCancel={() => setNextDismissed(true)}
        />
      )}

      {sidePanel && (
        <div
          data-player-panel
          data-nav-scope
          className="absolute inset-y-0 right-0 z-30 w-full max-w-[440px] animate-[slide-in-right_220ms_ease-out]"
        >
          {sidePanel}
        </div>
      )}

      {errorKey && (
        <div
          data-nav-scope
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/85 backdrop-blur-sm"
        >
          <div className="mx-6 max-w-md text-center text-white">
            <AlertTriangle className="mx-auto mb-4 text-accent" size={40} />
            <h2 className="mb-2 text-2xl font-bold">{t('player.error_title')}</h2>
            <p className="mb-8 text-white/70">{t(errorKey)}</p>
            <div className="flex justify-center gap-3">
              <button
                data-autofocus
                autoFocus
                onClick={() => {
                  setMediaError(null);
                  onRetry();
                }}
                className="inline-flex items-center gap-2 rounded-md bg-white px-6 py-3 font-semibold text-black transition-transform focus-visible:scale-105 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none"
              >
                <RotateCcw size={18} />
                {t('player.retry')}
              </button>
              <button
                onClick={onBack}
                className="inline-flex items-center gap-2 rounded-md bg-white/15 px-6 py-3 font-semibold text-white transition-transform focus-visible:scale-105 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none"
              >
                <ChevronLeft size={18} />
                {t('player.back')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
