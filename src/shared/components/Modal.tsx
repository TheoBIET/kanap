import { type ReactNode, useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "../utils/cn";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  className?: string;
  actions?: ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  children,
  className,
  actions,
}: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === overlayRef.current) onClose();
      }}
    >
      <div
        className={cn(
          "bg-bg-tertiary border border-border rounded-2xl shadow-[0_8px_24px_rgba(0,0,0,0.5)] max-w-md w-full mx-4 animate-in fade-in zoom-in-95",
          className,
        )}
      >
        {title && (
          <div className="flex items-center justify-between px-7 pt-7 pb-0">
            <h2 className="text-lg font-semibold text-text-primary">
              {title}
            </h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        )}
        <div className="px-7 py-5">{children}</div>
        {actions && (
          <div className="flex justify-end gap-3 px-7 pb-7">{actions}</div>
        )}
      </div>
    </div>
  );
}
