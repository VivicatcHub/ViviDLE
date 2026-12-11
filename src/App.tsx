import * as React from "react";
import { useTranslation } from "react-i18next";
import {
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
} from "react-router-dom";
import {
  BarChart3,
  Gamepad2,
  IdCard,
  Loader2,
  Lock,
  TriangleAlert,
} from "lucide-react";

import { BrandLoader, BrandLogo } from "@/components/BrandLogo";
import { FeedbackButton } from "@/components/FeedbackButton";
import { HeaderMenu } from "@/components/HeaderMenu";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UniverseBackdrop } from "@/components/UniverseArt";
import { UniverseButton } from "@/components/UniverseButton";
import { VictoryConfetti } from "@/components/VictoryConfetti";
import {
  DatasetProvider,
  useDataset,
  useDatasetContext,
  useDatasetIndex,
  useFallbackDatasetId,
  useMaybeDataset,
} from "@/data/DatasetProvider";
import { useDatasetTheme } from "@/hooks/useDatasetTheme";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { GamePage } from "@/pages/GamePage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { StatsPage } from "@/pages/StatsPage";
import { RosterStatsPage } from "@/pages/RosterStatsPage";
import { VivreCardPage } from "@/pages/VivreCardPage";
import { UniversePickerPage } from "@/pages/UniversePickerPage";
import { UpdatesGate } from "@/pages/UpdatesPage";
import { ReplayWelcomeLink, WelcomeGate } from "@/pages/WelcomeTour";
import { useVivreCardOpen } from "@/hooks/useVivreCardOpen";
import { cardGender, cardWords } from "@/i18n/labels";
import { applyBrandIcons } from "@/lib/brand";
import { gameList } from "@/lib/games";
import { isFirstVisit, isLegacyPath, PICKER_PATH } from "@/lib/universes";
import { cn } from "@/lib/utils";

// Hidden and rarely opened: kept out of the players' bundle.
const BackstagePage = React.lazy(() =>
  import("@/pages/BackstagePage").then((module) => ({
    default: module.BackstagePage,
  })),
);

const NAV = [
  // Its label is the universe's own name for it: Vivre Card, Pokédex…
  { path: "vivre-card", key: null, icon: IdCard },
  { path: "game", key: "nav.game", icon: Gamepad2 },
  { path: "stats", key: "nav.stats", icon: BarChart3 },
] as const;

/**
 * Every screen lives under the universe it belongs to — `/naruto/game/classic`,
 * `/onepiece/vivre-card`. The URL is the single source of truth for which
 * dataset is loaded, so any link is shareable and switching universes is a
 * plain navigation.
 */
export function App() {
  return (
    <Routes>
      {/* Reserved: no universe may be called "universes" (see lib/universes). */}
      <Route path={PICKER_PATH} element={<PickerRoute />} />
      <Route path="/:datasetId/*" element={<DatasetRoutes />} />
      {/* "/" and anything else that doesn't start with a universe. */}
      <Route path="*" element={<DatasetRedirect />} />
    </Routes>
  );
}

function DatasetRoutes() {
  const { datasetId = "" } = useParams();
  const { datasets, loading, error } = useDatasetIndex();

  // Not a known universe (or the index isn't in yet): let the redirect decide.
  if (loading || error || !datasets.some((entry) => entry.id === datasetId)) {
    return <DatasetRedirect />;
  }

  const home = <GameHome datasetId={datasetId} />;

  return (
    <DatasetProvider id={datasetId}>
      <Shell datasetId={datasetId}>
        <WelcomeGate datasetId={datasetId}>
          <UpdatesGate datasetId={datasetId}>
            <DatasetGate>
              <Routes>
                <Route index element={home} />
                <Route path="vivre-card" element={<VivreCardPage />} />
                <Route path="vivre-card/stats" element={<RosterStatsPage />} />
                <Route path="stats" element={<StatsPage />} />
                {/* Linked from nowhere: every character, every field, every step. */}
                <Route
                  path="backstage"
                  element={
                    <React.Suspense
                      fallback={<BrandLoader universe={datasetId} />}
                    >
                      <BackstagePage />
                    </React.Suspense>
                  }
                />
                <Route path="game" element={home} />
                {/* Without a difficulty segment GamePage redirects to the preferred one. */}
                <Route path="game/:mode" element={<GamePage />} />
                <Route path="game/:mode/:difficulty" element={<GamePage />} />
                {/* The tour itself is laid over the page by WelcomeGate. */}
                <Route path="welcome" element={null} />
                {/* Linked from nowhere: the latest update's notes, laid over by UpdatesGate. */}
                <Route path="updates" element={null} />
                <Route
                  path="*"
                  element={<NotFoundPage universe={datasetId} />}
                />
              </Routes>
            </DatasetGate>
          </UpdatesGate>
        </WelcomeGate>
      </Shell>
    </DatasetProvider>
  );
}

