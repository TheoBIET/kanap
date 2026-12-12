import type { ComponentType, ReactNode } from "react";
import { cn } from "../utils/cn";

interface EmptyStateProps {
  icon: ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  tone?: "neutral" | "error";
  className?: string;
}

/** The one look for empty, error and "nothing to show yet" states. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  actions,
  tone = "neutral",
  className,
}: EmptyStateProps) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "mx-auto flex max-w-xl flex-col items-center px-6 py-16 text-center animate-page-in",
        className,
      )}
    >
      <div
        className={cn(
          "mb-6 flex h-20 w-20 items-center justify-center rounded-full border",
          tone === "error"
            ? "border-error/25 bg-error/10 text-error"
            : "border-white/[0.08] bg-gradient-to-b from-white/[0.08] to-white/[0.02] text-text-secondary",
        )}
      >
        <Icon size={34} strokeWidth={1.5} />
      </div>
      <h2 className="text-xl font-semibold text-text-primary">{title}</h2>
      {description && <p className="mt-2 text-sm leading-relaxed text-text-muted">{description}</p>}
      {actions && <div className="mt-8 flex flex-wrap justify-center gap-3">{actions}</div>}
    </div>
  );
}
