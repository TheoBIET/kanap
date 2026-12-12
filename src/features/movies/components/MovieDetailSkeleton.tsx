export function MovieDetailSkeleton() {
  return (
    <div aria-hidden="true" className="h-full overflow-y-auto" data-scroll-container>
      {/* Hero skeleton */}
      <div className="relative h-[clamp(28rem,68vh,48rem)] bg-bg-secondary skeleton-shimmer">
        <div className="absolute inset-0 bg-gradient-to-t from-bg-primary via-bg-primary/60 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 px-page pb-12 max-w-[min(46rem,60vw)]">
          <div className="h-10 w-80 bg-bg-tertiary rounded skeleton-shimmer mb-3" />
          <div className="flex items-center gap-3 mb-4">
            <div className="h-5 w-12 bg-bg-tertiary rounded skeleton-shimmer" />
            <div className="h-5 w-16 bg-bg-tertiary rounded skeleton-shimmer" />
            <div className="h-5 w-20 bg-bg-tertiary rounded skeleton-shimmer" />
          </div>
          <div className="h-4 w-full bg-bg-tertiary rounded skeleton-shimmer mb-2" />
          <div className="h-4 w-3/4 bg-bg-tertiary rounded skeleton-shimmer mb-6" />
          <div className="h-12 w-32 bg-bg-tertiary rounded-lg skeleton-shimmer" />
        </div>
      </div>

      {/* Details skeleton */}
      <div className="px-page py-8">
        <div className="grid grid-cols-[1fr_280px] gap-12 max-w-4xl">
          <div>
            <div className="h-6 w-24 bg-bg-secondary rounded skeleton-shimmer mb-3" />
            <div className="space-y-2">
              <div className="h-4 w-full bg-bg-secondary rounded skeleton-shimmer" />
              <div className="h-4 w-full bg-bg-secondary rounded skeleton-shimmer" />
              <div className="h-4 w-2/3 bg-bg-secondary rounded skeleton-shimmer" />
            </div>
          </div>
          <div className="space-y-4">
            <div className="h-4 w-20 bg-bg-secondary rounded skeleton-shimmer" />
            <div className="h-4 w-32 bg-bg-secondary rounded skeleton-shimmer" />
          </div>
        </div>
      </div>

      {/* Cast skeleton */}
      <div className="px-page pb-8">
        <div className="h-6 w-16 bg-bg-secondary rounded skeleton-shimmer mb-4" />
        <div className="flex gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="shrink-0 w-[120px] flex flex-col items-center">
              <div className="w-[120px] h-[120px] rounded-full bg-bg-secondary skeleton-shimmer" />
              <div className="mt-2 h-3 w-20 bg-bg-secondary rounded skeleton-shimmer" />
              <div className="mt-1 h-2.5 w-16 bg-bg-secondary rounded skeleton-shimmer" />
            </div>
          ))}
        </div>
      </div>

      {/* Similar skeleton */}
      <div className="px-page pb-8">
        <div className="h-6 w-24 bg-bg-secondary rounded skeleton-shimmer mb-4" />
        <div className="flex gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="shrink-0 w-[140px]">
              <div className="aspect-[2/3] bg-bg-secondary rounded-xl skeleton-shimmer" />
              <div className="mt-2 h-3 w-3/4 bg-bg-secondary rounded skeleton-shimmer" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
