/**
 * Geometric spatial navigation for remote controls (D-pad) and keyboards.
 *
 * Works on the real DOM: any focusable element (button, link, input, or
 * element with a tabindex) is a candidate. Containers can refine behaviour:
 * - `data-nav-scope`: focus never leaves this element while it is mounted
 *   and contains the focus (modals, side panels).
 * - `data-nav-ignore`: the element and its subtree are skipped.
 */

export type Direction = "up" | "down" | "left" | "right";

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Candidate<T> {
  item: T;
  rect: Rect;
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/** Weight given to the misalignment on the cross axis. */
const CROSS_AXIS_WEIGHT = 2;
/** Candidates overlapping the origin on the cross axis win over the others. */
const OVERLAP_BONUS = 10_000;

function center(rect: Rect) {
  return { x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 };
}

function overlap(aStart: number, aEnd: number, bStart: number, bEnd: number) {
  return Math.min(aEnd, bEnd) - Math.max(aStart, bStart);
}

/**
 * Scores `to` as a destination from `from` in `direction`.
 * Returns null when `to` does not lie in that direction. Lower is better.
 */
export function scoreCandidate(from: Rect, to: Rect, direction: Direction): number | null {
  const a = center(from);
  const b = center(to);
  const EPS = 1;

  let mainDistance: number;
  let crossDistance: number;
  let crossOverlap: number;

  switch (direction) {
    case "right":
      if (b.x <= a.x + EPS || to.right <= from.right - EPS) return null;
      mainDistance = Math.max(0, to.left - from.right);
      crossDistance = Math.abs(a.y - b.y);
      crossOverlap = overlap(from.top, from.bottom, to.top, to.bottom);
      break;
    case "left":
      if (b.x >= a.x - EPS || to.left >= from.left + EPS) return null;
      mainDistance = Math.max(0, from.left - to.right);
      crossDistance = Math.abs(a.y - b.y);
      crossOverlap = overlap(from.top, from.bottom, to.top, to.bottom);
      break;
    case "down":
      if (b.y <= a.y + EPS || to.bottom <= from.bottom - EPS) return null;
      mainDistance = Math.max(0, to.top - from.bottom);
      crossDistance = Math.abs(a.x - b.x);
      crossOverlap = overlap(from.left, from.right, to.left, to.right);
      break;
    case "up":
      if (b.y >= a.y - EPS || to.top >= from.top + EPS) return null;
      mainDistance = Math.max(0, from.top - to.bottom);
      crossDistance = Math.abs(a.x - b.x);
      crossOverlap = overlap(from.left, from.right, to.left, to.right);
      break;
  }

  const score = mainDistance + crossDistance * CROSS_AXIS_WEIGHT;
  return crossOverlap > 0 ? score - OVERLAP_BONUS : score;
}

/** Picks the best candidate in `direction`, or null when there is none. */
export function findBestCandidate<T>(
  from: Rect,
  candidates: Candidate<T>[],
  direction: Direction,
): T | null {
  let best: T | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    const score = scoreCandidate(from, candidate.rect, direction);
    if (score !== null && score < bestScore) {
      bestScore = score;
      best = candidate.item;
    }
  }
  return best;
}

export function isVisible(element: HTMLElement): boolean {
  if (element.closest("[data-nav-ignore], [inert], [aria-hidden='true']")) return false;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;
  const style = getComputedStyle(element);
  return style.visibility !== "hidden" && style.display !== "none";
}

/** The element focus must stay within: the innermost open scope, if any. */
export function activeScope(focused: Element | null): ParentNode {
  const scopes = Array.from(document.querySelectorAll<HTMLElement>("[data-nav-scope]"));
  if (scopes.length === 0) return document;
  const containing = focused?.closest<HTMLElement>("[data-nav-scope]");
  if (containing) return containing;
  // Focus is outside every scope (e.g. a modal just opened): use the last one.
  return scopes[scopes.length - 1];
}

export function focusableElements(scope: ParentNode): HTMLElement[] {
  return Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(isVisible);
}

function toRect(element: Element): Rect {
  const { left, top, right, bottom } = element.getBoundingClientRect();
  return { left, top, right, bottom };
}

/** Finds the element to focus when moving from `origin` in `direction`. */
export function findNextElement(origin: HTMLElement, direction: Direction): HTMLElement | null {
  const scope = activeScope(origin);
  const candidates = focusableElements(scope)
    .filter((element) => element !== origin && !origin.contains(element))
    .map((element) => ({ item: element, rect: toRect(element) }));
  return findBestCandidate(toRect(origin), candidates, direction);
}

/** Focuses an element and brings it into view without a jarring jump. */
export function focusElement(element: HTMLElement) {
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
}

/** Nearest ancestor that can scroll along the axis of `direction`. */
export function scrollableAncestor(element: Element, direction: Direction): HTMLElement | null {
  const vertical = direction === "up" || direction === "down";
  let node = element.parentElement;
  while (node) {
    const style = getComputedStyle(node);
    const overflow = vertical ? style.overflowY : style.overflowX;
    const canScroll = vertical
      ? node.scrollHeight > node.clientHeight
      : node.scrollWidth > node.clientWidth;
    if (canScroll && (overflow === "auto" || overflow === "scroll")) return node;
    node = node.parentElement;
  }
  return null;
}

export const KEY_DIRECTIONS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};
