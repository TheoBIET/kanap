import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../utils/cn";
import type { XtreamCategory } from "../types/xtream";

interface CategoryTabsProps {
  categories: XtreamCategory[] | undefined;
  activeId: string;
  onSelect: (categoryId: string) => void;
  isLoading?: boolean;
}

/** Horizontal category chips, usable with a mouse, a keyboard or a remote. */
export function CategoryTabs({ categories, activeId, onSelect, isLoading }: CategoryTabsProps) {
  const { t } = useTranslation();
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollBy = (direction: -1 | 1) => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    scroller.scrollBy({ left: direction * scroller.clientWidth * 0.6, behavior: "smooth" });
  };

  if (isLoading) {
    return (
      <div className="mb-8 flex gap-3 overflow-hidden" aria-hidden="true">
        {Array.from({ length: 8 }).map((_, index) => (
          <div
            key={index}
            className="h-10 w-32 shrink-0 rounded-full bg-bg-secondary skeleton-shimmer"
          />
        ))}
      </div>
    );
  }

  if (!categories?.length) return null;

  // Mouse affordances: keyboard and remote focus scrolls the chips by itself.
  const arrowClass =
    "absolute top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-sm opacity-0 transition-opacity group-hover/tabs:opacity-100 group-focus-within/tabs:opacity-100 focus-visible:opacity-100 cursor-pointer";

  return (
    <div className="group/tabs relative mb-8">
      <button
        type="button"
        tabIndex={-1}
        data-nav-ignore
        aria-label={t("common.scroll_left")}
        onClick={() => scrollBy(-1)}
        className={cn(arrowClass, "-left-2")}
      >
        <ChevronLeft size={18} />
      </button>
      <div
        ref={scrollRef}
        role="tablist"
        aria-label={t("common.categories")}
        className="scroll-row flex gap-2 overflow-x-auto scrollbar-hide"
      >
        {categories.map((category) => {
          const active = category.category_id === activeId;
          return (
            <button
              key={category.category_id}
              type="button"
              role="tab"
              aria-selected={active}
              data-autofocus={active ? true : undefined}
              onClick={() => onSelect(category.category_id)}
              className={cn(
                "h-10 shrink-0 whitespace-nowrap rounded-full border px-5 text-sm font-medium transition-colors cursor-pointer",
                active
                  ? "border-white bg-white text-black"
                  : "border-white/[0.08] bg-white/[0.04] text-text-secondary hover:border-white/20 hover:bg-white/[0.08] hover:text-text-primary",
              )}
            >
              {category.category_name}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        tabIndex={-1}
        data-nav-ignore
        aria-label={t("common.scroll_right")}
        onClick={() => scrollBy(1)}
        className={cn(arrowClass, "-right-2")}
      >
        <ChevronRight size={18} />
      </button>
    </div>
  );
}
