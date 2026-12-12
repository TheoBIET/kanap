import type { PaginatedResponse } from '../types/pagination';

export const CATALOG_PAGE_SIZE = 60;

/** Next page number, or undefined once every item has been loaded. */
export function nextPageParam(lastPage: PaginatedResponse<unknown>): number | undefined {
  if (lastPage.page_size <= 0) return undefined;
  const totalPages = Math.ceil(lastPage.total / lastPage.page_size);
  return lastPage.page < totalPages ? lastPage.page + 1 : undefined;
}

/** All loaded items of an infinite query, plus the total reported by the backend. */
export function flattenPages<T>(pages: PaginatedResponse<T>[] | undefined) {
  return {
    items: pages?.flatMap((page) => page.items) ?? [],
    total: pages?.[0]?.total ?? 0,
  };
}