/** The universe picker, outside every universe: the plain ViviDLE band. */
function PickerRoute() {
  const { loading, error, datasets } = useDatasetIndex();
  const { t } = useTranslation();
  return (
    <Shell>
      {loading ? (
        <Loading />
      ) : error || datasets.length === 0 ? (
        <ErrorBox message={error ?? t("errors.noUniverse")} />
      ) : (
        <UniversePickerPage />
      )}
    </Shell>
  );
}

/**
 * Sends a universe-less URL to the preferred universe, keeping the rest of the
 * path: `/game/value` — an old bookmark — becomes `/naruto/game/value`. A
 * first visit to `/` gets the universe picker instead; any other unknown
 * address gets the 404 page.
 */
function DatasetRedirect() {
  const location = useLocation();
  const { loading, error, datasets } = useDatasetIndex();
  const fallback = useFallbackDatasetId();
  const { t } = useTranslation();

  if (loading)
    return (
      <Shell>
        <Loading />
      </Shell>
    );
  if (error || !fallback) {
    return (
      <Shell>
        <ErrorBox message={error ?? t("errors.noUniverse")} />
      </Shell>
    );
  }

  const keepsPath = isLegacyPath(location.pathname);
  // Neither the home page nor an old bookmark: an address that never existed.
  if (!keepsPath && location.pathname !== "/") {
    return (
      <Shell>
        <NotFoundPage />
      </Shell>
    );
  }
  // Never been anywhere: the front door shows every universe.
  if (
    location.pathname === "/" &&
    datasets.length > 1 &&
    isFirstVisit(datasets.map((entry) => entry.id))
  ) {
    return <Navigate to={`${PICKER_PATH}${location.search}`} replace />;
  }
  const rest = keepsPath ? location.pathname : "/game/classic";
  return <Navigate to={`/${fallback}${rest}${location.search}`} replace />;
}

