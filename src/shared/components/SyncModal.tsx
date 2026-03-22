import { useEffect, useState, useRef, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useTranslation } from "react-i18next";
import {
  CheckCircle,
  AlertCircle,
  Tv,
  Film,
  Clapperboard,
  ChevronDown,
  Terminal,
} from "lucide-react";
import { Button } from "./Button";
import { cn } from "../utils/cn";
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

function timestamp(): string {
  return new Date().toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function SyncModal({ sourceId, useActiveSync, onComplete, onCancel }: SyncModalProps) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<SyncStatus>("syncing");
  const [progress, setProgress] = useState<SyncProgress | null>(null);
  const [result, setResult] = useState<SyncComplete | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [logsOpen, setLogsOpen] = useState(false);
  const syncStarted = useRef(false);
  const logsEndRef = useRef<HTMLDivElement>(null);
  const lastStepRef = useRef<number>(0);

  const addLog = useCallback(
    (message: string, type: LogEntry["type"] = "info") => {
      setLogs((prev) => [...prev, { time: timestamp(), message, type }]);
    },
    [],
  );

  useEffect(() => {
    if (logsOpen && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs, logsOpen]);

  useEffect(() => {
    if (syncStarted.current) return;
    syncStarted.current = true;

    const syncCommand = useActiveSync ? "sync_source_active" : "sync_source";
    addLog("Starting synchronization...");
    invoke(syncCommand, { sourceId }).catch((err) => {
      addLog(`Fatal error: ${String(err)}`, "error");
      setError(String(err));
      setStatus("error");
    });
  }, [sourceId, addLog]);

  useEffect(() => {
    const unlisten: (() => void)[] = [];

    listen<SyncProgress>("sync:progress", (event) => {
      if (event.payload.source_id === sourceId) {
        const p = event.payload;
        setProgress(p);

        // Log step transitions
        if (p.step !== lastStepRef.current) {
          lastStepRef.current = p.step;
          addLog(`[${p.step}/${p.total_steps}] ${p.step_label}`);
        }

        // Log item counts at milestones
        if (p.items_count !== null && p.items_count > 0 && p.items_count % 500 === 0) {
          addLog(`  ↳ ${p.items_count.toLocaleString()} items processed`);
        }
      }
    }).then((fn) => unlisten.push(fn));

    listen<SyncComplete>("sync:complete", (event) => {
      if (event.payload.source_id === sourceId) {
        const r = event.payload;
        setResult(r);
        setStatus("complete");
        addLog(
          `Done in ${(r.duration_ms / 1000).toFixed(1)}s — ${r.live_count} channels, ${r.vod_count} movies, ${r.series_count} series`,
          "success",
        );
      }
    }).then((fn) => unlisten.push(fn));

    listen<SyncError>("sync:error", (event) => {
      if (event.payload.source_id === sourceId) {
        addLog(
          `Error step ${event.payload.step}: ${event.payload.error}`,
          "error",
        );
        setError(event.payload.error);
        setStatus("error");
      }
    }).then((fn) => unlisten.push(fn));

    return () => {
      unlisten.forEach((fn) => fn());
    };
  }, [sourceId, addLog]);

  const handleRetry = () => {
    setStatus("syncing");
    setProgress(null);
    setResult(null);
    setError(null);
    lastStepRef.current = 0;
    setLogs([]);
    syncStarted.current = false;
    const syncCommand = useActiveSync ? "sync_source_active" : "sync_source";
    addLog("Retrying synchronization...");
    invoke(syncCommand, { sourceId }).catch((err) => {
      addLog(`Fatal error: ${String(err)}`, "error");
      setError(String(err));
      setStatus("error");
    });
  };

  const progressPercent = progress
    ? (progress.step / progress.total_steps) * 100
    : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md">
      <div className="bg-bg-tertiary border border-border rounded-2xl shadow-[0_8px_24px_rgba(0,0,0,0.5)] max-w-lg w-full mx-4 p-8">
        {/* Header */}
        <h1 className="text-xl font-bold text-accent tracking-wider text-center mb-1">
          XTREAMIFY
        </h1>
        <h2 className="text-sm text-text-secondary text-center mb-8">
          {t("sync.title")}
        </h2>

        {status === "syncing" && (
          <>
            {/* Progress bar */}
            <div className="w-full h-2 bg-white/10 rounded-full mb-4 overflow-hidden">
              <div
                className="h-full bg-accent rounded-full transition-all duration-500 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {/* Step info */}
            {progress && (
              <div className="text-center space-y-2">
                <p className="text-sm text-text-primary">
                  {t(progress.step_label)}
                  {progress.items_count !== null &&
                    progress.items_count > 0 && (
                      <span className="text-accent font-mono ml-1.5">
                        ({progress.items_count.toLocaleString()})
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
            )}

            {!progress && (
              <p className="text-sm text-text-muted text-center">
                {t("sync.connecting")}
              </p>
            )}
          </>
        )}

        {status === "complete" && result && (
          <div className="space-y-6">
            <div className="flex justify-center">
              <CheckCircle size={48} className="text-success" />
            </div>

            <p className="text-center text-text-primary font-medium">
              {t("sync.complete")}
            </p>

            {/* Stats grid */}
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-bg-tertiary rounded-lg p-3 text-center">
                <Tv size={18} className="mx-auto mb-1 text-text-muted" />
                <p className="text-lg font-bold text-text-primary">
                  {result.live_count.toLocaleString()}
                </p>
                <p className="text-xs text-text-muted">
                  {t("sync.stats_channels")}
                </p>
              </div>
              <div className="bg-bg-tertiary rounded-lg p-3 text-center">
                <Film size={18} className="mx-auto mb-1 text-text-muted" />
                <p className="text-lg font-bold text-text-primary">
                  {result.vod_count.toLocaleString()}
                </p>
                <p className="text-xs text-text-muted">
                  {t("sync.stats_movies")}
                </p>
                {result.vod_tmdb_percent > 0 && (
                  <p className="text-xs text-success mt-0.5">
                    {result.vod_tmdb_percent.toFixed(0)}% TMDB
                  </p>
                )}
              </div>
              <div className="bg-bg-tertiary rounded-lg p-3 text-center">
                <Clapperboard
                  size={18}
                  className="mx-auto mb-1 text-text-muted"
                />
                <p className="text-lg font-bold text-text-primary">
                  {result.series_count.toLocaleString()}
                </p>
                <p className="text-xs text-text-muted">
                  {t("sync.stats_series")}
                </p>
                {result.series_tmdb_percent > 0 && (
                  <p className="text-xs text-success mt-0.5">
                    {result.series_tmdb_percent.toFixed(0)}% TMDB
                  </p>
                )}
              </div>
            </div>

            <p className="text-xs text-text-muted text-center">
              {t("sync.duration", {
                seconds: (result.duration_ms / 1000).toFixed(1),
              })}
            </p>

            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={onComplete}
            >
              {t("sync.continue")}
            </Button>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-6">
            <div className="flex justify-center">
              <AlertCircle size={48} className="text-error" />
            </div>

            <p className="text-center text-text-primary font-medium">
              {t("sync.error")}
            </p>

            {error && (
              <p className="text-xs text-text-muted text-center bg-bg-tertiary rounded p-3 break-all">
                {error}
              </p>
            )}

            <div className="flex gap-3">
              {onCancel && (
                <Button
                  variant="secondary"
                  size="lg"
                  className="flex-1"
                  onClick={onCancel}
                >
                  {t("common.cancel")}
                </Button>
              )}
              <Button
                variant="primary"
                size="lg"
                className="flex-1"
                onClick={handleRetry}
              >
                {t("sync.retry")}
              </Button>
            </div>
          </div>
        )}

        {/* Debug logs — foldable */}
        <div className="mt-6 border-t border-border pt-4">
          <button
            onClick={() => setLogsOpen((prev) => !prev)}
            className="flex items-center gap-2 text-xs text-text-muted hover:text-text-secondary transition-colors w-full cursor-pointer"
          >
            <Terminal size={14} />
            <span>Debug logs ({logs.length})</span>
            <ChevronDown
              size={14}
              className={cn(
                "ml-auto transition-transform",
                logsOpen && "rotate-180",
              )}
            />
          </button>

          {logsOpen && (
            <div className="mt-2 bg-bg-primary border border-border rounded-md max-h-40 overflow-y-auto font-mono text-[11px] p-3 space-y-0.5">
              {logs.length === 0 ? (
                <p className="text-text-muted">Waiting...</p>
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
