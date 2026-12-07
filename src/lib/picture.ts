import type * as React from "react";

/** How far the picture games start: the blur at step 0, the zoom at step 0. */
export const MAX_BLUR_PX = 26;
export const MAX_SCALE = 7;

/** Focus points the zoom can start from, kept away from the very edges. */
export const ZOOM_ANCHORS = [
  "30% 30%",
  "50% 28%",
  "70% 32%",
  "35% 55%",
  "50% 45%",
  "65% 58%",
];

/** The day's zoom anchor seed, shared by the game and the backstage page. */
export const anchorSeed = (universe: string, mode: "hidden" | "zoomed") =>
  `${universe}:${mode}-anchor`;

/**
 * The picture's look at `progress` — 0 as the day begins, 1 fully revealed:
 * blurred for the Blurred game, zoomed on `anchor` for the Zoomed one.
 */
export function pictureStyle(
  mode: "hidden" | "zoomed",
  progress: number,
  anchor: string,
): React.CSSProperties {
  return mode === "hidden"
    ? {
        filter: `blur(${(MAX_BLUR_PX * (1 - progress)).toFixed(1)}px)`,
        transform: "scale(1.15)",
      }
    : {
        transform: `scale(${(MAX_SCALE - (MAX_SCALE - 1) * progress).toFixed(2)})`,
        transformOrigin: anchor,
      };
}
