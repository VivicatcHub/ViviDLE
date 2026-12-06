/** Dispatched the instant a puzzle is solved so a mounted overlay can party. */
export const VICTORY_EVENT = "vividle:victory";

/** How long the confetti falls: long enough to outlast the slowest piece. */
export const CELEBRATION_MS = 4200;

/**
 * How long a fresh win holds back the offer of the next puzzle: long enough to
 * read "won" and see the answer, not the whole confetti shower.
 */
export const OFFER_DELAY_MS = 1200;

let celebratedAt = Number.NEGATIVE_INFINITY;

/**
 * Milliseconds before the result card offers the next puzzle after a fresh
 * win, 0 once that beat has passed (or when nothing was just won).
 */
export function offerDelayLeft(now: number = Date.now()): number {
  return Math.max(0, celebratedAt + OFFER_DELAY_MS - now);
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/**
 * Celebrates a fresh win: scrolls back up to the result card and its share
 * button at the top of the game, and — motion permitting — cues the confetti.
 *
 * Fired from the guess that lands the answer, never from a render, so revisiting
 * or reloading an already-solved puzzle stays quiet.
 */
export function celebrateVictory(): void {
  if (typeof window === "undefined") return;
  const reduce = prefersReducedMotion();
  // Wait a frame so the result panel has replaced the search box before we
  // scroll — otherwise the smooth scroll chases a moving target.
  requestAnimationFrame(() =>
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }),
  );
  if (!reduce) {
    celebratedAt = Date.now();
    window.dispatchEvent(new Event(VICTORY_EVENT));
  }
}
