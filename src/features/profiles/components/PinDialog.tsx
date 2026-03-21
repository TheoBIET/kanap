import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { invoke } from "@tauri-apps/api/core";
import { Button } from "../../../shared/components/Button";
import { Avatar } from "../../../shared/components/Avatar";
import { cn } from "../../../shared/utils/cn";

interface PinDialogProps {
  profileId: number;
  profileName: string;
  onSuccess: () => void;
  onCancel: () => void;
}

const PIN_LENGTH = 4;

export function PinDialog({
  profileId,
  profileName,
  onSuccess,
  onCancel,
}: PinDialogProps) {
  const { t } = useTranslation();
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const verify = useCallback(
    async (enteredPin: string) => {
      setIsVerifying(true);
      setError(false);
      try {
        const valid = await invoke<boolean>("verify_pin", {
          profileId,
          pin: enteredPin,
        });
        if (valid) {
          onSuccess();
        } else {
          setError(true);
          setPin("");
          inputRef.current?.focus();
        }
      } catch {
        setError(true);
        setPin("");
        inputRef.current?.focus();
      } finally {
        setIsVerifying(false);
      }
    },
    [profileId, onSuccess],
  );

  useEffect(() => {
    if (pin.length === PIN_LENGTH) {
      verify(pin);
    }
  }, [pin, verify]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onCancel();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, "").slice(0, PIN_LENGTH);
    setError(false);
    setPin(value);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-[20px]">
      <div className="flex flex-col items-center gap-6 max-w-sm w-full mx-4">
        {/* Avatar */}
        <Avatar name={profileName} size="lg" />

        {/* Name */}
        <h2 className="text-xl font-semibold text-text-primary">
          {profileName}
        </h2>

        {/* Subtitle */}
        <p className="text-sm text-text-secondary">
          {t("profiles.enter_pin")}
        </p>

        {/* PIN display boxes */}
        <div className="flex gap-3">
          {Array.from({ length: PIN_LENGTH }).map((_, i) => (
            <div
              key={i}
              className={cn(
                "w-12 h-14 rounded-lg border-2 flex items-center justify-center transition-all duration-200",
                error
                  ? "border-error bg-error/10 animate-[shake_0.3s_ease-in-out]"
                  : pin.length === i
                    ? "border-accent bg-bg-secondary shadow-[0_0_12px_var(--color-accent-muted)]"
                    : pin.length > i
                      ? "border-border bg-bg-secondary"
                      : "border-border bg-bg-secondary/50",
              )}
            >
              {pin[i] ? (
                <span className="w-2.5 h-2.5 rounded-full bg-white" />
              ) : null}
            </div>
          ))}
        </div>

        {/* Hidden input for keyboard capture */}
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={pin}
          onChange={handleChange}
          className="sr-only"
          aria-label={t("profiles.enter_pin")}
          disabled={isVerifying}
        />

        {error && (
          <p className="text-error text-xs font-medium">
            {t("profiles.wrong_pin")}
          </p>
        )}

        <Button variant="ghost" onClick={onCancel} className="text-text-muted">
          {t("common.cancel")}
        </Button>
      </div>
    </div>
  );
}
