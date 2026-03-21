import { useRef, useState, useEffect, useCallback, type ReactNode } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Spinner } from "./Spinner";

interface VirtualGridProps<T> {
  items: T[];
  renderItem: (item: T) => ReactNode;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
  itemHeight: number;
}

const MIN_ITEM_WIDTH = 180;

export function VirtualGrid<T>({
  items,
  renderItem,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  itemHeight,
}: VirtualGridProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLElement | null>(null);
  const [columnCount, setColumnCount] = useState(4);
  const [mounted, setMounted] = useState(false);

  // Find scroll container and calculate columns after mount
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    scrollRef.current = container.closest(
      "[data-scroll-container]",
    ) as HTMLElement | null;

    const updateColumns = () => {
      const width = container.offsetWidth;
      setColumnCount(Math.max(1, Math.floor(width / MIN_ITEM_WIDTH)));
    };

    updateColumns();
    setMounted(true);

    const observer = new ResizeObserver(() => updateColumns());
    observer.observe(container);

    return () => observer.disconnect();
  }, []);

  const rowCount = Math.ceil(items.length / columnCount);

  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => itemHeight,
    overscan: 5,
    enabled: mounted,
  });

  // Infinite scroll detection
  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el || !hasNextPage || isFetchingNextPage) return;

    const { scrollTop, scrollHeight, clientHeight } = el;
    if (scrollHeight - scrollTop - clientHeight < 500) {
      onLoadMore?.();
    }
  }, [hasNextPage, isFetchingNextPage, onLoadMore]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => el.removeEventListener("scroll", handleScroll);
  }, [handleScroll]);

  const virtualRows = virtualizer.getVirtualItems();

  return (
    <div ref={containerRef} className="w-full">
      <div
        className="relative w-full"
        style={{ height: `${virtualizer.getTotalSize()}px` }}
      >
        {virtualRows.map((virtualRow) => {
          const startIndex = virtualRow.index * columnCount;
          const rowItems = items.slice(startIndex, startIndex + columnCount);

          return (
            <div
              key={virtualRow.key}
              className="absolute left-0 w-full grid gap-4"
              style={{
                height: `${virtualRow.size}px`,
                transform: `translateY(${virtualRow.start}px)`,
                gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
              }}
            >
              {rowItems.map((item, i) => (
                <div key={startIndex + i}>{renderItem(item)}</div>
              ))}
            </div>
          );
        })}
      </div>

      {isFetchingNextPage && (
        <div className="flex justify-center py-6">
          <Spinner size="md" />
        </div>
      )}
    </div>
  );
}
