import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { invoke } from "@tauri-apps/api/core";
import { Delete } from "lucide-react";
import { Button } from "@/shared/components/Button";
import { DiceBearAvatar } from "@/shared/components/DiceBearAvatar";
import { cn } from "@/shared/utils/cn";
import type { Profile } from "@/shared/types/profile";

interface PinDialogProps {
  profile: Pick<Profile, "id" | "name" | "avatar_style" | "avatar_seed">;
  /** Optional line under the name (e.g. why the PIN is asked). */
  subtitle?: string;
  onSuccess: () => void;
  onCancel: () => void;
}

const PIN_LENGTH = 4;
const KEYPAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

/**
 * PIN entry that works with a keyboard (digits, Backspace, Escape) and with a
 * TV remote (on-screen keypad reachable with the arrows).
 */
export function PinDialog({ profile, subtitle, onSuccess, onCancel }: PinDialogProps) {
  const { t } = useTranslation();
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const firstKeyRef = useRef<HTMLButtonElement>(null);

  // Latest values for the document key listener, without re-subscribing.
  const stateRef = useRef({ pin, isVerifying });
  useEffect(() => {
    stateRef.current = { pin, isVerifying };
  });

  const verify = async (candidate: string) => {
    setIsVerifying(true);
    try {
      const valid = await invoke<boolean>("verify_pin", { profileId: profile.id, pin: candidate });
      if (valid) {
        onSuccess();
        return;
      }
      setError(true);
    } catch {
      setError(true);
    } finally {
      setIsVerifying(false);
    }
    setPin("");
  };

  const pressDigit = (digit: string) => {
    const { pin: current, isVerifying: busy } = stateRef.current;
    if (busy || current.length >= PIN_LENGTH) return;
    const next = current + digit;
    stateRef.current = { pin: next, isVerifying: busy };
    setError(false);
    setPin(next);
    if (next.length === PIN_LENGTH) void verify(next);
  };

  const pressDelete = () => {
    const { pin: current, isVerifying: busy } = stateRef.current;
    if (busy || current.length === 0) return;
    const next = current.slice(0, -1);
    stateRef.current = { pin: next, isVerifying: busy };
    setError(false);
    setPin(next);
  };

  // Keep handlers fresh for the listener below.
  const handlersRef = useRef({ pressDigit, pressDelete, onCancel });
  useEffect(() => {
    handlersRef.current = { pressDigit, pressDelete, onCancel };
  });

  useEffect(() => {
    firstKeyRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        handlersRef.current.pressDigit(event.key);
      } else if (event.key === "Backspace") {
        event.preventDefault();
        handlersRef.current.pressDelete();
      } else if (event.key === "Escape") {
        event.preventDefault();
        handlersRef.current.onCancel();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Keys are never `disabled`: a disabled button drops the focus, which would
  // strand a remote user after a wrong PIN.
  const keyClass =
    "h-14 w-14 rounded-full bg-white/[0.06] text-xl font-medium text-text-primary transition-colors hover:bg-white/[0.14] aria-disabled:opacity-40 cursor-pointer flex items-center justify-center";

  return (
    <div
      data-nav-scope
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[20px] animate-page-in"
    >
      <div className="mx-4 flex w-full max-w-sm flex-col items-center gap-5">
        <DiceBearAvatar
          style={profile.avatar_style}
          seed={profile.avatar_seed}
          size={96}
          className="h-24 w-24 shadow-[0_12px_40px_rgba(0,0,0,0.5)]"
        />

        <div className="text-center">
          <h2 id="pin-dialog-title" className="text-xl font-semibold text-text-primary">
            {profile.name}
          </h2>
          <p className="mt-1 text-sm text-text-secondary">{subtitle ?? t("profiles.enter_pin")}</p>
        </div>

        <div
          className={cn("flex gap-3", error && "animate-[shake_0.3s_ease-in-out]")}
          aria-live="polite"
          aria-label={t("profiles.pin_progress", { count: pin.length, total: PIN_LENGTH })}
        >
          {Array.from({ length: PIN_LENGTH }).map((_, i) => (
            <div
              key={i}
              className={cn(
                "flex h-14 w-12 items-center justify-center rounded-lg border-2 transition-all duration-200",
                error
                  ? "border-error bg-error/10"
                  : pin.length === i
                    ? "border-accent bg-bg-secondary shadow-[0_0_12px_var(--color-accent-muted)]"
                    : "border-border bg-bg-secondary/60",
              )}
            >
              {pin[i] ? <span className="h-2.5 w-2.5 rounded-full bg-white" /> : null}
            </div>
          ))}
        </div>

        <p className={cn("h-4 text-xs font-medium text-error", !error && "invisible")}>
          {t("profiles.wrong_pin")}
        </p>

        <div className="grid grid-cols-3 gap-3">
          {KEYPAD.map((digit, index) => (
            <button
              key={digit}
              ref={index === 0 ? firstKeyRef : undefined}
              type="button"
              className={keyClass}
              aria-disabled={isVerifying}
              onClick={() => pressDigit(digit)}
            >
              {digit}
            </button>
          ))}
          <span aria-hidden="true" />
          <button
            type="button"
            className={keyClass}
            aria-disabled={isVerifying}
            onClick={() => pressDigit("0")}
          >
            0
          </button>
          <button
            type="button"
            className={keyClass}
            aria-disabled={isVerifying || pin.length === 0}
            onClick={pressDelete}
            aria-label={t("profiles.pin_delete")}
          >
            <Delete size={20} />
          </button>
        </div>

        <Button variant="ghost" onClick={onCancel} className="text-text-muted">
          {t("common.cancel")}
        </Button>
      </div>
    </div>
  );
}
