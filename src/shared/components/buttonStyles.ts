import { cn } from '../utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'icon' | 'glass';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl';

/** Class names of a button, shared by <Button> and links styled as buttons. */
export function buttonClasses({
  variant = 'primary',
  size = 'md',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  return cn(
    'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-semibold transition-[background-color,color,box-shadow,scale] duration-200 select-none disabled:cursor-not-allowed disabled:opacity-50',
    {
      'bg-accent text-white hover:bg-accent-hover hover:shadow-[0_0_20px_var(--color-accent-muted)]':
        variant === 'primary',
      'border border-border-default bg-white/[0.04] text-text-primary hover:bg-surface-hover': variant === 'secondary',
      'bg-transparent text-text-secondary hover:bg-surface-hover hover:text-text-primary': variant === 'ghost',
      'bg-error text-white hover:bg-red-700': variant === 'danger',
      'rounded-full bg-transparent text-text-secondary hover:bg-white/10': variant === 'icon',
      'bg-white/15 text-white backdrop-blur-md hover:bg-white/25': variant === 'glass',
    },
    variant === 'icon'
      ? 'h-10 w-10 p-0'
      : {
          'h-8 px-3 py-1.5 text-sm': size === 'sm',
          'h-10 px-5 py-2 text-sm': size === 'md',
          'h-12 px-6 py-3 text-base': size === 'lg',
          'h-14 px-8 py-4 text-base': size === 'xl',
        },
    className,
  );
}
