import { type InputHTMLAttributes, forwardRef } from 'react';

import { cn } from '../utils/cn';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(({ label, error, className, id, ...props }, ref) => {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-xs font-medium text-text-secondary">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        className={cn(
          'h-11 w-full rounded-lg border border-border bg-bg-secondary px-3.5 py-2.5 text-sm text-text-primary transition-all duration-200 placeholder:text-text-muted focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none',
          error && 'border-error focus:ring-error/20',
          className,
        )}
        {...props}
      />
      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  );
});

Input.displayName = 'Input';
