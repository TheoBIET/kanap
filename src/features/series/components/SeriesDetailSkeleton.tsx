export function SeriesDetailSkeleton() {
  return (
    <div aria-hidden="true" className="h-full overflow-y-auto" data-scroll-container>
      {/* Hero skeleton */}
      <div className="relative h-[clamp(28rem,68vh,48rem)] bg-bg-secondary skeleton-shimmer">
        <div className="absolute inset-0 bg-gradient-to-t from-bg-primary via-bg-primary/60 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 px-page pb-12 max-w-[min(46rem,60vw)]">
          <div className="h-10 w-72 bg-bg-tertiary rounded skeleton-shimmer mb-3" />
          <div className="flex items-center gap-3 mb-4">
            <div className="h-5 w-12 bg-bg-tertiary rounded skeleton-shimmer" />
            <div className="h-5 w-20 bg-bg-tertiary rounded skeleton-shimmer" />
            <div className="h-5 w-24 bg-bg-tertiary rounded skeleton-shimmer" />
          </div>
          <div className="h-12 w-36 bg-bg-tertiary rounded-lg skeleton-shimmer" />
        </div>
      </div>

      {/* Content skeleton */}
      <div className="px-page py-8">
        <div className="h-4 w-full max-w-3xl bg-bg-secondary rounded skeleton-shimmer mb-2" />
        <div className="h-4 w-2/3 max-w-3xl bg-bg-secondary rounded skeleton-shimmer mb-8" />

        {/* Episode list skeleton */}
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 py-4">
              <div className="w-[220px] h-[124px] bg-bg-secondary rounded-lg skeleton-shimmer shrink-0" />
              <div className="flex-1">
                <div className="h-5 w-48 bg-bg-secondary rounded skeleton-shimmer mb-2" />
                <div className="h-3 w-32 bg-bg-secondary rounded skeleton-shimmer" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
