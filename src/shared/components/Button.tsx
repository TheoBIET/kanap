import { type ButtonHTMLAttributes } from "react";
import { cn } from "../utils/cn";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "icon";
  size?: "sm" | "md" | "lg" | "xl";
  isLoading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  isLoading,
  className,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center font-semibold rounded-lg transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-bg-primary disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer",
        {
          "bg-accent hover:bg-accent-hover text-white hover:shadow-[0_0_20px_var(--color-accent-muted)]":
            variant === "primary",
          "bg-transparent hover:bg-surface-hover text-text-primary border border-border-default":
            variant === "secondary",
          "bg-transparent hover:bg-surface-hover text-text-secondary hover:text-text-primary":
            variant === "ghost",
          "bg-error hover:bg-red-700 text-white": variant === "danger",
          "rounded-full bg-transparent hover:bg-white/10 text-text-secondary":
            variant === "icon",
        },
        variant === "icon"
          ? "w-10 h-10 p-0"
          : {
              "px-3 py-1.5 text-sm h-8": size === "sm",
              "px-5 py-2 text-sm h-10": size === "md",
              "px-6 py-3 text-base h-12": size === "lg",
              "px-8 py-4 text-base h-14": size === "xl",
            },
        className,
      )}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <span className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
      ) : null}
      {children}
    </button>
  );
}
