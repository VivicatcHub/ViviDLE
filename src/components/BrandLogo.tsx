import { useTranslation } from "react-i18next";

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
