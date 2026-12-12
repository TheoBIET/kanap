import { cn } from "../utils/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "icon" | "glass";
export type ButtonSize = "sm" | "md" | "lg" | "xl";

/** Class names of a button, shared by <Button> and links styled as buttons. */
export function buttonClasses({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  return cn(
    "inline-flex items-center justify-center gap-2 font-semibold rounded-lg transition-[background-color,color,box-shadow,scale] duration-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer select-none",
    {
      "bg-accent hover:bg-accent-hover text-white hover:shadow-[0_0_20px_var(--color-accent-muted)]":
        variant === "primary",
      "bg-white/[0.04] hover:bg-surface-hover text-text-primary border border-border-default":
        variant === "secondary",
      "bg-transparent hover:bg-surface-hover text-text-secondary hover:text-text-primary":
        variant === "ghost",
      "bg-error hover:bg-red-700 text-white": variant === "danger",
      "rounded-full bg-transparent hover:bg-white/10 text-text-secondary": variant === "icon",
      "bg-white/15 hover:bg-white/25 text-white backdrop-blur-md": variant === "glass",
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
  );
}
