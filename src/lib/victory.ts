/** Dispatched the instant a puzzle is solved so a mounted overlay can party. */
export const VICTORY_EVENT = "vividle:victory";

/** How long the confetti falls: long enough to outlast the slowest piece. */
export const CELEBRATION_MS = 4200;

let celebratedAt = Number.NEGATIVE_INFINITY;

/**
 * Milliseconds left in the confetti shower, 0 when none is falling. The result
 * card waits this long before offering the next puzzle, so the offer lands
 * once the party is over rather than under it.
 */
export function celebrationLeft(now: number = Date.now()): number {
  return Math.max(0, celebratedAt + CELEBRATION_MS - now);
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
