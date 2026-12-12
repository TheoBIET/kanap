import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { X, Star, Play, Check } from "lucide-react";
import { cn } from "../utils/cn";
import type { StreamSourceInfo } from "../types/tmdb";

interface SourcePickerSheetProps {
  /** Render the sheet only while it is open: it animates in on mount. */
  onClose: () => void;
  sources: StreamSourceInfo[];
  onSelect: (streamId: number, streamType: string) => void;
  /** The version currently displayed, marked as such. */
  currentStreamId?: number;
  title?: string;
}

/** Bottom sheet listing the versions of a title (same TMDB id). */
export function SourcePickerSheet({
  onClose,
  sources,
  onSelect,
  currentStreamId,
  title,
}: SourcePickerSheetProps) {
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<Element | null>(null);

  useEffect(() => {
    returnFocusRef.current = document.activeElement;
    listRef.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      const previous = returnFocusRef.current;
      if (previous instanceof HTMLElement && document.contains(previous)) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [onClose]);

  const sorted = [...sources].sort((a, b) =>
    a.is_recommended === b.is_recommended ? 0 : a.is_recommended ? -1 : 1,
  );

  return (
    <div
      data-nav-scope
      role="dialog"
      aria-modal="true"
      aria-labelledby="source-picker-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-md animate-[fade-in_200ms_ease-out]"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[36rem] rounded-t-2xl border-t border-border bg-bg-tertiary shadow-[0_-8px_24px_rgba(0,0,0,0.5)] animate-[sheet-in_300ms_ease-out]">
        <div className="flex justify-center pb-1 pt-3">
          <div className="h-1 w-10 rounded-full bg-white/20" />
        </div>

        <div className="flex items-center justify-between px-6 pb-3 pt-2">
          <h2 id="source-picker-title" className="text-base font-semibold text-text-primary">
            {title ?? t("home.choose_source")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-hover hover:text-text-primary cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div ref={listRef} className="max-h-[60vh] space-y-1 overflow-y-auto px-4 pb-6">
          {sorted.map((source) => {
            const current = source.stream_id === currentStreamId;
            return (
              <button
                key={`${source.stream_id}-${source.stream_type}`}
                type="button"
                onClick={() => onSelect(source.stream_id, source.stream_type)}
                aria-current={current || undefined}
                className={cn(
                  "focus-soft flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left transition-colors cursor-pointer",
                  source.is_recommended
                    ? "bg-accent/10 hover:bg-accent/20"
                    : "hover:bg-surface-hover",
                )}
              >
                {current ? (
                  <Check size={16} className="shrink-0 text-success" />
                ) : (
                  <Play size={16} className="shrink-0 text-text-muted" />
                )}
                <span className="flex-1 truncate text-sm text-text-primary">{source.name}</span>
                {source.is_recommended && (
                  <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-accent">
                    <Star size={12} className="fill-accent" />
                    {t("home.recommended")}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
