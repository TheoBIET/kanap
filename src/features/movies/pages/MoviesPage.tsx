import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Film, Star, ChevronLeft, ChevronRight } from "lucide-react";
import { Spinner } from "../../../shared/components/Spinner";
import { VirtualGrid } from "../../../shared/components/VirtualGrid";
import { cn } from "../../../shared/utils/cn";
import { useHeaderSearch } from "../../../shared/components/AppLayout";
import {
  useVodCategories,
  useVodStreams,
  useSearchVodStreams,
} from "../hooks/useMovies";
import type { VodStream } from "../../../shared/types/xtream";

export function MoviesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: categories, isLoading: catLoading } = useVodCategories();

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

  const categoryQuery = useVodStreams(selectedCategory);
  const searchQueryResult = useSearchVodStreams(debouncedSearch);

  const activeQuery = isSearching ? searchQueryResult : categoryQuery;
  const { items, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage, total } =
    activeQuery;
  const headerSearch = useMemo(
    () => ({
      placeholder: t("movies.search"),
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

  const renderMovie = useCallback(
    (movie: VodStream) => (
      <button
        onClick={() =>
          navigate({
            to: "/movies/$vodId",
            params: { vodId: String(movie.stream_id) },
          })
        }
        className="group text-left cursor-pointer w-full"
      >
        <div className="relative aspect-[2/3] bg-bg-secondary rounded-xl overflow-hidden mb-2 transition-all duration-300 group-hover:scale-105 group-hover:shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
          {movie.stream_icon ? (
            <img
              src={movie.stream_icon}
              alt={movie.name}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-bg-tertiary">
              <Film size={32} className="text-text-muted/30" />
            </div>
          )}
          {movie.rating && parseFloat(movie.rating) > 0 && (
            <div className="absolute top-2 right-2 bg-black/70 backdrop-blur-sm px-2 py-0.5 rounded-md text-xs flex items-center gap-1">
              <Star size={10} className="text-yellow-400 fill-yellow-400" />
              <span className="font-bold text-white">{parseFloat(movie.rating).toFixed(1)}</span>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        </div>
        <p className="text-sm text-text-secondary group-hover:text-text-primary transition-colors truncate">
          {movie.name}
        </p>
      </button>
    ),
    [navigate],
  );

  return (
    <div className="h-full overflow-y-auto p-6 pt-20" data-scroll-container>
      {/* Header */}
      <div className="mb-6 flex items-center justify-end py-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight">{t("movies.title")}</h1>
          {total > 0 && (
            <span className="text-xs text-text-muted bg-white/10 px-2.5 py-1 rounded-full">
              {total.toLocaleString()}
            </span>
          )}
        </div>
      </div>

      {/* Category pills */}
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
                  onClick={() => setSelectedCategory(cat.category_id)}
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

      {/* Movie grid */}
      {isLoading && !isFetchingNextPage ? (
        <div className="flex justify-center py-20">
          <Spinner size="lg" />
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-text-muted">
          <Film size={48} className="mb-4 opacity-50" />
          <p>{t("movies.no_movies")}</p>
        </div>
      ) : (
        <VirtualGrid
          items={items}
          renderItem={renderMovie}
          itemHeight={300}
          hasNextPage={hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          onLoadMore={handleLoadMore}
        />
      )}
    </div>
  );
}
