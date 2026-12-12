export interface CategorySelection {
  live: string[];
  vod: string[];
  series: string[];
}

function sameIds(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((id) => set.has(id));
}

/** Same categories selected, whatever the order (never mutates its inputs). */
export function sameSelection(a: CategorySelection, b: CategorySelection) {
  return sameIds(a.live, b.live) && sameIds(a.vod, b.vod) && sameIds(a.series, b.series);
}
