const PAGE_SHOWN = "page-shown";

// A page that has not appeared by now is still loading: stop holding the
// screen and let it arrive without the animation.
const GIVE_UP_AFTER_MS = 400;

/** Called by each page as it appears. */
export function announcePageShown() {
  document.dispatchEvent(new Event(PAGE_SHOWN));
}

function nextPageShown(): Promise<boolean> {
  return new Promise((resolve) => {
    const finish = (shown: boolean) => {
      clearTimeout(timer);
      document.removeEventListener(PAGE_SHOWN, onShown);
      resolve(shown);
    };
    const onShown = () => finish(true);
    const timer = setTimeout(() => finish(false), GIVE_UP_AFTER_MS);
    document.addEventListener(PAGE_SHOWN, onShown);
  });
}

/**
 * Goes back through history with the screen sliding the other way. React skips
 * its own view transitions for history navigation, so this starts the browser's
 * directly; the animation is in globals.css, under `data-history-back`.
 *
 * Only for our own back controls. A system swipe-back draws its own animation,
 * and must not get a second one.
 */
export function goBack(back: () => void = () => window.history.back()) {
  const canAnimate =
    typeof document.startViewTransition === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!canAnimate) {
    back();
    return;
  }

  const root = document.documentElement;
  root.setAttribute("data-history-back", "leaving");
  const transition = document.startViewTransition(async () => {
    const shown = nextPageShown();
    back();
    if (!(await shown)) transition.skipTransition();
    root.setAttribute("data-history-back", "arriving");
  });
  // Skipping rejects `ready`, which is expected.
  transition.ready.catch(() => {});
  transition.finished
    .catch(() => {})
    .finally(() => root.removeAttribute("data-history-back"));
}
