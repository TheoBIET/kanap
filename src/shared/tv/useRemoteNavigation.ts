import { useEffect } from "react";
import {
  KEY_DIRECTIONS,
  activeScope,
  findNextElement,
  focusElement,
  focusableElements,
  scrollableAncestor,
} from "./spatialNavigation";

/** Keys a TV remote sends for "Back" (Android TV maps it to Escape in WebViews too). */
const BACK_KEYS = new Set(["Escape", "GoBack", "BrowserBack", "Backspace"]);
const SCROLL_STEP_RATIO = 0.6;

function isTextField(element: Element | null): element is HTMLInputElement | HTMLTextAreaElement {
  if (element instanceof HTMLTextAreaElement) return true;
  return (
    element instanceof HTMLInputElement &&
    !["button", "checkbox", "radio", "range", "submit", "reset", "color"].includes(element.type)
  );
}

/** In a text field, horizontal arrows move the caret until it reaches an edge. */
function caretCanMove(field: HTMLInputElement | HTMLTextAreaElement, key: string) {
  const { selectionStart, selectionEnd, value } = field;
  if (selectionStart === null || selectionEnd === null) return false;
  if (key === "ArrowLeft") return selectionStart > 0 || selectionEnd > 0;
  if (key === "ArrowRight") return selectionEnd < value.length;
  return false;
}

/** A component that handles the arrow keys itself (the video player) owns them. */
function navigationCaptured() {
  return document.querySelector("[data-nav-capture]") !== null;
}

/** Focus the preferred element of the current screen when nothing is focused. */
export function focusInitialElement() {
  const focused = document.activeElement;
  if (focused && focused !== document.body && document.contains(focused)) return true;
  const scope = activeScope(null);
  const preferred = (scope as ParentNode).querySelector<HTMLElement>("[data-autofocus]");
  const target = preferred ?? focusableElements(scope)[0];
  if (target) {
    focusElement(target);
    return true;
  }
  return false;
}

interface Options {
  /** Called for the remote's Back key when no open dialog consumed it. */
  onBack: () => void;
}

/**
 * Lets the whole app be driven with arrow keys, Enter and Back, so it works
 * with a TV remote as well as with a keyboard. Mouse and touch are untouched.
 */
export function useRemoteNavigation({ onBack }: Options) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (navigationCaptured()) return;

      const focused = document.activeElement as HTMLElement | null;
      const direction = KEY_DIRECTIONS[event.key];

      if (direction) {
        if (isTextField(focused) && caretCanMove(focused, event.key)) return;
        if (focused instanceof HTMLSelectElement && (direction === "up" || direction === "down")) {
          return;
        }
        event.preventDefault();

        if (!focused || focused === document.body) {
          focusInitialElement();
          return;
        }
        const next = findNextElement(focused, direction);
        if (next) {
          focusElement(next);
          return;
        }
        // Nothing rendered in that direction (virtualized list, long page):
        // scroll so more content appears, then try again.
        const scroller = scrollableAncestor(focused, direction);
        if (scroller) {
          const vertical = direction === "up" || direction === "down";
          const sign = direction === "up" || direction === "left" ? -1 : 1;
          const step =
            (vertical ? scroller.clientHeight : scroller.clientWidth) * SCROLL_STEP_RATIO;
          scroller.scrollBy({
            top: vertical ? sign * step : 0,
            left: vertical ? 0 : sign * step,
          });
          requestAnimationFrame(() => {
            const retry = findNextElement(focused, direction);
            if (retry) focusElement(retry);
          });
        }
        return;
      }

      if (event.key === "Enter" && focused && focused !== document.body) {
        // Native controls already activate on Enter; custom ones need a click.
        const native =
          focused instanceof HTMLButtonElement ||
          focused instanceof HTMLAnchorElement ||
          focused instanceof HTMLInputElement ||
          focused instanceof HTMLSelectElement ||
          focused instanceof HTMLTextAreaElement;
        if (!native) {
          event.preventDefault();
          focused.click();
        }
        return;
      }

      if (BACK_KEYS.has(event.key)) {
        if (event.key === "Backspace" && isTextField(focused)) return;
        // Open dialogs listen for Escape themselves; let them close first.
        if (document.querySelector("[data-nav-scope]")) return;
        event.preventDefault();
        onBack();
      }
    };

    // Bubble phase on window: components that call preventDefault() win.
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onBack]);
}
