import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { invoke } from '@tauri-apps/api/core';
import { Bookmark, Film, Star } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { queryKeys } from '../api/queryKeys';
import { useFavorites } from '../hooks/useFavorites';
import type { HomeRowItem } from '../types/tmdb';
import { cn } from '../utils/cn';
import { tmdbPoster, tmdbBackdrop } from '../utils/tmdb';

const PREVIEW_DELAY_MS = 800;
// rem sizes: the card scales with the screen (see html font-size).
const CARD_WIDTH_REM = 11.25;
const CARD_HEIGHT_REM = CARD_WIDTH_REM * 1.5;
const EXPANDED_WIDTH_REM = (CARD_HEIGHT_REM * 16) / 9;

/** The poster of a collapsed card, or its title when there is none. */
function CardArtwork({ poster, title }: { poster: string | undefined; title: string }) {
  if (poster) {
    return (
      <img
        src={poster}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
        loading="lazy"
        decoding="async"
      />
    );
  }
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3 text-center">
      <Film size={28} className="text-text-muted/50" />
      <span className="line-clamp-2 text-xs text-text-muted">{title}</span>
    </div>
  );
}

/**
 * A TMDB-backed card (home rows, "similar" rows). The card is a link; after a
 * short hover or focus it widens into a muted trailer preview.
 */
export function ContentCard({ item }: { item: HomeRowItem }) {
  const { t, i18n } = useTranslation();
  const { isFavorite, toggleFavorite } = useFavorites();
  const [expanded, setExpanded] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const poster = tmdbPoster(item.poster_path);
  const backdrop = tmdbBackdrop(item.backdrop_path, 'w780');
  const previewImage = backdrop ?? poster;
  const path = item.stream_type === 'vod' ? `/movies/${item.stream_id}` : `/series/${item.stream_id}`;
  const favorite = isFavorite(item.stream_type, item.stream_id);
  const year = item.release_date?.split('-')[0];

  const { data: trailerKey } = useQuery({
    queryKey: queryKeys.tmdb.trailer(item.tmdb_id, item.media_type, i18n.language),
    queryFn: () =>
      invoke<string | null>('get_tmdb_trailer', {
        tmdbId: item.tmdb_id,
        mediaType: item.media_type,
        language: i18n.language,
      }),
    enabled: expanded && item.tmdb_id > 0,
    staleTime: Infinity,
  });

  const cancelPreview = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  const schedulePreview = () => {
    cancelPreview();
    timerRef.current = setTimeout(() => setExpanded(true), PREVIEW_DELAY_MS);
  };

  const collapse = () => {
    cancelPreview();
    setExpanded(false);
  };

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  return (
    <div
      className="group/card relative shrink-0 transition-[width] duration-300 ease-out"
      style={{ width: `${expanded ? EXPANDED_WIDTH_REM : CARD_WIDTH_REM}rem` }}
      onMouseEnter={schedulePreview}
      onMouseLeave={collapse}
      onFocus={schedulePreview}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) collapse();
      }}
    >
      <Link
        to={path}
        aria-label={item.title}
        className={cn('group block focus-none rounded-xl', expanded && '[--focus-scale:1]')}
      >
        <div
          className="relative focus-frame overflow-hidden rounded-xl bg-bg-secondary"
          style={{ height: `${CARD_HEIGHT_REM}rem` }}
        >
          {expanded ? (
            <div className="absolute inset-0 bg-black">
              {trailerKey ? (
                <iframe
                  src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=1&controls=0&modestbranding=1&rel=0&iv_load_policy=3&loop=1&playlist=${trailerKey}&hl=${i18n.language}&cc_lang_pref=${i18n.language}`}
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  allow="autoplay; encrypted-media"
                  tabIndex={-1}
                  aria-hidden="true"
                  title={item.title}
                />
              ) : null}
              {!trailerKey && previewImage ? (
                <img
                  src={previewImage}
                  alt=""
                  className="animate-page-in absolute inset-0 h-full w-full object-cover"
                />
              ) : null}
              <div className="absolute inset-0 z-10 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 z-20 p-4">
                <p className="mb-1 truncate text-base font-bold text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.6)]">
                  {item.title}
                </p>
                <div className="flex items-center gap-2 text-xs">
                  {item.vote_average > 0 && (
                    <span className="flex items-center gap-0.5 text-yellow-400">
                      <Star size={10} className="fill-yellow-400" />
                      {item.vote_average.toFixed(1)}
                    </span>
                  )}
                  {year && <span className="text-white/70">{year}</span>}
                </div>
              </div>
            </div>
          ) : (
            <CardArtwork poster={poster} title={item.title} />
          )}

          {!expanded && item.vote_average > 0 && (
            <div className="absolute top-2 right-2 z-20 flex items-center gap-0.5 rounded bg-black/70 px-1.5 py-0.5 text-xs text-yellow-400 backdrop-blur-sm">
              <Star size={10} className="fill-yellow-400" />
              {item.vote_average.toFixed(1)}
            </div>
          )}
        </div>

        {!expanded && (
          <div className="mt-2.5">
            <p className="truncate text-sm text-text-primary">{item.title}</p>
            {year && <p className="text-xs text-text-muted">{year}</p>}
          </div>
        )}
      </Link>

      {/* Sibling of the link (a button cannot live inside a link). */}
      <button
        type="button"
        onClick={() => toggleFavorite(item.stream_type, item.stream_id)}
        aria-pressed={favorite}
        aria-label={favorite ? t('favorites.remove', { title: item.title }) : t('favorites.add', { title: item.title })}
        className={cn(
          'absolute top-2 left-2 z-30 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/55 backdrop-blur-sm transition-opacity hover:bg-black/75',
          favorite
            ? 'opacity-100'
            : 'opacity-0 group-focus-within/card:opacity-100 group-hover/card:opacity-100 focus-visible:opacity-100',
        )}
      >
        <Bookmark size={14} className={favorite ? 'fill-accent text-accent' : 'text-white'} />
      </button>
    </div>
  );
}
