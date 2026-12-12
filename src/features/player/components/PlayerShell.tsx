import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useRouter } from '@tanstack/react-router';
import { invoke } from '@tauri-apps/api/core';
import { AlertTriangle, ChevronLeft, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { invalidateWatch } from '@/shared/api/invalidate';
import { Spinner } from '@/shared/components/Spinner';
import { useProfileStore } from '@/shared/stores/profileStore';
import type { MediaTrack, PlayerSession } from '@/shared/types/player';
import type { SeriesInfo } from '@/shared/types/xtream';

import { sortEpisodes, usePlayerSession, type PlayerTarget } from '../hooks/usePlayerSession';
import { playerErrorKey } from '../i18n';
import { defaultSubtitlePreferences, usePlayerPreferencesStore } from '../stores/playerPreferencesStore';
import { PlayerSidePanel } from './PlayerSidePanel';
import { VideoPlayer, type PlayerPanel, type ProgressReason } from './VideoPlayer';

const PROGRESS_SAVE_INTERVAL_MS = 10_000;

function mergeTracks(primary: MediaTrack[], secondary: MediaTrack[]) {
  const byId = new Map<string, MediaTrack>();
  for (const track of [...primary, ...secondary]) byId.set(track.id, track);
  return Array.from(byId.values());
}

/** The watch-progress type of a session; live channels have no progress. */
function progressStreamType(session: PlayerSession | null): 'vod' | 'series_episode' | null {
  if (!session || session.type === 'live') return null;
  return session.type === 'movie' ? 'vod' : 'series_episode';
}

function progressStreamId(session: PlayerSession | null): number | null {
  if (session?.type === 'movie') return session.vodId;
  if (session?.type === 'episode') return session.episodeId;
  return null;
}

function episodeCode(season: number, episode: number) {
  return `S${String(season).padStart(2, '0')}E${String(episode).padStart(2, '0')}`;
}

export function PlayerShell(target: PlayerTarget) {
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t, i18n } = useTranslation();
  const profileId = useProfileStore((state) => state.activeProfile?.id);
  const subtitlePreferences = usePlayerPreferencesStore((state) =>
    profileId ? (state.subtitleByProfile[String(profileId)] ?? defaultSubtitlePreferences) : defaultSubtitlePreferences,
  );
  const setSubtitlePreferences = usePlayerPreferencesStore((state) => state.setSubtitlePreferences);
  const resetSubtitlePreferences = usePlayerPreferencesStore((state) => state.resetSubtitlePreferences);

  const { session, startTime, error, loading, loadingKey, restartAt, retry } = usePlayerSession(
    profileId,
    target,
    i18n.language,
  );

  const [activePanel, setActivePanel] = useState<PlayerPanel | null>(null);
  const [discoveredTracks, setDiscoveredTracks] = useState<MediaTrack[]>([]);
  const [chosenAudioTrackId, setChosenAudioTrackId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Reset per-title UI state when the title changes (render-time, no effect).
  const sessionKey = session ? `${session.type}:${session.title}` : null;
  const [trackedKey, setTrackedKey] = useState(sessionKey);
  if (trackedKey !== sessionKey) {
    setTrackedKey(sessionKey);
    setActivePanel(null);
    setDiscoveredTracks([]);
    setChosenAudioTrackId(null);
  }

  const mediaTracks = useMemo(
    () => (session ? mergeTracks(session.stream.media_tracks, discoveredTracks) : []),
    [discoveredTracks, session],
  );
  const subtitleTracks = useMemo(
    () => mediaTracks.filter((track) => track.kind === 'subtitle' && track.available),
    [mediaTracks],
  );
  const audioTracks = useMemo(
    () => mediaTracks.filter((track) => track.kind === 'audio' && track.available),
    [mediaTracks],
  );
  const selectedAudioTrackId =
    chosenAudioTrackId ??
    session?.stream.selected_audio_track_id ??
    (audioTracks.find((track) => track.is_default) ?? audioTracks[0])?.id ??
    null;
  // A remembered subtitle track that this title does not have is ignored.
  const selectedSubtitleTrackId = subtitleTracks.some((track) => track.id === subtitlePreferences.trackId)
    ? subtitlePreferences.trackId
    : null;

  const handleDiscoveredTracks = useCallback((tracks: MediaTrack[]) => {
    setDiscoveredTracks((current) =>
      current.length === tracks.length && current.every((track, i) => track.id === tracks[i]?.id) ? current : tracks,
    );
  }, []);

  // ── Watch progress ─────────────────────────────────────────────────────
  const lastSaveRef = useRef(0);
  const positionRef = useRef<{ time: number; duration: number } | null>(null);
  // Primitive deps: a restart (seek, audio track) keeps the same target.
  const streamType = progressStreamType(session);
  const streamId = progressStreamId(session);
  const seriesId = session?.type === 'episode' ? session.seriesId : null;
  const progressTarget = useMemo(
    () => (streamType && streamId !== null ? { streamId, streamType, seriesId } : null),
    [seriesId, streamId, streamType],
  );

  const persistProgress = useCallback(
    (time: number, duration: number) => {
      if (!profileId || !progressTarget || duration <= 0) return;
      void invoke('save_watch_progress', {
        profileId,
        ...progressTarget,
        progress: Math.floor(time),
        duration: Math.floor(duration),
      }).catch(() => {});
    },
    [profileId, progressTarget],
  );

  const handleProgress = useCallback(
    (time: number, duration: number, reason: ProgressReason) => {
      positionRef.current = { time, duration };
      const now = Date.now();
      if (reason === 'tick' && now - lastSaveRef.current < PROGRESS_SAVE_INTERVAL_MS) return;
      lastSaveRef.current = now;
      persistProgress(time, duration);
      if (reason !== 'tick') void invalidateWatch(queryClient, profileId);
    },
    [persistProgress, profileId, queryClient],
  );

  // Save where we stopped when leaving the title (route change, next episode).
  useEffect(() => {
    lastSaveRef.current = 0;
    positionRef.current = null;
    return () => {
      const last = positionRef.current;
      if (last) {
        persistProgress(last.time, last.duration);
        void invalidateWatch(queryClient, profileId);
      }
    };
  }, [persistProgress, profileId, queryClient]);

  // ── Navigation ─────────────────────────────────────────────────────────
  const handleBack = useCallback(() => {
    if (router.history.canGoBack()) {
      router.history.back();
      return;
    }
    if (target.kind === 'live') void navigate({ to: '/live' });
    else if (target.kind === 'movie') void navigate({ to: '/movies/$vodId', params: { vodId: String(target.vodId) } });
    else void navigate({ to: '/series/$seriesId', params: { seriesId: String(target.seriesId) } });
  }, [navigate, router, target]);

  const handleSelectEpisode = useCallback(
    (episodeId: string) => {
      if (!session || session.type !== 'episode') return;
      void navigate({
        to: '/series/$seriesId/$episodeId',
        params: { seriesId: String(session.seriesId), episodeId },
        replace: true,
      });
    },
    [navigate, session],
  );

  const zap = useCallback(
    (offset: number) => {
      if (!session || session.type !== 'live' || session.zapping.length < 2) return;
      const index = session.zapping.findIndex((channel) => channel.stream_id === session.streamId);
      const next = session.zapping[(index + offset + session.zapping.length) % session.zapping.length];
      if (!next) return;
      void navigate({
        to: '/live/$streamId',
        params: { streamId: String(next.stream_id) },
        replace: true,
      });
    },
    [navigate, session],
  );

  const handleSelectSeriesSimilar = async (seriesId: number) => {
    if (!profileId) return;
    setActionLoading(true);
    try {
      const info = await invoke<SeriesInfo>('get_series_info', { profileId, seriesId });
      const first = sortEpisodes(Object.values(info.episodes).flat())[0];
      if (first) {
        await navigate({
          to: '/series/$seriesId/$episodeId',
          params: { seriesId: String(seriesId), episodeId: String(first.id) },
          replace: true,
        });
      }
    } catch {
      // The series detail page explains what is wrong better than the player can.
      await navigate({ to: '/series/$seriesId', params: { seriesId: String(seriesId) } });
    } finally {
      setActionLoading(false);
    }
  };

  /** Backend audio tracks (`audio:N`) need the remux restarted; others switch in place. */
  const handleSelectAudio = (trackId: string) => {
    setChosenAudioTrackId(trackId);
    if (trackId.startsWith('audio:') && trackId !== session?.stream.selected_audio_track_id) {
      const time = positionRef.current?.time ?? startTime;
      void restartAt(time, Number(trackId.split(':')[1]));
    }
  };

  const handleSeekOutsideStream = useCallback(
    (time: number) => {
      const audio = chosenAudioTrackId?.startsWith('audio:') ? Number(chosenAudioTrackId.split(':')[1]) : null;
      void restartAt(time, audio);
    },
    [chosenAudioTrackId, restartAt],
  );

  if (!profileId) return null;

  if (!session) {
    return (
      <div className="relative flex h-full flex-col items-center justify-center gap-5 bg-black text-white">
        <button
          onClick={handleBack}
          data-autofocus={error ? undefined : ''}
          aria-label={t('player.back')}
          className="absolute top-8 left-10 inline-flex h-11 w-11 items-center justify-center rounded-full text-white/80 transition-all hover:bg-white/15 focus-visible:bg-white focus-visible:text-black focus-visible:outline-none"
        >
          <ChevronLeft size={28} />
        </button>
        {error && !loading ? (
          <div className="mx-6 max-w-md text-center">
            <AlertTriangle className="mx-auto mb-4 text-accent" size={40} />
            <h1 className="mb-2 text-2xl font-bold">{t('player.error_title')}</h1>
            <p className="mb-8 text-white/70">{t(playerErrorKey(error))}</p>
            <button
              data-autofocus
              onClick={retry}
              className="inline-flex items-center gap-2 rounded-md bg-white px-6 py-3 font-semibold text-black transition-transform focus-visible:scale-105 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none"
            >
              <RotateCcw size={18} />
              {t('player.retry')}
            </button>
          </div>
        ) : (
          <>
            <Spinner size="lg" />
            <p className="text-sm text-white/60">{t(loadingKey)}</p>
          </>
        )}
      </div>
    );
  }

  const nextEpisode = session.type === 'episode' ? session.nextEpisode : null;
  const nextLabel = nextEpisode ? episodeCode(nextEpisode.season, nextEpisode.episode_num) : undefined;
  const isLive = session.type === 'live';

  return (
    <div className="relative h-full bg-black">
      <VideoPlayer
        url={session.stream.playback_url}
        title={session.title}
        isLive={isLive}
        knownDuration={isLive ? undefined : session.duration}
        streamKind={session.stream.stream_kind}
        sourceStartOffset={session.stream.start_offset_seconds}
        startTime={startTime}
        mediaTracks={mediaTracks}
        selectedSubtitleTrackId={selectedSubtitleTrackId}
        selectedAudioTrackId={selectedAudioTrackId}
        subtitlePreferences={subtitlePreferences}
        activePanel={activePanel}
        nextLabel={nextLabel}
        externalError={error}
        onBack={handleBack}
        onRetry={retry}
        onProgress={handleProgress}
        onSeekOutsideStream={handleSeekOutsideStream}
        onPlayNext={nextEpisode ? () => handleSelectEpisode(String(nextEpisode.id)) : undefined}
        onPreviousChannel={isLive ? () => zap(-1) : undefined}
        onNextChannel={isLive ? () => zap(1) : undefined}
        onTogglePanel={(panel) => setActivePanel((current) => (current === panel ? null : panel))}
        onClosePanel={() => setActivePanel(null)}
        onDiscoveredTracks={handleDiscoveredTracks}
        sidePanel={
          activePanel ? (
            <PlayerSidePanel
              activePanel={activePanel}
              session={session}
              subtitlePreferences={subtitlePreferences}
              subtitleTracks={subtitleTracks}
              audioTracks={audioTracks}
              selectedSubtitleTrackId={selectedSubtitleTrackId}
              selectedAudioTrackId={selectedAudioTrackId}
              onClose={() => setActivePanel(null)}
              onSelectSubtitle={(trackId) => setSubtitlePreferences(profileId, { trackId })}
              onSelectAudio={handleSelectAudio}
              onSubtitlePreferenceChange={(patch) => setSubtitlePreferences(profileId, patch)}
              onSubtitleReset={() => resetSubtitlePreferences(profileId)}
              onZap={(streamId) =>
                void navigate({
                  to: '/live/$streamId',
                  params: { streamId: String(streamId) },
                  replace: true,
                })
              }
              onSelectEpisode={handleSelectEpisode}
              onSelectMovieSimilar={(vodId) =>
                void navigate({
                  to: '/movies/$vodId/play',
                  params: { vodId: String(vodId) },
                  replace: true,
                })
              }
              onSelectSeriesSimilar={handleSelectSeriesSimilar}
            />
          ) : null
        }
      />

      {actionLoading && (
        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-black/40">
          <Spinner size="lg" />
        </div>
      )}
    </div>
  );
}
