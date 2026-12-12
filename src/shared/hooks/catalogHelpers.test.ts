import { describe, expect, it } from 'vitest';

import { deriveCatalogStatus, requireProfileId } from './useCatalogScope';
import { favoriteId, favoriteIds } from './useFavorites';

describe('deriveCatalogStatus', () => {
  it('waits for the active source', () => {
    expect(deriveCatalogStatus({ isPending: true, isError: false, data: undefined })).toBe('loading');
  });

  it('reports a profile without an active source', () => {
    expect(deriveCatalogStatus({ isPending: false, isError: false, data: null })).toBe('no-source');
  });

  it('is ready once a source is known, and errors win', () => {
    expect(deriveCatalogStatus({ isPending: false, isError: false, data: 3 })).toBe('ready');
    expect(deriveCatalogStatus({ isPending: false, isError: true, data: undefined })).toBe('error');
  });
});

describe('requireProfileId', () => {
  it('returns the profile id of a known scope', () => {
    expect(requireProfileId({ profileId: 4, sourceId: 2 })).toBe(4);
  });

  it('throws without a scope', () => {
    expect(() => requireProfileId(null)).toThrow();
  });
});

describe('favoriteIds', () => {
  it('indexes favorites by type and id', () => {
    const ids = favoriteIds([
      { stream_id: 1, stream_type: 'vod', name: 'A', poster_path: '', tmdb_id: 0 },
      { stream_id: 1, stream_type: 'series', name: 'B', poster_path: '', tmdb_id: 0 },
    ]);
    expect(ids.has(favoriteId('vod', 1))).toBe(true);
    expect(ids.has(favoriteId('series', 1))).toBe(true);
    expect(ids.has(favoriteId('vod', 2))).toBe(false);
    expect(favoriteIds(undefined).size).toBe(0);
  });
});
