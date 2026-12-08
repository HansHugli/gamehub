// What every page of the hub shares: nothing on a page can be selected, dragged or
// long-pressed into a menu, so a game never loses a swipe to the browser. A box to type or
// paste into is the one exception.

declare const __VERSION__: string;
export const VERSION: string = __VERSION__;

export function lockPage(): void {
  for (const type of ["selectstart", "dragstart", "contextmenu", "gesturestart"]) {
    document.addEventListener(type, (e) => {
      if (!(e.target instanceof Element && e.target.closest("textarea, input"))) e.preventDefault();
    });
  }
  // Safari zooms on a double tap even with user-scalable=no; swallow the second tap's zoom
  let lastTouchEnd = 0;
  document.addEventListener("touchend", (e) => {
    const now = Date.now();
    if (now - lastTouchEnd < 320 && !(e.target instanceof Element && e.target.closest("a, button, textarea, input"))) e.preventDefault();
    lastTouchEnd = now;
  }, { passive: false });
}

/**
 * Keeps the hub's pages and files in the browser, so that the games open with no network: from
 * the home screen of a phone, say. `root` is the way from the page to the hub, "./" or "../".
 * Only a built site does this; the files change too often while one is being worked on.
 */
export function keepOffline(root: string): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register(new URL(`${root}sw.js`, location.href), { updateViaCache: "none" }).catch(() => undefined);
  });
}

/** Browser storage that never throws (private windows, blocked site data). */
export const stored = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* the game plays on without saving */
    }
  },
  remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      /* nothing to remove */
    }
  },
};
