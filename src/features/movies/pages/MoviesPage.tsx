import { Film } from 'lucide-react';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { CatalogScreen } from '@/shared/components/CatalogScreen';
import { resolveCatalogView } from '@/shared/components/catalogView';
import { CategoryTabs } from '@/shared/components/CategoryTabs';
import { MediaTile } from '@/shared/components/MediaTile';
import { VirtualGrid } from '@/shared/components/VirtualGrid';
import { useCatalogScope } from '@/shared/hooks/useCatalogScope';
import { useCatalogSearch, useCategorySelection } from '@/shared/hooks/useCatalogSearch';
import { usePrimaryFocus } from '@/shared/hooks/useScreenFocus';
import type { VodStream } from '@/shared/types/xtream';

import { useVodCategories, useVodStreams, useSearchVodStreams } from '../hooks/useMovies';

export function MoviesPage() {
  const { t } = useTranslation();
  const scope = useCatalogScope();
  const categories = useVodCategories();
  const [categoryId, setCategoryId] = useCategorySelection(categories.data);
  const search = useCatalogSearch(t('movies.search'));

  const categoryQuery = useVodStreams(categoryId);
  const searchQuery = useSearchVodStreams(search.query);
  const list = search.isSearching ? searchQuery : categoryQuery;
  const { items, total, hasNextPage, isFetchingNextPage, fetchNextPage } = list;

  const view = resolveCatalogView({
    scope: scope.status,
    categories,
    categoryCount: categories.data?.length ?? 0,
    list,
    listEnabled: search.isSearching || !!categoryId,
    itemCount: items.length,
    isSearching: search.isSearching,
  });
  usePrimaryFocus(view !== 'loading');

  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const retry = () => {
    if (view === 'scope-error') scope.retry();
    else if (view === 'categories-error') void categories.refetch();
    else void list.refetch();
  };

  const renderMovie = useCallback(
    (movie: VodStream) => (
      <MediaTile
        to={`/movies/${movie.stream_id}`}
        title={movie.name}
        image={movie.stream_icon}
        aspect="poster"
        fallbackIcon={Film}
        rating={parseFloat(movie.rating) || null}
      />
    ),
    [],
  );

  return (
    <CatalogScreen
      title={t('movies.title')}
      countLabel={t('movies.count', { count: total })}
      view={view}
      aspect="poster"
      emptyIcon={Film}
      emptyTitle={t('movies.no_movies')}
      emptyDescription={t('catalog.empty_hint')}
      searchQuery={search.query}
      error={scope.error ?? categories.error ?? list.error}
      onRetry={retry}
      tabs={
        <CategoryTabs
          categories={categories.data}
          activeId={categoryId}
          onSelect={setCategoryId}
          isLoading={categories.isPending}
        />
      }
    >
      <VirtualGrid
        items={items}
        getKey={(movie) => movie.stream_id}
        renderItem={renderMovie}
        aspectRatio={2 / 3}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={loadMore}
      />
    </CatalogScreen>
  );
}
