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

/** "30% 45%" → [0.3, 0.45]; anything unreadable is the centre. */
export function parseAnchor(anchor: string): [number, number] {
  const [x, y] = anchor
    .trim()
    .split(/\s+/)
    .map((part) => Number.parseFloat(part) / 100);
  return [
    Number.isFinite(x) ? x : 0.5,
    Number.isFinite(y) ? y : Number.isFinite(x) ? x : 0.5,
  ];
}

/** Opaque enough to count as drawing, out of 255. */
const OPAQUE = 128;
/** Share of the first close-up that must be drawing for an anchor to do. */
const COVERED = 0.7;

/**
 * `anchor` moved onto the drawing, for a zoom on artwork with a transparent
 * background (`anchor: "opaque"`): zoomed ×`scale` on one of the fixed
 * points, a slim Pokémon can leave nothing but empty background in view.
 *
 * `alpha` is the picture's alpha channel as drawn in its square, `size` ×
 * `size` pixels, row by row. The first close-up around a candidate point is
 * the window a `transform-origin` there keeps in view; the anchor stays put
 * when at least {@link COVERED} of its window is drawing, else it moves to the
 * nearest point whose window is (or, failing that, to the best covered one).
 * A pure function of the picture, so every player gets the same close-up.
 */
export function opaqueAnchor(
  alpha: ArrayLike<number>,
  size: number,
  anchor: string,
  scale = MAX_SCALE,
): string {
  if (size <= 0 || alpha.length < size * size) return anchor;
  // Summed-area table of opaque pixels, (size + 1)² with a zero border.
  const stride = size + 1;
  const sums = new Float64Array(stride * stride);
  for (let y = 0; y < size; y += 1) {
    let row = 0;
    for (let x = 0; x < size; x += 1) {
      row += alpha[y * size + x] >= OPAQUE ? 1 : 0;
      sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + row;
    }
  }
  const window = (origin: number): [number, number] => {
    // Scaling by `scale` around `origin` keeps [o - o/s, o + (1 - o)/s] in view.
    const from = Math.max(0, Math.floor((origin - origin / scale) * size));
    const to = Math.min(
      size,
      Math.ceil((origin + (1 - origin) / scale) * size),
    );
    return [from, Math.max(to, from + 1)];
  };
  const coverage = (ox: number, oy: number) => {
    const [x0, x1] = window(ox);
    const [y0, y1] = window(oy);
    const count =
      sums[y1 * stride + x1] -
      sums[y0 * stride + x1] -
      sums[y1 * stride + x0] +
      sums[y0 * stride + x0];
    return count / ((x1 - x0) * (y1 - y0));
  };

  const [ax, ay] = parseAnchor(anchor);
  if (coverage(ax, ay) >= COVERED) return anchor;

  let best: { x: number; y: number; distance: number; cover: number } | null =
    null;
  let fallback: { x: number; y: number; cover: number } | null = null;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const fx = (x + 0.5) / size;
      const fy = (y + 0.5) / size;
      const cover = coverage(fx, fy);
      if (!fallback || cover > fallback.cover)
        fallback = { x: fx, y: fy, cover };
      if (cover < COVERED) continue;
      const distance = (fx - ax) ** 2 + (fy - ay) ** 2;
      if (!best || distance < best.distance)
        best = { x: fx, y: fy, distance, cover };
    }
  }
  const pick = best ?? fallback;
  if (!pick || pick.cover === 0) return anchor;
  const percent = (value: number) => `${Number((value * 100).toFixed(1))}%`;
  return `${percent(pick.x)} ${percent(pick.y)}`;
}
