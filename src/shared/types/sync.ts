export interface SyncProgress {
  source_id: number;
  step: number;
  total_steps: number;
  step_label: string;
  items_count: number | null;
}

export interface SyncComplete {
  source_id: number;
  live_count: number;
  vod_count: number;
  series_count: number;
  vod_tmdb_percent: number;
  series_tmdb_percent: number;
  duration_ms: number;
  /** Categories that could not be fetched (the rest synced fine). */
  failed_categories?: number;
}

export interface SyncError {
  source_id: number;
  step: number;
  error: string;
}

export interface SourceStats {
  last_sync_at: string | null;
  live_count: number;
  vod_count: number;
  series_count: number;
  vod_tmdb_percent: number;
  series_tmdb_percent: number;
}
