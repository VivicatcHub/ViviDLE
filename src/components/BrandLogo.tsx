import * as React from "react";
import { useTranslation } from "react-i18next";

import { UniverseMark } from "@/components/UniverseArt";
import { brandAsset, hasBrand } from "@/lib/brand";
import { cn } from "@/lib/utils";

/**
 * The universe's logo — the "V" with its hero on it. Falls back to the plain
 * lettered "V" for a universe without art, so the band never loses its mark.
 */
export function BrandLogo({
  universe,
  size = "sm",
  className,
}: {
  universe: string | undefined;
  size?: "sm" | "lg";
  className?: string;
}) {
  if (!hasBrand(universe)) {
    return (
      <span
        className={cn(
          "bg-shell-foreground text-shell flex size-8 items-center justify-center rounded-lg text-sm font-black",
          className,
        )}
      >
        V
      </span>
    );
  }
  const large = size === "lg";
  return (
    <img
      src={brandAsset(universe, large ? "icon-512.png" : "logo-128.png")}
      alt=""
      width={large ? 512 : 128}
      height={large ? 512 : 128}
      decoding="async"
      className={cn(
        // A thin dark halo: Naruto's orange V sits on an orange band.
        "shrink-0 object-contain [filter:drop-shadow(0_0_1px_oklch(0.15_0.04_270/0.75))_drop-shadow(0_2px_3px_oklch(0.15_0.04_270/0.3))]",
        large ? "size-28" : "size-10",
        className,
      )}
    />
  );
}

/** Whole-page loading state: the universe's logo, breathing. */
export function BrandLoader({ universe }: { universe: string | undefined }) {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      className="text-muted-foreground flex flex-col items-center gap-4 py-20"
    >
      <BrandLogo
        universe={universe}
        size="lg"
        className="animate-brand-pulse"
      />
      <p className="text-sm">{t("app.loading")}</p>
    </div>
  );
}

/**
 * The universe's logo at card size (the universe picker): `logo-256.png` on a
 * dense screen, `logo-128.png` otherwise, and the 128 alone if the 256 was
 * never generated. Without a logo, its sigil on a disc of band ink.
 */
export function UniverseLogo({
  universe,
  className,
}: {
  universe: string;
  className?: string;
}) {
  const [dense, setDense] = React.useState(true);
  if (!hasBrand(universe)) {
    return (
      <span
        className={cn(
          "bg-shell-foreground text-shell flex items-center justify-center rounded-full",
          className,
        )}
      >
        <UniverseMark universe={universe} className="size-1/2" />
      </span>
    );
  }
  return (
    <img
      src={brandAsset(universe, "logo-128.png")}
      srcSet={
        dense
          ? `${brandAsset(universe, "logo-128.png")} 128w, ${brandAsset(universe, "logo-256.png")} 256w`
          : undefined
      }
      sizes="7rem"
      onError={() => setDense(false)}
      alt=""
      width={256}
      height={256}
      decoding="async"
      className={cn(
        "shrink-0 object-contain [filter:drop-shadow(0_0_1px_oklch(0.15_0.04_270/0.75))_drop-shadow(0_4px_8px_oklch(0.15_0.04_270/0.35))]",
        className,
      )}
    />
  );
}
