import { useEffect, useMemo, useState } from 'react';

import { useHeaderSearch } from '../components/AppLayout';
import type { XtreamCategory } from '../types/xtream';

const SEARCH_DEBOUNCE_MS = 300;
const MIN_SEARCH_LENGTH = 2;

/** Search field in the header, debounced. Searching starts at 2 characters. */
export function useCatalogSearch(placeholder: string) {
  const [value, setValue] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value]);

  const config = useMemo(() => ({ placeholder, value, onChange: setValue }), [placeholder, value]);
  useHeaderSearch(config);

  const isSearching = debounced.length >= MIN_SEARCH_LENGTH;
  return { query: isSearching ? debounced : '', isSearching };
}

/**
 * The selected category: the user's choice while it still exists, otherwise
 * the first one (derived, so a new profile or source never keeps a stale id).
 */
export function useCategorySelection(categories: XtreamCategory[] | undefined) {
  const [selected, setSelected] = useState('');
  const activeId =
    categories?.some((category) => category.category_id === selected) === true
      ? selected
      : (categories?.[0]?.category_id ?? '');
  return [activeId, setSelected] as const;
}
