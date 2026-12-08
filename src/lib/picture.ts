import type * as React from "react";

import type { GameId, ImageEffect, ImageFit } from "./types";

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
export const anchorSeed = (universe: string, game: GameId) =>
  `${universe}:${game}-anchor`;

/**
 * The silhouette's brightness at `progress`: black at 0, the picture itself at
 * 1. Eased, so the first misses lift the black without giving the details away.
 */
export const silhouetteBrightness = (progress: number) => progress ** 1.6;

/**
 * The picture's look at `progress` — 0 as the day begins, 1 fully revealed:
 * blurred, zoomed in on `anchor`, drawn black, or as it is.
 */
export function pictureStyle(
  effect: ImageEffect,
  progress: number,
  anchor: string,
  fit: ImageFit = "cover",
): React.CSSProperties {
  switch (effect) {
    case "blur":
      return {
        filter: `blur(${(MAX_BLUR_PX * (1 - progress)).toFixed(1)}px)`,
        // A cropped picture is scaled up a touch so its blurred edges stay out
        // of frame; a whole one has nothing to hide.
        ...(fit === "cover" ? { transform: "scale(1.15)" } : {}),
      };
    case "zoom":
      return {
        transform: `scale(${(MAX_SCALE - (MAX_SCALE - 1) * progress).toFixed(2)})`,
        transformOrigin: anchor,
      };
    case "silhouette":
      return progress >= 1
        ? {}
        : {
            filter: `brightness(${silhouetteBrightness(progress).toFixed(3)})`,
          };
    case "none":
      return {};
  }
}

/** Where the picture sits in its square, per `fit`. */
export function pictureLayout(fit: ImageFit): React.CSSProperties {
  return fit === "contain"
    ? {
        backgroundSize: "contain",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
      }
    : // Portraits and full-body art: faces sit near the top.
      { backgroundSize: "cover", backgroundPosition: "center top" };
}

/** A one-line summary of the effect, for the backstage page. */
export function effectSummary(effect: ImageEffect): string {
  switch (effect) {
    case "blur":
      return `blur ${MAX_BLUR_PX}px → 0`;
    case "zoom":
      return `scale ×${MAX_SCALE} → ×1`;
    case "silhouette":
      return "brightness 0 → 1";
    case "none":
      return "as is";
  }
}
