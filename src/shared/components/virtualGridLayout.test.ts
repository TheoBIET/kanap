import { describe, expect, it } from 'vitest';

import { gridLayout, shouldLoadMore } from './virtualGridLayout';

describe('gridLayout', () => {
  const posters = { minItemWidth: 176, gap: 20, aspectRatio: 2 / 3, captionHeight: 36 };

  it('fits as many columns as the width allows', () => {
    expect(gridLayout({ ...posters, containerWidth: 1180 }).columns).toBe(6);
    expect(gridLayout({ ...posters, containerWidth: 3600 }).columns).toBe(18);
    expect(gridLayout({ ...posters, containerWidth: 100 }).columns).toBe(1);
  });

  it('derives the row height from the column width', () => {
    const layout = gridLayout({ ...posters, containerWidth: 1180 });
    const tile = layout.columnWidth / posters.aspectRatio + posters.captionHeight;
    expect(layout.rowHeight).toBe(Math.ceil(tile + posters.gap));
    // Wider columns make taller rows: tiles can never overlap.
    const wide = gridLayout({ ...posters, containerWidth: 1300 });
    expect(wide.columns).toBe(6);
    expect(wide.rowHeight).toBeGreaterThan(layout.rowHeight);
  });

  it('handles a not-yet-measured container', () => {
    const layout = gridLayout({ ...posters, containerWidth: 0 });
    expect(layout.columns).toBe(1);
    expect(Number.isFinite(layout.rowHeight)).toBe(true);
  });
});

describe('shouldLoadMore', () => {
  const base = { rowCount: 10, hasNextPage: true, isFetching: false };

  it('loads when the last row is rendered (short content included)', () => {
    expect(shouldLoadMore({ ...base, lastVisibleRow: 9 })).toBe(true);
    expect(shouldLoadMore({ ...base, rowCount: 2, lastVisibleRow: 1 })).toBe(true);
  });

  it('waits otherwise', () => {
    expect(shouldLoadMore({ ...base, lastVisibleRow: 5 })).toBe(false);
    expect(shouldLoadMore({ ...base, lastVisibleRow: 9, isFetching: true })).toBe(false);
    expect(shouldLoadMore({ ...base, lastVisibleRow: 9, hasNextPage: false })).toBe(false);
    expect(shouldLoadMore({ ...base, lastVisibleRow: -1 })).toBe(false);
  });
});
