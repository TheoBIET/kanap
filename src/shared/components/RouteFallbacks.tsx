import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { AlertTriangle, Compass, Home, RotateCcw } from "lucide-react";
import { EmptyState } from "./EmptyState";
import { Button } from "./Button";
import { buttonClasses } from "./buttonStyles";
import { toError } from "../api/guards";

function Backdrop({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-tauri-drag-region
      className="flex h-full min-h-screen items-center justify-center bg-bg-primary"
      style={{ background: "radial-gradient(ellipse at center, #1a1a1a 0%, #0D0D0D 70%)" }}
    >
      {children}
    </div>
  );
}

/** Shown by the router when a screen fails to load or render. */
export function RouteErrorScreen({ error, reset }: ErrorComponentProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const message = toError(error).message;

  const retry = () => {
    reset();
    void router.invalidate();
  };

  return (
    <Backdrop>
      <EmptyState
        tone="error"
        icon={AlertTriangle}
        title={t("errors.screen_title")}
        description={
          <>
            {t("errors.screen_description")}
            {message && (
              <span className="mt-4 block break-words rounded-lg bg-white/[0.04] px-4 py-3 font-mono text-xs text-text-muted">
                {message}
              </span>
            )}
          </>
        }
        actions={
          <>
            <Button size="lg" onClick={retry} data-autofocus>
              <RotateCcw size={18} />
              {t("common.retry")}
            </Button>
            <Link to="/home" className={buttonClasses({ variant: "secondary", size: "lg" })}>
              <Home size={18} />
              {t("errors.go_home")}
            </Link>
          </>
        }
      />
    </Backdrop>
  );
}

/** Shown by the router for an unknown URL. */
export function NotFoundScreen() {
  const { t } = useTranslation();
  return (
    <Backdrop>
      <EmptyState
        icon={Compass}
        title={t("errors.not_found_title")}
        description={t("errors.not_found_description")}
        actions={
          <Link
            to="/home"
            data-autofocus
            className={buttonClasses({ variant: "primary", size: "lg" })}
          >
            <Home size={18} />
            {t("errors.go_home")}
          </Link>
        }
      />
    </Backdrop>
  );
}
