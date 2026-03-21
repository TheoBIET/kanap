export interface XtreamCategory {
  category_id: string;
  category_name: string;
  parent_id: number;
}

export interface LiveStream {
  num: number;
  name: string;
  stream_type: string;
  stream_id: number;
  stream_icon: string;
  epg_channel_id: string;
  added: string;
  is_adult: number;
  category_id: string;
  category_ids: number[];
  tv_archive: number;
  tv_archive_duration: number;
}

export interface VodStream {
  num: number;
  name: string;
  stream_type: string;
  stream_id: number;
  stream_icon: string;
  rating: string;
  rating_5based: number;
  tmdb: string;
  trailer: string;
  added: string;
  is_adult: number;
  category_id: string;
  category_ids: number[];
  container_extension: string;
}

export interface VodInfo {
  info: VodInfoDetails;
}

export interface VodInfoDetails {
  tmdb_id: string;
  name: string;
  o_name: string;
  cover_big: string;
  movie_image: string;
  releasedate: string;
  youtube_trailer: string;
  director: string;
  actors: string;
  cast: string;
  description: string;
  plot: string;
  genre: string;
  backdrop_path: string[];
  duration_secs: number;
  duration: string;
  country: string;
}

export interface Series {
  num: number;
  name: string;
  series_id: number;
  cover: string;
  plot: string;
  cast: string;
  director: string;
  genre: string;
  release_date: string;
  rating: string;
  rating_5based: string;
  backdrop_path: string[];
  youtube_trailer: string;
  tmdb: string;
  episode_run_time: string;
  category_id: string;
  category_ids: number[];
  last_modified: string;
}

export interface SeriesInfo {
  seasons: unknown[];
  info: SeriesInfoDetails;
  episodes: Record<string, Episode[]>;
}

export interface SeriesInfoDetails {
  name: string;
  cover: string;
  plot: string;
  cast: string;
  director: string;
  genre: string;
  release_date: string;
  rating: string;
  rating_5based: string;
  backdrop_path: string[];
  youtube_trailer: string;
  tmdb: string;
  episode_run_time: string;
  category_id: string;
  category_ids: number[];
}

export interface Episode {
  id: string;
  episode_num: number;
  title: string;
  container_extension: string;
  info: EpisodeInfo;
  season: number;
  added: string;
}

export interface EpisodeInfo {
  air_date: string;
  rating: number;
  duration_secs: number;
  duration: string;
  movie_image: string;
  bitrate: number;
}

export interface EpgListing {
  id: string;
  epg_id: string;
  title: string;
  lang: string;
  start: string;
  end: string;
  description: string;
  channel_id: string;
  start_timestamp: string;
  stop_timestamp: string;
}

export interface ShortEpgResponse {
  epg_listings: EpgListing[];
}
