import type { ComponentType, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SearchX } from "lucide-react";
import type { CatalogView } from "./catalogView";
import { EmptyState } from "./EmptyState";
import { GridSkeleton, NoSourceState, QueryErrorState } from "./CatalogStates";

interface CatalogScreenProps {
  title: string;
  /** Translated "1 234 films" label, shown next to the title. */
  countLabel?: string;
  view: CatalogView;
  /** Category chips (hidden while searching). */
  tabs?: ReactNode;
  aspect: "poster" | "landscape";
  emptyIcon: ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
  emptyTitle: string;
  emptyDescription?: string;
  searchQuery?: string;
  error?: unknown;
  onRetry?: () => void;
  /** The grid, rendered when `view` is "ready". */
  children: ReactNode;
}

/** Shared frame of the Live, Movies and Series catalogs. */
export function CatalogScreen({
  title,
  countLabel,
  view,
  tabs,
  aspect,
  emptyIcon,
  emptyTitle,
  emptyDescription,
  searchQuery,
  error,
  onRetry,
  children,
}: CatalogScreenProps) {
  const { t } = useTranslation();
  const searching = !!searchQuery;

  let body: ReactNode;
  switch (view) {
    case "no-source":
      body = <NoSourceState />;
      break;
    case "scope-error":
    case "categories-error":
    case "list-error":
      body = <QueryErrorState error={error} onRetry={() => onRetry?.()} />;
      break;
    case "loading":
      body = <GridSkeleton aspect={aspect} />;
      break;
    case "empty":
      body = searching ? (
        <EmptyState
          icon={SearchX}
          title={t("catalog.no_results", { query: searchQuery })}
          description={t("catalog.no_results_hint")}
        />
      ) : (
        <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} />
      );
      break;
    default:
      body = children;
  }

  const showTabs = !searching && view !== "no-source" && view !== "scope-error";

  return (
    <div className="h-full overflow-y-auto" data-scroll-container>
      <div className="mx-auto w-full max-w-[160rem] px-page pb-16 pt-24">
        <header className="mb-6 flex items-baseline gap-3">
          <h1 className="text-[clamp(1.75rem,2.2vw,2.5rem)] font-bold tracking-tight text-text-primary">
            {searching ? t("catalog.search_title", { query: searchQuery }) : title}
          </h1>
          {countLabel && view === "ready" && (
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-text-muted">
              {countLabel}
            </span>
          )}
        </header>
        {showTabs && tabs}
        {body}
      </div>
    </div>
  );
}
