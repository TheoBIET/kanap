import { useEffect, useState, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  Tv,
  Film,
  Clapperboard,
  ChevronDown,
  Terminal,
} from "lucide-react";
import { Button } from "./Button";
import { cn } from "../utils/cn";
import { invalidateCatalog } from "../api/invalidate";
import type { SyncProgress, SyncComplete, SyncError } from "../types/sync";

interface SyncModalProps {
  sourceId: number;
  useActiveSync?: boolean;
  onComplete: () => void;
  onCancel?: () => void;
}

type SyncStatus = "syncing" | "complete" | "error";

interface LogEntry {
  time: string;
  message: string;
  type: "info" | "success" | "error";
}

/**
 * Runs a source sync and follows its events. Listeners are registered
 * before the sync starts (no lost event), filtered by source id, and
 * removed on unmount. Bumping `attempt` re-runs the whole cycle (Retry).
 */
export function SyncModal({ sourceId, useActiveSync, onComplete, onCancel }: SyncModalProps) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<SyncStatus>("syncing");
  const [progress, setProgress] = useState<SyncProgress | null>(null);
  const [result, setResult] = useState<SyncComplete | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [logsOpen, setLogsOpen] = useState(false);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Latest values for the long-lived event handlers.
  const latest = useRef({ t, language: i18n.language, onComplete, onCancel, status });
  useEffect(() => {
    latest.current = { t, language: i18n.language, onComplete, onCancel, status };
  });

  useEffect(() => {
    if (logsOpen) logsEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [logs, logsOpen]);

  useEffect(() => {
    let cancelled = false;
    let lastStep = 0;
    const unlisteners: UnlistenFn[] = [];

    const addLog = (message: string, type: LogEntry["type"] = "info") => {
      const time = new Date().toLocaleTimeString(latest.current.language, {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setLogs((prev) => [...prev, { time, message, type }]);
    };
    const fail = (message: string) => {
      setError(message);
      setStatus("error");
    };

    const start = async () => {
      const tr = latest.current.t;
      const subscriptions = await Promise.all([
        listen<SyncProgress>("sync:progress", ({ payload }) => {
          if (payload.source_id !== sourceId) return;
          setProgress(payload);
          if (payload.step !== lastStep) {
            lastStep = payload.step;
            addLog(`[${payload.step}/${payload.total_steps}] ${tr(payload.step_label)}`);
          }
          if (payload.items_count && payload.items_count % 500 === 0) {
            addLog(
              `  ↳ ${tr("sync.log_items", {
                count: payload.items_count,
                formatted: payload.items_count.toLocaleString(latest.current.language),
              })}`,
            );
          }
        }),
        listen<SyncComplete>("sync:complete", ({ payload }) => {
          if (payload.source_id !== sourceId) return;
          setResult(payload);
          setStatus("complete");
          addLog(
            tr("sync.log_done", {
              seconds: (payload.duration_ms / 1000).toFixed(1),
              live: payload.live_count,
              vod: payload.vod_count,
              series: payload.series_count,
            }),
            "success",
          );
          if (payload.failed_categories) {
            addLog(tr("sync.failed_categories", { count: payload.failed_categories }), "error");
          }
          void invalidateCatalog(queryClient);
        }),
        listen<SyncError>("sync:error", ({ payload }) => {
          if (payload.source_id !== sourceId) return;
          addLog(tr("sync.log_step_error", { step: payload.step, error: payload.error }), "error");
          fail(payload.error);
        }),
      ]);
      unlisteners.push(...subscriptions);
      // Unmounted (or retried) while subscribing: drop the listeners, don't sync.
      if (cancelled) {
        subscriptions.forEach((unlisten) => unlisten());
        return;
      }

      addLog(tr(attempt === 0 ? "sync.log_start" : "sync.log_retry"));
      try {
        await invoke(useActiveSync ? "sync_source_active" : "sync_source", { sourceId });
      } catch (err) {
        if (cancelled) return;
        addLog(tr("sync.log_fatal", { error: String(err) }), "error");
        fail(String(err));
      }
    };

    start().catch((err) => {
      if (!cancelled) fail(String(err));
    });

    return () => {
      cancelled = true;
      unlisteners.forEach((unlisten) => unlisten());
    };
  }, [sourceId, useActiveSync, attempt, queryClient]);

  // Escape: continue once done, cancel after an error (a running sync can't be stopped).
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      const { status: current, onComplete: done, onCancel: cancel } = latest.current;
      if (current === "complete") done();
      else if (current === "error") cancel?.();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleRetry = () => {
    setStatus("syncing");
    setProgress(null);
    setResult(null);
    setError(null);
    setLogs([]);
    setAttempt((value) => value + 1);
  };

  const progressPercent = progress ? (progress.step / progress.total_steps) * 100 : 0;
  const formatCount = (value: number) => value.toLocaleString(i18n.language);

  return (
    <div
      data-nav-scope
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md"
    >
      <div className="bg-bg-tertiary border border-border rounded-2xl shadow-[0_8px_24px_rgba(0,0,0,0.5)] max-w-[32rem] w-full mx-4 p-8">
        {/* Header */}
        <p className="text-xl font-bold text-accent tracking-wider text-center mb-1">XTREAMIFY</p>
        <h2 id="sync-modal-title" className="text-sm text-text-secondary text-center mb-8">
          {t("sync.title")}
        </h2>

        {status === "syncing" && (
          <div aria-live="polite">
            {/* Progress bar */}
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progressPercent)}
              aria-label={t("sync.title")}
              className="w-full h-2 bg-white/10 rounded-full mb-4 overflow-hidden"
            >
              <div
                className="h-full bg-accent rounded-full transition-all duration-500 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {progress ? (
              <div className="text-center space-y-2">
                <p className="text-sm text-text-primary">
                  {t(progress.step_label)}
                  {progress.items_count !== null && progress.items_count > 0 && (
                    <span className="text-accent font-mono ml-1.5">
                      ({formatCount(progress.items_count)})
                    </span>
                  )}
                </p>
                <p className="text-xs text-text-muted">
                  {t("sync.step_indicator", {
                    step: progress.step,
                    total: progress.total_steps,
                  })}
                </p>
              </div>
            ) : (
              <p className="text-sm text-text-muted text-center">{t("sync.connecting")}</p>
            )}
          </div>
        )}

        {status === "complete" && result && (
          <div className="space-y-6">
            <div className="flex justify-center">
              <CheckCircle size={48} className="text-success" />
            </div>

            <p className="text-center text-text-primary font-medium">{t("sync.complete")}</p>

            {/* Stats grid */}
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-bg-secondary rounded-lg p-3 text-center">
                <Tv size={18} className="mx-auto mb-1 text-text-muted" />
                <p className="text-lg font-bold text-text-primary">
                  {formatCount(result.live_count)}
                </p>
                <p className="text-xs text-text-muted">{t("sync.stats_channels")}</p>
              </div>
              <div className="bg-bg-secondary rounded-lg p-3 text-center">
                <Film size={18} className="mx-auto mb-1 text-text-muted" />
                <p className="text-lg font-bold text-text-primary">
                  {formatCount(result.vod_count)}
                </p>
                <p className="text-xs text-text-muted">{t("sync.stats_movies")}</p>
                {result.vod_tmdb_percent > 0 && (
                  <p className="text-xs text-success mt-0.5">
                    {result.vod_tmdb_percent.toFixed(0)}% TMDB
                  </p>
                )}
              </div>
              <div className="bg-bg-secondary rounded-lg p-3 text-center">
                <Clapperboard size={18} className="mx-auto mb-1 text-text-muted" />
                <p className="text-lg font-bold text-text-primary">
                  {formatCount(result.series_count)}
                </p>
                <p className="text-xs text-text-muted">{t("sync.stats_series")}</p>
                {result.series_tmdb_percent > 0 && (
                  <p className="text-xs text-success mt-0.5">
                    {result.series_tmdb_percent.toFixed(0)}% TMDB
                  </p>
                )}
              </div>
            </div>

            {!!result.failed_categories && (
              <p
                role="status"
                className="flex items-center gap-2 rounded-lg bg-warning/10 px-3 py-2.5 text-xs text-warning"
              >
                <AlertTriangle size={14} className="shrink-0" />
                {t("sync.failed_categories", { count: result.failed_categories })}
              </p>
            )}

            <p className="text-xs text-text-muted text-center">
              {t("sync.duration", {
                seconds: (result.duration_ms / 1000).toFixed(1),
              })}
            </p>

            <Button variant="primary" size="lg" className="w-full" onClick={onComplete} autoFocus>
              {t("sync.continue")}
            </Button>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-6" role="alert">
            <div className="flex justify-center">
              <AlertCircle size={48} className="text-error" />
            </div>

            <p className="text-center text-text-primary font-medium">{t("sync.error")}</p>

            {error && (
              <p className="text-xs text-text-muted text-center bg-bg-secondary rounded p-3 break-all">
                {error}
              </p>
            )}

            <div className="flex gap-3">
              {onCancel && (
                <Button variant="secondary" size="lg" className="flex-1" onClick={onCancel}>
                  {t("common.cancel")}
                </Button>
              )}
              <Button
                variant="primary"
                size="lg"
                className="flex-1"
                onClick={handleRetry}
                autoFocus
              >
                {t("sync.retry")}
              </Button>
            </div>
          </div>
        )}

        {/* Debug logs — foldable */}
        <div className="mt-6 border-t border-border pt-4">
          <button
            type="button"
            aria-expanded={logsOpen}
            onClick={() => setLogsOpen((prev) => !prev)}
            className="flex items-center gap-2 rounded-md text-xs text-text-muted hover:text-text-secondary transition-colors w-full cursor-pointer"
          >
            <Terminal size={14} />
            <span>{t("sync.debug_logs", { count: logs.length })}</span>
            <ChevronDown
              size={14}
              className={cn("ml-auto transition-transform", logsOpen && "rotate-180")}
            />
          </button>

          {logsOpen && (
            <div className="mt-2 bg-bg-primary border border-border rounded-md max-h-40 overflow-y-auto font-mono text-[0.6875rem] p-3 space-y-0.5">
              {logs.length === 0 ? (
                <p className="text-text-muted">{t("sync.waiting")}</p>
              ) : (
                logs.map((log, i) => (
                  <div key={i} className="flex gap-2">
                    <span className="text-text-muted shrink-0">{log.time}</span>
                    <span
                      className={cn(
                        log.type === "error" && "text-error",
                        log.type === "success" && "text-success",
                        log.type === "info" && "text-text-secondary",
                      )}
                    >
                      {log.message}
                    </span>
                  </div>
                ))
              )}
              <div ref={logsEndRef} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
