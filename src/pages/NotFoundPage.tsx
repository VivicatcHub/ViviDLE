import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";

/**
 * An unknown address. Drawn in whatever universe it was typed under — its
 * logo, its accent — or in the plain "V" when the universe itself is unknown.
 */
export function NotFoundPage({ universe }: { universe?: string }) {
  const { t } = useTranslation();
  return (
    <section className="relative isolate flex flex-col items-center gap-5 py-10 text-center sm:py-16">
      {/* The accent pooling behind the logo. */}
      <div
        aria-hidden
        className="absolute top-0 left-1/2 -z-10 size-[min(36rem,120vw)] -translate-x-1/2 -translate-y-1/4 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--primary)_22%,transparent),transparent)]"
      />
      <BrandLogo
        universe={universe}
        size="lg"
        // Text sizes only reach the plain "V" fallback, drawn when the
        // universe is unknown; a logo image ignores them.
        className="size-32 rounded-3xl text-6xl [filter:drop-shadow(0_0_18px_color-mix(in_oklab,var(--ring)_55%,transparent))] sm:size-40 sm:text-7xl"
      />
      <p
        aria-hidden
        className="font-display from-primary to-ring bg-gradient-to-b bg-clip-text text-8xl leading-none text-transparent tabular-nums sm:text-9xl"
      >
        404
      </p>
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-xl sm:text-2xl">
          {t("notFound.title")}
        </h1>
        <p className="text-muted-foreground max-w-sm text-sm text-balance">
          {t("notFound.message")}
        </p>
      </div>
      <Button asChild size="lg">
        <Link to={universe ? `/${universe}/game` : "/"}>
          {t("notFound.home")}
        </Link>
      </Button>
    </section>
  );
}
