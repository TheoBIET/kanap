import { Clapperboard } from 'lucide-react';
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
import type { Series } from '@/shared/types/xtream';

import { useSeriesCategories, useSeriesList, useSearchSeries } from '../hooks/useSeries';

export function SeriesPage() {
  const { t } = useTranslation();
  const scope = useCatalogScope();
  const categories = useSeriesCategories();
  const [categoryId, setCategoryId] = useCategorySelection(categories.data);
  const search = useCatalogSearch(t('series.search'));

  const categoryQuery = useSeriesList(categoryId);
  const searchQuery = useSearchSeries(search.query);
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

  const renderSeries = useCallback(
    (series: Series) => (
      <MediaTile
        to={`/series/${series.series_id}`}
        title={series.name}
        image={series.cover}
        aspect="poster"
        fallbackIcon={Clapperboard}
        rating={parseFloat(series.rating) || null}
      />
    ),
    [],
  );

  return (
    <CatalogScreen
      title={t('series.title')}
      countLabel={t('series.count', { count: total })}
      view={view}
      aspect="poster"
      emptyIcon={Clapperboard}
      emptyTitle={t('series.no_series')}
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
        getKey={(series) => series.series_id}
        renderItem={renderSeries}
        aspectRatio={2 / 3}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={loadMore}
      />
    </CatalogScreen>
  );
}
