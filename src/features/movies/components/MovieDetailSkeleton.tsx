export function MovieDetailSkeleton() {
  return (
    <div aria-hidden="true" className="h-full overflow-y-auto" data-scroll-container>
      {/* Hero skeleton */}
      <div className="skeleton-shimmer relative h-[clamp(28rem,68vh,48rem)] bg-bg-secondary">
        <div className="absolute inset-0 bg-gradient-to-t from-bg-primary via-bg-primary/60 to-transparent" />
        <div className="absolute right-0 bottom-0 left-0 max-w-[min(46rem,60vw)] px-page pb-12">
          <div className="skeleton-shimmer mb-3 h-10 w-80 rounded bg-bg-tertiary" />
          <div className="mb-4 flex items-center gap-3">
            <div className="skeleton-shimmer h-5 w-12 rounded bg-bg-tertiary" />
            <div className="skeleton-shimmer h-5 w-16 rounded bg-bg-tertiary" />
            <div className="skeleton-shimmer h-5 w-20 rounded bg-bg-tertiary" />
          </div>
          <div className="skeleton-shimmer mb-2 h-4 w-full rounded bg-bg-tertiary" />
          <div className="skeleton-shimmer mb-6 h-4 w-3/4 rounded bg-bg-tertiary" />
          <div className="skeleton-shimmer h-12 w-32 rounded-lg bg-bg-tertiary" />
        </div>
      </div>

      {/* Details skeleton */}
      <div className="px-page py-8">
        <div className="grid max-w-4xl grid-cols-[1fr_280px] gap-12">
          <div>
            <div className="skeleton-shimmer mb-3 h-6 w-24 rounded bg-bg-secondary" />
            <div className="space-y-2">
              <div className="skeleton-shimmer h-4 w-full rounded bg-bg-secondary" />
              <div className="skeleton-shimmer h-4 w-full rounded bg-bg-secondary" />
              <div className="skeleton-shimmer h-4 w-2/3 rounded bg-bg-secondary" />
            </div>
          </div>
          <div className="space-y-4">
            <div className="skeleton-shimmer h-4 w-20 rounded bg-bg-secondary" />
            <div className="skeleton-shimmer h-4 w-32 rounded bg-bg-secondary" />
          </div>
        </div>
      </div>

      {/* Cast skeleton */}
      <div className="px-page pb-8">
        <div className="skeleton-shimmer mb-4 h-6 w-16 rounded bg-bg-secondary" />
        <div className="flex gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex w-[120px] shrink-0 flex-col items-center">
              <div className="skeleton-shimmer h-[120px] w-[120px] rounded-full bg-bg-secondary" />
              <div className="skeleton-shimmer mt-2 h-3 w-20 rounded bg-bg-secondary" />
              <div className="skeleton-shimmer mt-1 h-2.5 w-16 rounded bg-bg-secondary" />
            </div>
          ))}
        </div>
      </div>

      {/* Similar skeleton */}
      <div className="px-page pb-8">
        <div className="skeleton-shimmer mb-4 h-6 w-24 rounded bg-bg-secondary" />
        <div className="flex gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="w-[140px] shrink-0">
              <div className="skeleton-shimmer aspect-[2/3] rounded-xl bg-bg-secondary" />
              <div className="skeleton-shimmer mt-2 h-3 w-3/4 rounded bg-bg-secondary" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
