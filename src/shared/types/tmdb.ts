export interface StreamSourceInfo {
  stream_id: number;
  stream_type: "vod" | "series";
  name: string;
  is_recommended: boolean;
}

export interface HomeRowItem {
  tmdb_id: number;
  media_type: "movie" | "tv";
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  release_date: string;
  overview: string;
  stream_id: number;
  stream_type: "vod" | "series";
  available_sources?: StreamSourceInfo[];
}

export interface HomeRow {
  title_key: string;
  items: HomeRowItem[];
}

export interface HomeData {
  featured: HomeRowItem[];
  rows: HomeRow[];
}

export interface TmdbGenre {
  id: number;
  name: string;
}

export interface TmdbCastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
}

export interface TmdbSeasonSummary {
  season_number: number;
  name: string;
  episode_count: number;
  poster_path: string | null;
  air_date: string | null;
}

export interface TmdbEpisode {
  id: number;
  episode_number: number;
  name: string;
  overview: string;
  still_path: string | null;
  air_date: string | null;
  vote_average: number;
  runtime: number | null;
}

export interface TmdbMovieDetail {
  id: number;
  title: string;
  original_title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  vote_average: number;
  runtime: number | null;
  tagline: string;
  genres: TmdbGenre[];
  cast: TmdbCastMember[];
  similar: HomeRowItem[];
}

export interface TmdbTvDetail {
  id: number;
  name: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  first_air_date: string;
  vote_average: number;
  number_of_seasons: number;
  genres: TmdbGenre[];
  cast: TmdbCastMember[];
  seasons: TmdbSeasonSummary[];
  similar: HomeRowItem[];
}

export interface TmdbSeason {
  season_number: number;
  name: string;
  overview: string;
  poster_path: string | null;
  air_date: string | null;
  episodes: TmdbEpisode[];
}

export interface ContinueWatchingItem {
  stream_id: number;
  stream_type: "vod" | "series";
  name: string;
  poster_path: string;
  tmdb_id: number;
  progress: number;
  duration: number;
  /** Series only: the episode to resume. */
  episode_id?: number | null;
  last_watched?: string;
}

export interface WatchAgainItem {
  stream_id: number;
  stream_type: "vod" | "series";
  name: string;
  poster_path: string;
  tmdb_id: number;
}

export interface FavoriteItem {
  stream_id: number;
  stream_type: "vod" | "series";
  name: string;
  poster_path: string;
  tmdb_id: number;
}

export interface WatchProgress {
  progress: number;
  duration: number;
}

/** Last watched episode of a series (`get_series_progress`). */
export interface SeriesProgress extends WatchProgress {
  episode_id: number;
}
