import * as React from "react";

import type { GameDef } from "@/lib/games";
import { opaqueAnchor, pictureLayout, pictureStyle } from "@/lib/picture";
import type { ImageFit } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The side of the alpha map a zoom anchor is placed on, in pixels. */
const ALPHA_SIZE = 48;

/** Alpha maps by picture and fit; `null` when the picture can't be read. */
const alphaMaps = new Map<string, Promise<Uint8ClampedArray | null>>();

/**
 * The picture's alpha channel as `fit` lays it in its square, at
 * {@link ALPHA_SIZE}². Read through a canvas, so the host must allow CORS
 * (PokéAPI's sprites do); otherwise `null`, and the zoom keeps its anchor.
 */
function alphaMap(url: string, fit: ImageFit) {
  const key = `${fit} ${url}`;
  let pending = alphaMaps.get(key);
  if (!pending) {
    pending = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const { naturalWidth: width, naturalHeight: height } = img;
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = ALPHA_SIZE;
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context || !width || !height) return resolve(null);
          const ratio = (fit === "contain" ? Math.min : Math.max)(
            ALPHA_SIZE / width,
            ALPHA_SIZE / height,
          );
          const w = width * ratio;
          const h = height * ratio;
          // `contain` centres the picture; `cover` keeps it to the top.
          const top = fit === "contain" ? (ALPHA_SIZE - h) / 2 : 0;
          context.drawImage(img, (ALPHA_SIZE - w) / 2, top, w, h);
          const pixels = context.getImageData(
            0,
            0,
            ALPHA_SIZE,
            ALPHA_SIZE,
          ).data;
          const alpha = new Uint8ClampedArray(ALPHA_SIZE * ALPHA_SIZE);
          for (let i = 0; i < alpha.length; i += 1)
            alpha[i] = pixels[i * 4 + 3];
          resolve(alpha);
        } catch {
          // A tainted canvas: the host sent no CORS header.
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
    alphaMaps.set(key, pending);
  }
  return pending;
}

/**
 * The anchor a zoom game starts from: as given, or moved onto the drawing for
 * `anchor: "opaque"` (see `opaqueAnchor()`). `settled` is false while the
 * picture is still being read, so the close-up doesn't jump once it is.
 */
export function useZoomAnchor(
  url: string,
  game: GameDef,
  anchor: string,
): { anchor: string; settled: boolean } {
  const opaque = game.effect === "zoom" && game.anchor === "opaque";
  const key = `${game.fit} ${anchor} ${url}`;
  const [placed, setPlaced] = React.useState<{ key: string; anchor: string }>();
  React.useEffect(() => {
    if (!opaque) return;
    let cancelled = false;
    void alphaMap(url, game.fit).then((alpha) => {
      if (cancelled) return;
      setPlaced({
        key,
        anchor: alpha ? opaqueAnchor(alpha, ALPHA_SIZE, anchor) : anchor,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [opaque, url, game.fit, anchor, key]);
  if (!opaque) return { anchor, settled: true };
  return placed?.key === key
    ? { anchor: placed.anchor, settled: true }
    : { anchor, settled: false };
}

/**
 * The square a picture game draws in. A silhouette stands on a pale
 * spotlight in both themes, so its black shape always reads; anything else on
 * the muted card colour.
 */
export function PictureStage({
  game,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { game: GameDef }) {
  return (
    <div
      className={cn(
        "relative aspect-square overflow-hidden",
        game.effect === "silhouette" ? "picture-spotlight" : "bg-muted",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * The picture itself at `progress` (0 as the day begins, 1 revealed), as the
 * game, the tour's demo and the backstage page all draw it. A whole picture
 * (`fit: "contain"`) keeps a margin inside the square.
 */
export function PictureLayer({
  url,
  game,
  progress,
  anchor,
  className,
  style,
}: {
  url: string;
  game: GameDef;
  progress: number;
  anchor: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const effect = game.effect ?? "none";
  const zoom = useZoomAnchor(url, game, anchor);
  return (
    <div
      className={cn(
        "absolute",
        game.fit === "contain" ? "inset-[7%]" : "inset-0",
        className,
      )}
      style={{
        backgroundImage: `url("${url}")`,
        ...pictureLayout(game.fit),
        ...pictureStyle(effect, progress, zoom.anchor, game.fit),
        ...style,
        // Hidden until the close-up is placed on the drawing.
        ...(zoom.settled ? {} : { opacity: 0 }),
      }}
    />
  );
}
