import type * as React from "react";

import type { GameDef } from "@/lib/games";
import { pictureLayout, pictureStyle } from "@/lib/picture";
import { cn } from "@/lib/utils";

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
        ...pictureStyle(effect, progress, anchor, game.fit),
        ...style,
      }}
    />
  );
}
