import { describe, expect, it } from 'vitest';

import { flattenPages, nextPageParam } from './pagination';

const page = (page: number, total: number, items: number[] = []) => ({
  items,
  total,
  page,
  page_size: 50,
});

describe('nextPageParam', () => {
  it('asks for the next page while items remain', () => {
    expect(nextPageParam(page(1, 120))).toBe(2);
    expect(nextPageParam(page(2, 120))).toBe(3);
  });

  it('stops on the last page and on empty results', () => {
    expect(nextPageParam(page(3, 120))).toBeUndefined();
    expect(nextPageParam(page(1, 0))).toBeUndefined();
    expect(nextPageParam({ ...page(1, 10), page_size: 0 })).toBeUndefined();
  });
});

describe('flattenPages', () => {
  it('concatenates pages and keeps the total', () => {
    expect(flattenPages([page(1, 3, [1, 2]), page(2, 3, [3])])).toEqual({
      items: [1, 2, 3],
      total: 3,
    });
    expect(flattenPages(undefined)).toEqual({ items: [], total: 0 });
  });
});
