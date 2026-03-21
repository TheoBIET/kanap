import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { X, Star, Play } from "lucide-react";
import { cn } from "../utils/cn";
import type { StreamSourceInfo } from "../types/tmdb";

interface SourcePickerSheetProps {
  open: boolean;
  onClose: () => void;
  sources: StreamSourceInfo[];
  onSelect: (streamId: number, streamType: string) => void;
}

export function SourcePickerSheet({
  open,
  onClose,
  sources,
  onSelect,
}: SourcePickerSheetProps) {
  const { t } = useTranslation();
  const overlayRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    if (open) {
      // Mount then animate in
      setAnimating(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setVisible(true);
        });
      });
    } else {
      // Animate out then unmount
      setVisible(false);
      const timer = setTimeout(() => setAnimating(false), 300);
      return () => clearTimeout(timer);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open && !animating) return null;

  // Sort: recommended first
  const sorted = [...sources].sort((a, b) =>
    a.is_recommended === b.is_recommended ? 0 : a.is_recommended ? -1 : 1,
  );

  return (
    <div
      ref={overlayRef}
      className={cn(
        "fixed inset-0 z-50 flex items-end justify-center backdrop-blur-md transition-colors duration-300",
        visible ? "bg-black/70" : "bg-black/0",
      )}
      onClick={(e) => {
        if (e.target === overlayRef.current) onClose();
      }}
    >
      <div
        className={cn(
          "bg-bg-tertiary border-t border-border rounded-t-2xl shadow-[0_-8px_24px_rgba(0,0,0,0.5)] max-w-lg w-full transition-transform duration-300 ease-out",
          visible ? "translate-y-0" : "translate-y-full",
        )}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        <div className="flex items-center justify-between px-6 pt-2 pb-3">
          <h2 className="text-base font-semibold text-text-primary">
            {t("home.choose_source")}
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-4 pb-6 space-y-1">
          {sorted.map((source, index) => (
            <button
              key={`${source.stream_id}-${source.stream_type}`}
              onClick={() => onSelect(source.stream_id, source.stream_type)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all cursor-pointer",
                visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2",
                source.is_recommended
                  ? "bg-accent/10 hover:bg-accent/20"
                  : "hover:bg-surface-hover",
              )}
              style={{
                transitionDelay: visible ? `${(index + 1) * 50}ms` : "0ms",
                transitionDuration: "300ms",
              }}
            >
              <Play size={16} className="text-text-muted shrink-0" />
              <span className="flex-1 text-sm text-text-primary truncate">
                {source.name}
              </span>
              {source.is_recommended && (
                <span className="flex items-center gap-1 text-xs text-accent font-medium shrink-0">
                  <Star size={12} className="fill-accent" />
                  {t("home.recommended")}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
