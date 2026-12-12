import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle, AlertCircle, Download } from "lucide-react";
import { Button } from "./Button";
import { useUpdateStore } from "../stores/updateStore";
import { useUpdateChecker } from "../hooks/useUpdateChecker";

export function UpdateModal() {
  const { t } = useTranslation();
  const { status, version, progress, error } = useUpdateStore();
  const { downloadAndInstall, restart, checkForUpdate } = useUpdateChecker();
  const dismissible = status === "available" || status === "error";

  useEffect(() => {
    if (!dismissible) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") useUpdateStore.getState().reset();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [dismissible]);

  if (status === "idle" || status === "checking") return null;

  return (
    <div
      data-nav-scope
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-md"
    >
      <div className="bg-bg-tertiary border border-border rounded-2xl shadow-[0_8px_24px_rgba(0,0,0,0.5)] max-w-lg w-full mx-4 p-8">
        <h1 className="text-xl font-bold text-accent tracking-wider text-center mb-1">XTREAMIFY</h1>

        {status === "available" && (
          <div className="space-y-6 mt-6">
            <div className="flex justify-center">
              <Download size={48} className="text-accent" />
            </div>

            <div className="text-center space-y-2">
              <p className="text-lg font-medium text-text-primary">{t("update.available_title")}</p>
              <p className="text-sm text-text-secondary">
                {t("update.available_message", { version })}
              </p>
            </div>

            <div className="flex gap-3">
              <Button
                variant="ghost"
                size="lg"
                className="flex-1"
                onClick={() => useUpdateStore.getState().reset()}
              >
                {t("update.later")}
              </Button>
              <Button
                variant="primary"
                size="lg"
                className="flex-1"
                onClick={downloadAndInstall}
                data-autofocus
                autoFocus
              >
                {t("update.update_now")}
              </Button>
            </div>
          </div>
        )}

        {status === "downloading" && (
          <div className="space-y-6 mt-6">
            <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-accent rounded-full transition-all duration-300 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="text-center space-y-1">
              <p className="text-sm text-text-primary">{t("update.downloading")}</p>
              <p className="text-2xl font-bold text-accent font-mono">{progress}%</p>
            </div>
          </div>
        )}

        {status === "ready" && (
          <div className="space-y-6 mt-6">
            <div className="flex justify-center">
              <CheckCircle size={48} className="text-success" />
            </div>

            <div className="text-center space-y-2">
              <p className="text-lg font-medium text-text-primary">{t("update.ready_title")}</p>
              <p className="text-sm text-text-secondary">{t("update.ready_message")}</p>
            </div>

            <Button variant="primary" size="lg" className="w-full" onClick={restart} autoFocus>
              {t("update.restart")}
            </Button>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-6 mt-6">
            <div className="flex justify-center">
              <AlertCircle size={48} className="text-error" />
            </div>

            <p className="text-center text-text-primary font-medium">{t("update.error")}</p>

            {error && (
              <p className="text-xs text-text-muted text-center bg-bg-primary rounded p-3 break-all">
                {error}
              </p>
            )}

            <div className="flex gap-3">
              <Button
                variant="secondary"
                size="lg"
                className="flex-1"
                onClick={() => useUpdateStore.getState().reset()}
              >
                {t("update.later")}
              </Button>
              <Button
                variant="primary"
                size="lg"
                className="flex-1"
                onClick={checkForUpdate}
                autoFocus
              >
                {t("update.retry")}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
