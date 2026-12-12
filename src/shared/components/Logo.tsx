import { cn } from '../utils/cn';

/** Kanap's logo: `brand/logo.svg`, served as the favicon. */
export function Logo({ className }: { className?: string }) {
  return (
    <img src="/favicon.svg" alt="" aria-hidden="true" draggable={false} className={cn('select-none', className)} />
  );
}
