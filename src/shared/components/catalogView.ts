import type { CatalogStatus } from '../hooks/useCatalogScope';

export type CatalogView =
  | 'loading'
  | 'no-source'
  | 'scope-error'
  | 'categories-error'
  | 'list-error'
  | 'empty'
  | 'ready';

interface QueryState {
  isPending: boolean;
  isError: boolean;
}

/** Which single state a catalog screen shows, in priority order. */
export function resolveCatalogView({
  scope,
  categories,
  categoryCount,
  list,
  listEnabled,
  itemCount,
  isSearching,
}: {
  scope: CatalogStatus;
  categories: QueryState;
  categoryCount: number;
  list: QueryState;
  /** False while no category is selected and no search runs. */
  listEnabled: boolean;
  itemCount: number;
  isSearching: boolean;
}): CatalogView {
  if (scope === 'error') return 'scope-error';
  if (scope === 'no-source') return 'no-source';
  if (scope === 'loading') return 'loading';
  if (!isSearching) {
    if (categories.isError) return 'categories-error';
    if (categories.isPending) return 'loading';
    if (categoryCount === 0) return 'empty';
  }
  if (list.isError && itemCount === 0) return 'list-error';
  if (!listEnabled) return isSearching ? 'empty' : 'loading';
  if (list.isPending) return 'loading';
  return itemCount === 0 ? 'empty' : 'ready';
}
