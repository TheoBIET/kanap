import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Radio, Play, ChevronLeft, ChevronRight } from "lucide-react";
import { Spinner } from "../../../shared/components/Spinner";
import { VirtualGrid } from "../../../shared/components/VirtualGrid";
import { cn } from "../../../shared/utils/cn";
import { useHeaderSearch } from "../../../shared/components/AppLayout";
import {
  useLiveCategories,
  useLiveStreams,
  useSearchLiveStreams,
} from "../hooks/useLiveData";
import type { LiveStream } from "../../../shared/types/xtream";

export function LivePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: categories, isLoading: catLoading } = useLiveCategories();

  // Auto-select first category
  useEffect(() => {
    if (!selectedCategory && categories && categories.length > 0) {
      setSelectedCategory(categories[0].category_id);
    }
  }, [categories, selectedCategory]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const isSearching = debouncedSearch.length >= 2;

  const categoryQuery = useLiveStreams(selectedCategory);
  const searchQueryResult = useSearchLiveStreams(debouncedSearch);

  const activeQuery = isSearching ? searchQueryResult : categoryQuery;
  const { items, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage, total } =
    activeQuery;
  const headerSearch = useMemo(
    () => ({
      placeholder: t("live.search_channels"),
      value: searchQuery,
      onChange: setSearchQuery,
    }),
    [searchQuery, t],
  );

  useHeaderSearch(headerSearch);

  const handleLoadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const scrollCategories = (direction: "left" | "right") => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({
        left: direction === "left" ? -200 : 200,
        behavior: "smooth",
      });
    }
  };

  const renderStream = useCallback(
    (stream: LiveStream) => (
      <button
        onClick={() =>
          navigate({
            to: "/live/$streamId",
            params: { streamId: String(stream.stream_id) },
          })
        }
        className="group text-left cursor-pointer w-full"
      >
        <div className="relative aspect-video bg-bg-secondary border border-border rounded-xl overflow-hidden mb-2 transition-all duration-200 group-hover:scale-[1.03] group-hover:border-accent/50 group-hover:shadow-lg">
          {stream.stream_icon ? (
            <img
              src={stream.stream_icon}
              alt={stream.name}
              className="w-full h-full object-contain p-4"
              loading="lazy"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Radio
                size={28}
                className="text-text-muted group-hover:text-accent transition-colors"
              />
            </div>
          )}
          {/* Live dot */}
          <div className="absolute top-2 right-2 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
          </div>
          {/* Play overlay */}
          <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/30 transition-colors">
            <div className="w-9 h-9 rounded-full bg-white/80 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <Play size={16} className="text-black ml-0.5" fill="black" />
            </div>
          </div>
        </div>
        <p className="text-sm text-text-secondary group-hover:text-text-primary transition-colors truncate">
          {stream.name}
        </p>
      </button>
    ),
    [navigate],
  );

  return (
    <div className="h-full overflow-y-auto p-6 pt-20" data-scroll-container>
      {/* Top bar */}
      <div className="mb-6 flex items-center justify-end py-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight">{t("live.title")}</h1>
          {total > 0 && (
            <span className="text-xs text-text-muted bg-white/10 px-2.5 py-1 rounded-full">
              {total.toLocaleString()} {t("live.search_channels").split(" ")[0]?.toLowerCase()}
            </span>
          )}
        </div>
      </div>

      {/* Category tabs */}
      {!isSearching && (
        <div className="relative mb-6 group">
          <button
            onClick={() => scrollCategories("left")}
            className="absolute left-0 top-0 bottom-0 z-10 bg-gradient-to-r from-bg-primary to-transparent px-2 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
          >
            <ChevronLeft size={20} className="text-text-secondary" />
          </button>
          <div
            ref={scrollRef}
            className="flex gap-0 overflow-x-auto scrollbar-hide border-b border-border"
          >
            {!catLoading &&
              (categories ?? []).map((cat) => (
                <button
                  key={cat.category_id}
                  onClick={() => {
                    setSelectedCategory(cat.category_id);
                    setSearchQuery("");
                    setDebouncedSearch("");
                  }}
                  className={cn(
                    "px-4 py-2.5 text-sm whitespace-nowrap transition-all duration-200 shrink-0 cursor-pointer relative",
                    selectedCategory === cat.category_id
                      ? "text-text-primary font-semibold"
                      : "text-text-muted hover:text-text-secondary",
                  )}
                >
                  {cat.category_name}
                  {selectedCategory === cat.category_id && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent" />
                  )}
                </button>
              ))}
          </div>
          <button
            onClick={() => scrollCategories("right")}
            className="absolute right-0 top-0 bottom-0 z-10 bg-gradient-to-l from-bg-primary to-transparent px-2 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
          >
            <ChevronRight size={20} className="text-text-secondary" />
          </button>
        </div>
      )}

      {/* Separator */}
      <div className="h-px bg-border mb-6" />

      {/* Channel grid */}
      {isLoading && !isFetchingNextPage ? (
        <div className="flex justify-center py-20">
          <Spinner size="lg" />
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-text-muted">
          <Radio size={48} className="mb-4 opacity-30" />
          <p className="text-lg">{t("live.no_channels")}</p>
        </div>
      ) : (
        <VirtualGrid
          items={items}
          renderItem={renderStream}
          itemHeight={200}
          hasNextPage={hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          onLoadMore={handleLoadMore}
        />
      )}
    </div>
  );
}