function Shell({
  datasetId,
  children,
}: {
  datasetId?: string;
  children: React.ReactNode;
}) {
  const { datasets } = useDatasetIndex();
  const { t } = useTranslation();
  // Below `sm` the language, feedback and theme buttons fold into a menu.
  const wide = useMediaQuery("(min-width: 640px)");
  // The tab wears a lock until today's Easy puzzles are over.
  const { open: vivreCardOpen } = useVivreCardOpen(datasetId ?? "");
  // Unnamed until the universe's config is in, rather than flashing a generic name.
  const loaded = useMaybeDataset();
  const card = cardWords(t, loaded?.config);
  // The colour rides on the index entry, not the config, so the app is already
  // in the right colour while the universe itself is still loading.
  useDatasetTheme(
    datasetId,
    datasets.find((entry) => entry.id === datasetId)?.color,
  );
  // The tab and home-screen icon follow the universe too.
  React.useEffect(() => applyBrandIcons(datasetId), [datasetId]);

  return (
    <div className="flex min-h-dvh flex-col">
      <UniverseBackdrop universe={datasetId} />
      <VictoryConfetti />
      {/* The band: the universe's colour, ViviDLE's layout. Same rows, same
          controls, same order in every universe. */}
      <header className="shell safe-top sticky top-0 z-40 shadow-[0_8px_24px_-16px_oklch(0.15_0.04_270/0.55)]">
        <div className="mx-auto flex w-full max-w-4xl items-center gap-1.5 px-4 py-3 sm:gap-2">
          <NavLink
            to={datasetId ? `/${datasetId}/game` : "/"}
            className="focus-visible:ring-ring/50 mr-auto flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:ring-[3px] focus-visible:outline-none"
          >
            <BrandLogo universe={datasetId} className="-my-1" />
            <span className="hidden min-w-0 flex-col gap-1 leading-none min-[360px]:flex">
              <span className="text-base font-extrabold tracking-tight">
                ViviDLE
              </span>
              {datasetId && <DatasetName />}
            </span>
          </NavLink>
          {datasetId && <UniverseButton current={datasetId} />}
          {wide ? (
            <>
              <LanguageToggle />
              <FeedbackButton universe={datasetId} />
              <ThemeToggle />
            </>
          ) : (
            <HeaderMenu universe={datasetId} />
          )}
        </div>

        {datasetId && (
          <nav
            className="mx-auto flex w-full max-w-4xl gap-1 px-4 pb-2"
            aria-label={t("nav.main")}
          >
            {NAV.map((item) => (
              <NavLink
                key={item.path}
                to={`/${datasetId}/${item.path}`}
                className={({ isActive }) =>
                  cn(
                    "flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-sm font-medium whitespace-nowrap transition-colors sm:flex-none sm:gap-2 sm:px-5",
                    // "Grande Bibliothèque spirituelle" does not fit a phone
                    // on one line: that tab alone may take two.
                    item.key === null &&
                      "min-w-0 flex-auto text-center leading-tight whitespace-normal",
                    isActive
                      ? "bg-primary text-primary-foreground border-transparent shadow-sm"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground border-transparent",
                  )
                }
              >
                {item.path === "vivre-card" && !vivreCardOpen ? (
                  <Lock
                    className="size-4 shrink-0"
                    aria-label={t("vivreCard.locked.title", {
                      ...card,
                      context: cardGender(loaded?.config),
                    })}
                  />
                ) : (
                  <item.icon className="size-4 shrink-0" />
                )}
                {item.key ? t(item.key) : loaded && card.card}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">
        <PageBoundary>{children}</PageBoundary>
      </main>

      <footer className="text-muted-foreground mx-auto w-full max-w-4xl px-4 pb-6 text-center text-xs">
        {t("app.footer")}
        {datasetId && (
          <>
            {" · "}
            <ReplayWelcomeLink datasetId={datasetId} />
          </>
        )}
      </footer>
    </div>
  );
}

/**
 * A page that throws takes only itself down: the band, the "V" and the
 * navigation stay, so the visitor is still in ViviDLE and one tap from a
 * working screen. Reset on every navigation.
 */
function PageBoundary({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  return (
    <PageErrorBoundary key={location.pathname}>{children}</PageErrorBoundary>
  );
}

class PageErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error)
      return <ErrorBox message={this.state.error.message} />;
    return this.props.children;
  }
}

/** The universe's own name, once its config has loaded. */
function DatasetName() {
  const { dataset } = useDatasetContext();
  if (!dataset) return null;
  return (
    <span className="font-display text-[13px] leading-none opacity-85">
      {dataset.config.name}
    </span>
  );
}

/** `/<universe>` and `/<universe>/game`: the universe's first game. */
function GameHome({ datasetId }: { datasetId: string }) {
  const { config } = useDataset();
  return (
    <Navigate to={`/${datasetId}/game/${gameList(config)[0].slug}`} replace />
  );
}

/** The pages assume a loaded dataset, so nothing renders until there is one. */
function DatasetGate({ children }: { children: React.ReactNode }) {
  const { dataset, loading, error } = useDatasetContext();
  const { datasetId } = useParams();
  if (loading) return <BrandLoader universe={datasetId} />;
  if (error) return <ErrorBox message={error} />;
  if (!dataset) return null;
  return <>{children}</>;
}

function Loading() {
  const { t } = useTranslation();
  return (
    <div className="text-muted-foreground flex flex-col items-center gap-3 py-24">
      <Loader2 className="size-6 animate-spin" />
      <p className="text-sm">{t("app.loading")}</p>
    </div>
  );
}

function ErrorBox({ message }: { message: string }) {
  const { t } = useTranslation();
  return (
    <div className="border-destructive/40 bg-destructive/10 mx-auto flex max-w-md flex-col items-center gap-2 rounded-xl border p-6 text-center">
      <TriangleAlert className="text-destructive size-6" />
      <p className="font-semibold">{t("errors.dataTitle")}</p>
      <p className="text-muted-foreground text-sm">{message}</p>
    </div>
  );
}
