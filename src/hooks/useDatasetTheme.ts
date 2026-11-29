import * as React from "react";

import { themeStylesheet } from "@/lib/theme";

const STYLE_ID = "vividle-dataset-theme";

/**
 * Dresses the app in the current universe.
 *
 * Two layers. The accent — the colour in `index.json` — is written as a
 * `<style>` element rather than inline variables on `<html>`: it has one value
 * for the light theme and another for the dark one, and which of the two is
 * showing is a class on `<html>` that this hook has no business knowing about.
 * The skin — palette, display face, motif — is keyed off `data-universe` on
 * `<html>` (see `universes.css`), so a universe without one keeps the default
 * look in its own accent.
 *
 * It also keeps the browser's own chrome (`<meta name="theme-color">`) in the
 * colour of the header band, through theme switches as well as universe ones.
 */
export function useDatasetTheme(
  id: string | undefined,
  color: string | undefined,
): void {
  React.useLayoutEffect(() => {
    const css = themeStylesheet(color);
    const root = document.documentElement;

    let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      // Last in <head> beats index.css at equal specificity.
      document.head.append(style);
    }
    style.textContent = css;
    if (id) root.dataset.universe = id;
    else delete root.dataset.universe;

    syncThemeColor();
    const observer = new MutationObserver(syncThemeColor);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });

    return () => {
      observer.disconnect();
      // Leaving a universe leaves its colours behind with it.
      style.textContent = "";
      delete root.dataset.universe;
    };
  }, [id, color]);
}

/** Paints `<meta name="theme-color">` with the header band's resolved colour. */
function syncThemeColor() {
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (!meta) return;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue("--shell")
    .trim();
  const hex = value ? toHex(value) : null;
  if (hex) meta.content = hex;
}

let canvas: HTMLCanvasElement | null = null;

/** Any CSS colour (oklch included) → `#rrggbb`, by painting one pixel. */
function toHex(color: string): string | null {
  canvas ??= document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}
