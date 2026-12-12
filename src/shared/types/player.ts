import type { HomeRowItem, TmdbMovieDetail, TmdbTvDetail } from "./tmdb";
import type { Episode, EpgListing, LiveStream, SeriesInfoDetails, VodInfoDetails } from "./xtream";

export interface MediaTrack {
  id: string;
  kind: "audio" | "subtitle";
  index: number;
  label: string;
  language: string;
  codec: string;
  channels?: number | null;
  is_default: boolean;
  is_forced: boolean;
  source?: string | null;
  available: boolean;
}

export interface PreparedStream {
  playback_url: string;
  stream_kind: "direct" | "hls";
  media_tracks: MediaTrack[];
  selected_audio_track_id?: string | null;
  start_offset_seconds: number;
}

export interface SubtitlePreferences {
  trackId: string | null;
  size: number;
  fontFamily: "sans" | "serif" | "mono" | "casual" | "small-caps";
  textColor: string;
  backgroundColor: string;
  position: "top" | "center" | "bottom";
}

export interface PlayerInfoPanelData {
  title: string;
  subtitle?: string;
  description?: string;
}

export interface PlayerMovieSession {
  type: "movie";
  vodId: number;
  title: string;
  stream: PreparedStream;
  duration: number;
  movie: VodInfoDetails;
  containerExtension: string;
  tmdbDetail?: TmdbMovieDetail | null;
  similar: HomeRowItem[];
}

export interface PlayerEpisodeSession {
  type: "episode";
  seriesId: number;
  episodeId: number;
  title: string;
  stream: PreparedStream;
  duration: number;
  series: SeriesInfoDetails;
  currentEpisode: Episode;
  episodes: Episode[];
  tmdbDetail?: TmdbTvDetail | null;
  similar: HomeRowItem[];
  nextEpisode?: Episode | null;
  containerExtension: string;
}

export interface PlayerLiveSession {
  type: "live";
  streamId: number;
  title: string;
  stream: PreparedStream;
  currentChannel: LiveStream;
  epg: EpgListing[];
  zapping: LiveStream[];
}

export type PlayerSession = PlayerMovieSession | PlayerEpisodeSession | PlayerLiveSession;
