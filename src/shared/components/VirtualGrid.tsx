import { useEffect, useRef, useState, type ReactNode } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Spinner } from "./Spinner";
import { gridLayout, shouldLoadMore } from "./virtualGridLayout";

interface VirtualGridProps<T> {
  items: T[];
  renderItem: (item: T, index: number) => ReactNode;
  getKey: (item: T) => string | number;
  /** Width / height of the tile's media (2/3 for posters, 16/9 for channels). */
  aspectRatio: number;
  /** Height under the media (title line), in rem. */
  captionRem?: number;
  /** Minimum tile width, in rem (the grid fits as many columns as it can). */
  minItemRem?: number;
  gapRem?: number;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
}

function rootFontSize() {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
}

/**
 * A virtualized grid inside the closest `[data-scroll-container]`.
 * Row height follows the column width, so tiles never overlap; more items
 * load as the end comes into view — on scroll, on resize, and when the first
 * pages do not fill the screen (large TVs).
 */
export function VirtualGrid<T>({
  items,
  renderItem,
  getKey,
  aspectRatio,
  captionRem = 2.25,
  minItemRem = 11,
  gapRem = 1.25,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: VirtualGridProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollElement, setScrollElement] = useState<HTMLElement | null>(null);
  const [metrics, setMetrics] = useState({ width: 0, rem: 16, offsetTop: 0 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const scroller = container.closest<HTMLElement>("[data-scroll-container]");

    // ResizeObserver also reports the initial size, right after observe().
    const measure = () => {
      setScrollElement(scroller);
      const offsetTop = scroller
        ? container.getBoundingClientRect().top -
          scroller.getBoundingClientRect().top +
          scroller.scrollTop
        : 0;
      const next = { width: container.clientWidth, rem: rootFontSize(), offsetTop };
      setMetrics((current) =>
        current.width === next.width &&
        current.rem === next.rem &&
        Math.abs(current.offsetTop - next.offsetTop) < 1
          ? current
          : next,
      );
    };

    const observer = new ResizeObserver(measure);
    observer.observe(container);
    if (scroller) observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  const layout = gridLayout({
    containerWidth: metrics.width,
    minItemWidth: minItemRem * metrics.rem,
    gap: gapRem * metrics.rem,
    aspectRatio,
    captionHeight: captionRem * metrics.rem,
  });
  const rowCount = Math.ceil(items.length / layout.columns);

  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollElement,
    estimateSize: () => layout.rowHeight,
    overscan: 3,
    scrollMargin: metrics.offsetTop,
    enabled: scrollElement != null && metrics.width > 0,
  });

  // Row height depends on the width: re-measure when it changes.
  useEffect(() => {
    virtualizer.measure();
  }, [virtualizer, layout.rowHeight, layout.columns]);

  const virtualRows = virtualizer.getVirtualItems();
  const lastVisibleRow = virtualRows.length > 0 ? virtualRows[virtualRows.length - 1].index : -1;

  useEffect(() => {
    if (
      shouldLoadMore({
        lastVisibleRow,
        rowCount,
        hasNextPage: !!hasNextPage,
        isFetching: !!isFetchingNextPage,
      })
    ) {
      onLoadMore?.();
    }
  }, [lastVisibleRow, rowCount, hasNextPage, isFetchingNextPage, onLoadMore]);

  return (
    <div ref={containerRef} className="w-full">
      <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
        {virtualRows.map((virtualRow) => {
          const startIndex = virtualRow.index * layout.columns;
          const rowItems = items.slice(startIndex, startIndex + layout.columns);

          return (
            <div
              key={virtualRow.key}
              className="absolute left-0 grid w-full"
              style={{
                height: layout.rowHeight,
                transform: `translateY(${virtualRow.start - metrics.offsetTop}px)`,
                gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`,
                columnGap: layout.gap,
              }}
            >
              {rowItems.map((item, i) => (
                <div key={getKey(item)} className="min-w-0">
                  {renderItem(item, startIndex + i)}
                </div>
              ))}
            </div>
          );
        })}
      </div>

      {isFetchingNextPage && (
        <div className="flex justify-center py-8">
          <Spinner size="md" />
        </div>
      )}
    </div>
  );
}
