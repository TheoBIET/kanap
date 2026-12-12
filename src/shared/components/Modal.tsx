import { X } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '../utils/cn';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  className?: string;
  actions?: ReactNode;
}

/**
 * Dialog: keeps remote/keyboard focus inside (`data-nav-scope`), closes with
 * Escape or a click on the backdrop, and gives focus back when it closes.
 */
export function Modal({ open, onClose, title, children, className, actions }: ModalProps) {
  const { t } = useTranslation();
  const overlayRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    const overlay = overlayRef.current;
    const first =
      overlay?.querySelector<HTMLElement>('[data-autofocus], [autofocus]') ??
      overlay?.querySelector<HTMLElement>(
        'input:not([disabled]), select, textarea, button:not([disabled]):not([data-modal-close])',
      );
    first?.focus({ preventScroll: true });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previous instanceof HTMLElement && document.contains(previous)) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      ref={overlayRef}
      data-nav-scope
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      className="fixed inset-0 z-50 flex animate-[fade-in_150ms_ease-out] items-center justify-center bg-black/70 backdrop-blur-md"
      onClick={(event) => {
        if (event.target === overlayRef.current) onClose();
      }}
    >
      <div
        className={cn(
          'animate-page-in mx-4 max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-border bg-bg-tertiary shadow-[0_8px_24px_rgba(0,0,0,0.5)]',
          className,
        )}
      >
        {title && (
          <div className="flex items-center justify-between px-7 pt-7 pb-0">
            <h2 id={titleId} className="text-lg font-semibold text-text-primary">
              {title}
            </h2>
            <button
              type="button"
              data-modal-close
              onClick={onClose}
              aria-label={t('common.close')}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-hover hover:text-text-primary"
            >
              <X size={18} />
            </button>
          </div>
        )}
        <div className="px-7 py-5">{children}</div>
        {actions && <div className="flex justify-end gap-3 px-7 pb-7">{actions}</div>}
      </div>
    </div>
  );
}
