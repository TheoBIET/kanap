export interface GridLayoutInput {
  containerWidth: number;
  minItemWidth: number;
  gap: number;
  /** Width / height of the tile's media. */
  aspectRatio: number;
  /** Fixed height under the media (title). */
  captionHeight: number;
}

export interface GridLayout {
  columns: number;
  columnWidth: number;
  /** Tile height + the vertical gap to the next row. */
  rowHeight: number;
  gap: number;
}

/** Columns that fit, and the row height that keeps every tile's aspect ratio. */
export function gridLayout({
  containerWidth,
  minItemWidth,
  gap,
  aspectRatio,
  captionHeight,
}: GridLayoutInput): GridLayout {
  const width = Math.max(0, containerWidth);
  const columns = Math.max(1, Math.floor((width + gap) / (minItemWidth + gap)));
  const columnWidth = Math.max(0, (width - gap * (columns - 1)) / columns);
  const mediaHeight = aspectRatio > 0 ? columnWidth / aspectRatio : columnWidth;
  return {
    columns,
    columnWidth,
    rowHeight: Math.ceil(mediaHeight + captionHeight + gap),
    gap,
  };
}

/**
 * Load the next page when the last rendered row (overscan included) is the
 * last loaded one — on scroll, but also when the content is too short to
 * scroll at all.
 */
export function shouldLoadMore({
  lastVisibleRow,
  rowCount,
  hasNextPage,
  isFetching,
}: {
  lastVisibleRow: number;
  rowCount: number;
  hasNextPage: boolean;
  isFetching: boolean;
}) {
  if (!hasNextPage || isFetching || rowCount === 0 || lastVisibleRow < 0) return false;
  return lastVisibleRow >= rowCount - 1;
}
