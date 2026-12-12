import { useState, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { invoke } from "@tauri-apps/api/core";
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Wifi,
  WifiOff,
  RefreshCw,
  Tv,
  Film,
  Clapperboard,
  Clock,
  ChevronLeft,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/shared/components/Button";
import { QueryErrorState } from "@/shared/components/CatalogStates";
import { invalidateCatalog, invalidateSources } from "@/shared/api/invalidate";
import { toError } from "@/shared/api/guards";
import { formatRelativeTime } from "@/shared/utils/format";
import { Modal } from "@/shared/components/Modal";
import { Spinner } from "@/shared/components/Spinner";
import { SyncModal } from "@/shared/components/SyncModal";
import { SourceWizard } from "../components/SourceWizard";
import type { Source } from "@/shared/types/profile";
import type { SourceStats } from "@/shared/types/sync";

type ConnectionStatus = "idle" | "testing" | "success" | "error";

export function SourcesPage() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [connectionErrors, setConnectionErrors] = useState<Record<number, string>>({});
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<Source | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Source | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [connectionStatuses, setConnectionStatuses] = useState<Record<number, ConnectionStatus>>(
    {},
  );
  const [sourceStats, setSourceStats] = useState<Record<number, SourceStats>>({});
  const [syncSourceId, setSyncSourceId] = useState<number | null>(null);

  const fetchSources = useCallback(async () => {
    try {
      const data = await invoke<Source[]>("get_sources");
      setSources(data);
      const entries = await Promise.all(
        data.map(async (source) => {
          try {
            const stats = await invoke<SourceStats>("get_source_stats", { sourceId: source.id });
            return [source.id, stats] as const;
          } catch {
            return null; // Stats are informative only.
          }
        }),
      );
      setLoadError(null);
      setSourceStats(
        Object.fromEntries(entries.filter((entry) => entry !== null)) as Record<
          number,
          SourceStats
        >,
      );
    } catch (error) {
      setLoadError(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSources();
  }, [fetchSources]);

  const openAddModal = () => {
    setEditingSource(null);
    setWizardOpen(true);
  };

  const openEditModal = (source: Source) => {
    setEditingSource(source);
    setWizardOpen(true);
  };

  /** Tests a stored source with its stored password. */
  const handleTest = async (sourceId: number) => {
    setConnectionStatuses((prev) => ({ ...prev, [sourceId]: "testing" }));
    setConnectionErrors((prev) => ({ ...prev, [sourceId]: "" }));
    try {
      await invoke("test_saved_source", { sourceId });
      setConnectionStatuses((prev) => ({ ...prev, [sourceId]: "success" }));
    } catch (error) {
      setConnectionStatuses((prev) => ({ ...prev, [sourceId]: "error" }));
      setConnectionErrors((prev) => ({ ...prev, [sourceId]: toError(error).message }));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await invoke("delete_source", { id: deleteTarget.id });
      setDeleteTarget(null);
      await invalidateSources(queryClient);
      await fetchSources();
    } catch (error) {
      setDeleteError(toError(error).message);
    } finally {
      setDeleting(false);
    }
  };

  const handleSyncComplete = () => {
    setSyncSourceId(null);
    void invalidateCatalog(queryClient);
    void fetchSources();
  };

  const renderConnectionIcon = (status: ConnectionStatus) => {
    switch (status) {
      case "testing":
        return <Spinner size="sm" />;
      case "success":
        return (
          <Check size={16} className="text-green-500" aria-label={t("admin.connection_success")} />
        );
      case "error":
        return <X size={16} className="text-red-500" aria-label={t("admin.connection_failed")} />;
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" />
      </div>
    );
  }

  if (loadError) {
    return (
      <QueryErrorState
        error={loadError}
        onRetry={() => {
          setLoading(true);
          setLoadError(null);
          void fetchSources();
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-[120rem] px-page pb-12 pt-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link
            to="/admin"
            aria-label={t("common.back")}
            className="flex items-center justify-center w-9 h-9 rounded-lg border border-border text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors"
          >
            <ChevronLeft size={18} />
          </Link>
          <h2 className="text-2xl font-bold text-text-primary">{t("admin.sources_title")}</h2>
        </div>
        <Button onClick={openAddModal} size="md">
          <Plus size={16} className="mr-1.5" />
          {t("admin.add_source")}
        </Button>
      </div>

      {/* Empty state */}
      {sources.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-text-secondary">
          <WifiOff size={48} className="mb-4 opacity-50" />
          <p className="text-lg mb-2">{t("admin.no_sources")}</p>
          <p className="text-sm mb-6 text-text-muted">{t("admin.no_sources_hint")}</p>
          <Button onClick={openAddModal}>
            <Plus size={16} className="mr-1.5" />
            {t("admin.add_source")}
          </Button>
        </div>
      ) : (
        /* Sources list */
        <div className="grid max-w-[64rem] gap-4">
          {sources.map((source) => {
            const stats = sourceStats[source.id];
            return (
              <div key={source.id} className="bg-bg-secondary border border-border rounded-xl p-5">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Wifi size={16} className="text-accent shrink-0" />
                      <h3 className="font-semibold text-text-primary truncate">{source.name}</h3>
                    </div>
                    <p className="text-sm text-text-secondary truncate">{source.url}</p>
                    <p className="text-sm text-text-muted mt-0.5">{source.username}</p>
                  </div>

                  <div className="flex items-center gap-2 ml-4 shrink-0">
                    <div className="w-5 flex items-center justify-center">
                      {renderConnectionIcon(connectionStatuses[source.id] ?? "idle")}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleTest(source.id)}
                      disabled={connectionStatuses[source.id] === "testing"}
                    >
                      {t("admin.test_connection")}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setSyncSourceId(source.id)}>
                      <RefreshCw size={14} className="mr-1" />
                      {t("sync.refresh")}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditModal(source)}
                      aria-label={t("admin.edit_source_named", { name: source.name })}
                    >
                      <Pencil size={14} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(source);
                      }}
                      aria-label={t("admin.delete_source_named", { name: source.name })}
                    >
                      <Trash2 size={14} className="text-red-400" />
                    </Button>
                  </div>
                </div>

                {connectionErrors[source.id] && (
                  <p role="alert" className="mt-3 text-xs text-error">
                    {t("admin.connection_failed")} — {connectionErrors[source.id]}
                  </p>
                )}

                {/* Sync stats */}
                {stats && (
                  <div className="mt-3 pt-3 border-t border-border">
                    <div className="flex items-center gap-4 text-xs text-text-muted">
                      <span className="flex items-center gap-1">
                        <Clock size={12} />
                        {stats.last_sync_at
                          ? `${t("sync.last_sync")} : ${formatRelativeTime(stats.last_sync_at, i18n.language)}`
                          : t("sync.never_synced")}
                      </span>
                      {stats.last_sync_at && (
                        <>
                          <span className="flex items-center gap-1">
                            <Tv size={12} />
                            {stats.live_count.toLocaleString()} {t("sync.stats_channels")}
                          </span>
                          <span className="flex items-center gap-1">
                            <Film size={12} />
                            {stats.vod_count.toLocaleString()} {t("sync.stats_movies")}
                            {stats.vod_tmdb_percent > 0 && (
                              <span className="text-success">
                                ({stats.vod_tmdb_percent.toFixed(0)}% TMDB)
                              </span>
                            )}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clapperboard size={12} />
                            {stats.series_count.toLocaleString()} {t("sync.stats_series")}
                            {stats.series_tmdb_percent > 0 && (
                              <span className="text-success">
                                ({stats.series_tmdb_percent.toFixed(0)}% TMDB)
                              </span>
                            )}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Source Wizard */}
      {wizardOpen && (
        <SourceWizard
          source={editingSource ?? undefined}
          onComplete={() => {
            setWizardOpen(false);
            setEditingSource(null);
            void invalidateSources(queryClient);
            void fetchSources();
          }}
          onCancel={() => {
            setWizardOpen(false);
            setEditingSource(null);
          }}
        />
      )}

      {/* Delete confirmation modal */}
      <Modal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title={t("common.confirm")}
      >
        <p className="text-text-secondary mb-6">{t("admin.delete_source_confirm")}</p>
        {deleteError && (
          <p role="alert" className="mb-6 rounded-lg bg-error/10 px-3 py-2.5 text-sm text-error">
            {deleteError}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
            {t("common.cancel")}
          </Button>
          <Button variant="danger" onClick={() => void handleDelete()} isLoading={deleting}>
            {t("common.delete")}
          </Button>
        </div>
      </Modal>

      {/* Sync modal */}
      {syncSourceId && (
        <SyncModal
          sourceId={syncSourceId}
          useActiveSync
          onComplete={handleSyncComplete}
          onCancel={() => setSyncSourceId(null)}
        />
      )}
    </div>
  );
}
