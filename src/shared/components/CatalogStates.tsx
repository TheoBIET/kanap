import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { AlertTriangle, RotateCcw, Users, WifiOff } from "lucide-react";
import { useProfileStore } from "../stores/profileStore";
import { toError } from "../api/guards";
import { Button } from "./Button";
import { buttonClasses } from "./buttonStyles";
import { EmptyState } from "./EmptyState";

/** The profile has no active source: explain it and point to the fix. */
export function NoSourceState({ className }: { className?: string }) {
  const { t } = useTranslation();
  const isAdmin = useProfileStore((s) => s.activeProfile?.is_admin ?? false);

  return (
    <EmptyState
      className={className}
      icon={WifiOff}
      title={t("catalog.no_source_title")}
      description={isAdmin ? t("catalog.no_source_admin") : t("catalog.no_source_member")}
      actions={
        isAdmin ? (
          <Link
            to="/admin/sources"
            data-autofocus
            className={buttonClasses({ variant: "primary", size: "lg" })}
          >
            {t("catalog.manage_sources")}
          </Link>
        ) : (
          <Link
            to="/profiles"
            data-autofocus
            className={buttonClasses({ variant: "secondary", size: "lg" })}
          >
            <Users size={18} />
            {t("nav.logout")}
          </Link>
        )
      }
    />
  );
}

/** A query failed: show what happened and offer to try again. */
export function QueryErrorState({
  error,
  onRetry,
  title,
  className,
}: {
  error: unknown;
  onRetry: () => void;
  title?: string;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <EmptyState
      className={className}
      tone="error"
      icon={AlertTriangle}
      title={title ?? t("catalog.load_error")}
      description={toError(error).message}
      actions={
        <Button size="lg" onClick={onRetry} data-autofocus>
          <RotateCcw size={18} />
          {t("common.retry")}
        </Button>
      }
    />
  );
}

/** Placeholder tiles while a grid loads. */
export function GridSkeleton({
  aspect = "poster",
  count = 18,
}: {
  aspect?: "poster" | "landscape";
  count?: number;
}) {
  return (
    <div
      aria-hidden="true"
      className="grid gap-x-5 gap-y-6"
      style={{ gridTemplateColumns: "repeat(auto-fill, minmax(11rem, 1fr))" }}
    >
      {Array.from({ length: count }).map((_, index) => (
        <div key={index}>
          <div
            className={`${aspect === "poster" ? "aspect-[2/3]" : "aspect-video"} rounded-xl bg-bg-secondary skeleton-shimmer`}
          />
          <div className="mt-3 h-3 w-3/4 rounded bg-bg-secondary skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}
