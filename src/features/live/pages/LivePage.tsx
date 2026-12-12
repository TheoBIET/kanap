import { Radio } from 'lucide-react';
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
import type { LiveStream } from '@/shared/types/xtream';

import { useLiveCategories, useLiveStreams, useSearchLiveStreams } from '../hooks/useLiveData';

function LiveBadge({ label }: { label: string }) {
  return (
    <span className="absolute top-2 left-2 flex items-center gap-1.5 rounded-md bg-black/60 px-1.5 py-0.5 text-[0.625rem] font-semibold tracking-wider text-white uppercase backdrop-blur-sm">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" />
      {label}
    </span>
  );
}

export function LivePage() {
  const { t } = useTranslation();
  const scope = useCatalogScope();
  const categories = useLiveCategories();
  const [categoryId, setCategoryId] = useCategorySelection(categories.data);
  const search = useCatalogSearch(t('live.search_channels'));
  const liveLabel = t('live.badge');

  const categoryQuery = useLiveStreams(categoryId);
  const searchQuery = useSearchLiveStreams(search.query);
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

  const renderStream = useCallback(
    (stream: LiveStream) => (
      <MediaTile
        to={`/live/${stream.stream_id}`}
        title={stream.name}
        image={stream.stream_icon}
        aspect="landscape"
        fit="contain"
        fallbackIcon={Radio}
        badge={<LiveBadge label={liveLabel} />}
      />
    ),
    [liveLabel],
  );

  return (
    <CatalogScreen
      title={t('live.title')}
      countLabel={t('live.count', { count: total })}
      view={view}
      aspect="landscape"
      emptyIcon={Radio}
      emptyTitle={t('live.no_channels')}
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
        getKey={(stream) => stream.stream_id}
        renderItem={renderStream}
        aspectRatio={16 / 9}
        minItemRem={13}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={loadMore}
      />
    </CatalogScreen>
  );
}
