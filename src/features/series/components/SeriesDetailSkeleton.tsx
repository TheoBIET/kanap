export function SeriesDetailSkeleton() {
  return (
    <div aria-hidden="true" className="h-full overflow-y-auto" data-scroll-container>
      {/* Hero skeleton */}
      <div className="skeleton-shimmer relative h-[clamp(28rem,68vh,48rem)] bg-bg-secondary">
        <div className="absolute inset-0 bg-gradient-to-t from-bg-primary via-bg-primary/60 to-transparent" />
        <div className="absolute right-0 bottom-0 left-0 max-w-[min(46rem,60vw)] px-page pb-12">
          <div className="skeleton-shimmer mb-3 h-10 w-72 rounded bg-bg-tertiary" />
          <div className="mb-4 flex items-center gap-3">
            <div className="skeleton-shimmer h-5 w-12 rounded bg-bg-tertiary" />
            <div className="skeleton-shimmer h-5 w-20 rounded bg-bg-tertiary" />
            <div className="skeleton-shimmer h-5 w-24 rounded bg-bg-tertiary" />
          </div>
          <div className="skeleton-shimmer h-12 w-36 rounded-lg bg-bg-tertiary" />
        </div>
      </div>

      {/* Content skeleton */}
      <div className="px-page py-8">
        <div className="skeleton-shimmer mb-2 h-4 w-full max-w-3xl rounded bg-bg-secondary" />
        <div className="skeleton-shimmer mb-8 h-4 w-2/3 max-w-3xl rounded bg-bg-secondary" />

        {/* Episode list skeleton */}
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 py-4">
              <div className="skeleton-shimmer h-[124px] w-[220px] shrink-0 rounded-lg bg-bg-secondary" />
              <div className="flex-1">
                <div className="skeleton-shimmer mb-2 h-5 w-48 rounded bg-bg-secondary" />
                <div className="skeleton-shimmer h-3 w-32 rounded bg-bg-secondary" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
