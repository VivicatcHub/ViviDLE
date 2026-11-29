import * as React from "react";

import { assetUrl, cn } from "@/lib/utils";

interface CharacterAvatarProps extends React.ComponentProps<"div"> {
  src?: string | null;
  name: string;
  imgClassName?: string;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** Portrait with a graceful fallback when the image file is missing. */
export function CharacterAvatar({
  src,
  name,
  className,
  imgClassName,
  ...props
}: CharacterAvatarProps) {
  const [failed, setFailed] = React.useState(false);
  const url = src ? assetUrl(src) : null;

  return (
    <div
      className={cn(
        "bg-muted text-muted-foreground relative flex items-center justify-center overflow-hidden rounded-md",
        className,
      )}
      {...props}
    >
      {url && !failed ? (
        <img
          src={url}
          alt={name}
          loading="lazy"
          draggable={false}
          onError={() => setFailed(true)}
          // Top-anchored: One Piece portraits are full-body renders, and the
          // face is what a square crop has to keep.
          className={cn("h-full w-full object-cover object-top", imgClassName)}
        />
      ) : (
        <span className="text-xs font-semibold tracking-wide">{initials(name)}</span>
      )}
    </div>
  );
}
