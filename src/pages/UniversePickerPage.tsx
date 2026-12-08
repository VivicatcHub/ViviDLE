import * as React from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Check } from "lucide-react";

import { UniverseLogo } from "@/components/BrandLogo";
import { UniverseMotif } from "@/components/UniverseArt";
import type { PickerState } from "@/components/UniverseButton";
import { Button } from "@/components/ui/button";
import { useDatasetIndex, type DatasetSummary } from "@/data/DatasetProvider";
import { difficultyLabel } from "@/i18n/labels";
import { dayNumberFor } from "@/lib/daily";
import {
  loadPreferredDataset,
  loadProgress,
  subscribeToProgress,
} from "@/lib/storage";
import { scopedThemeStylesheet } from "@/lib/theme";
import type { DatasetConfig, Difficulty, GameId } from "@/lib/types";
import {
  configGames,
  DEFAULT_GAMES,
  type UniverseGame,
  newUniverses,
  pickerTarget,
  universeDay,
  universeOf,
  type LevelDay,
  type UniverseDay,
} from "@/lib/universes";
import { cn } from "@/lib/utils";

const BASE = `${import.meta.env.BASE_URL}data`;

/**
 * Each universe's games, read from its `config.json` (a few KB, and the
 * browser keeps it for when the universe is opened). Fetched once per page
 * load; until one is in, its card counts the app's default games.
 */
const configCache = new Map<string, Promise<UniverseGame[] | null>>();

function fetchGames(id: string): Promise<UniverseGame[] | null> {
  let pending = configCache.get(id);
  if (!pending) {
    pending = fetch(`${BASE}/${id}/config.json`)
      .then((response) => (response.ok ? response.json() : null))
      .then((config: DatasetConfig | null) =>
        config ? configGames(config) : null,
      )
      .catch(() => null);
    configCache.set(id, pending);
  }
  return pending;
}

function useUniverseGames(
  ids: readonly string[],
): Record<string, UniverseGame[]> {
  const [games, setGames] = React.useState<Record<string, UniverseGame[]>>({});
  const key = ids.join(",");
  React.useEffect(() => {
    let cancelled = false;
    for (const id of key ? key.split(",") : []) {
      void fetchGames(id).then((list) => {
        if (cancelled || !list) return;
        setGames((previous) => ({ ...previous, [id]: list }));
      });
    }
    return () => {
      cancelled = true;
    };
  }, [key]);
  return games;
}

/** Today's progress in every universe, kept live (another tab, the menu). */
function useToday(
  datasets: readonly DatasetSummary[],
  games: Record<string, UniverseGame[]>,
): Record<string, UniverseDay> {
  const day = dayNumberFor();
  const snapshot = React.useCallback(
    () =>
      JSON.stringify(
        Object.fromEntries(
          datasets.map(({ id, counts }) => [
            id,
            universeDay(
              (games[id] ?? DEFAULT_GAMES).map((game) => game.id),
              (game, level) => loadProgress(id, game as GameId, level, day),
              counts ? counts.hard > 0 : true,
            ),
          ]),
        ),
      ),
    [datasets, games, day],
  );
  const serialised = React.useSyncExternalStore(
    subscribeToProgress,
    snapshot,
    snapshot,
  );
  return React.useMemo(
    () => JSON.parse(serialised) as Record<string, UniverseDay>,
    [serialised],
  );
}

/**
 * `/universes`: every universe in its own colours, with its logo, its cast
 * and how far the player got today. The front door for a first visit, and
 * what the universe button in the band opens — from there, a pick lands on
 * the same screen in the other universe.
 */
export function UniversePickerPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { datasets } = useDatasetIndex();
  const ids = React.useMemo(() => datasets.map((d) => d.id), [datasets]);

  const from = (location.state as PickerState | null)?.from ?? null;
  const origin = universeOf(from, ids);
  const current = origin ?? universeOf(`/${loadPreferredDataset() ?? ""}`, ids);
  const originName =
    datasets.find((d) => d.id === origin)?.name ?? origin ?? "";

  const games = useUniverseGames(ids);
  const today = useToday(datasets, games);
  // Read once: opening a universe from here is a navigation away anyway.
  const [fresh] = React.useState(() => newUniverses(ids));

  // Escape puts the visitor back where they opened the picker.
  React.useEffect(() => {
    if (!from || !origin) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) navigate(from);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [from, origin, navigate]);

  // Every card in its own accent: one rule per universe, scoped to its card.
  const accents = React.useMemo(
    () =>
      datasets
        .map(({ id, color }) =>
          scopedThemeStylesheet(color, `[data-skin="${CSS.escape(id)}"]`),
        )
        .join("\n"),
    [datasets],
  );

  return (
    <section className="flex flex-col gap-6" aria-labelledby="picker-title">
      <style>{accents}</style>
      <header className="flex flex-col gap-2">
        {origin && from && (
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="text-muted-foreground -ml-2 self-start"
          >
            <Link to={from}>
              <ArrowLeft />
              {t("picker.back", { universe: originName })}
            </Link>
          </Button>
        )}
        <h1
          id="picker-title"
          className="font-display text-xl leading-tight sm:text-2xl"
        >
          {t("picker.title")}
        </h1>
        <p className="text-muted-foreground max-w-prose text-sm">
          {t("picker.intro")}
        </p>
      </header>

      <ul
        aria-label={t("picker.list")}
        className="grid grid-cols-1 gap-3 min-[22.5rem]:grid-cols-2 sm:gap-4 lg:grid-cols-3"
      >
        {datasets.map((dataset, index) => (
          <li key={dataset.id} className="flex">
            <UniverseCard
              dataset={dataset}
              index={index}
              to={pickerTarget(
                dataset.id,
                origin ? from : null,
                games[dataset.id] ?? null,
              )}
              day={today[dataset.id]}
              current={dataset.id === current}
              fresh={fresh.has(dataset.id)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function UniverseCard({
  dataset,
  index,
  to,
  day,
  current,
  fresh,
}: {
  dataset: DatasetSummary;
  index: number;
  to: string;
  day: UniverseDay | undefined;
  current: boolean;
  fresh: boolean;
}) {
  const { t } = useTranslation();
  const { id, name, counts } = dataset;
  const total = counts ? counts.easy + counts.hard : null;

  return (
    <Link
      to={to}
      data-skin={id}
      aria-current={current ? "true" : undefined}
      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
      className={cn(
        "group bg-card text-card-foreground focus-visible:ring-ring/60 animate-pop-in relative isolate flex w-full flex-col overflow-hidden rounded-2xl border shadow-sm outline-none focus-visible:ring-[3px]",
        "transition-[translate,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        current && "border-primary",
      )}
    >
      {/* The universe's band colour, its drawing, its logo. */}
      <div className="bg-shell text-shell-foreground relative flex aspect-[16/10] items-center justify-center overflow-hidden">
        <span
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(closest-side_at_50%_58%,oklch(1_0_0/0.32),transparent)]"
        />
        <UniverseMotif
          universe={id}
          className="opacity-[0.17] transition-opacity duration-300 group-hover:opacity-30 motion-reduce:transition-none"
        />
        <UniverseLogo
          universe={id}
          className="relative size-[min(62%,7rem)] transition-transform duration-300 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
        {fresh && (
          <span className="bg-shell-foreground text-shell absolute top-2 left-2 rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase shadow-sm">
            {t("picker.new")}
          </span>
        )}
        {day?.done && (
          <span
            className="bg-correct text-feedback-foreground absolute top-2 right-2 flex size-6 items-center justify-center rounded-full shadow-sm"
            title={t("picker.allDone")}
          >
            <Check className="size-3.5" strokeWidth={3} aria-hidden />
            <span className="sr-only">{t("picker.allDone")}</span>
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-base leading-tight text-balance sm:text-lg">
            {name}
          </h2>
          {current && (
            <span className="text-primary shrink-0 text-[11px] font-medium tracking-wide uppercase">
              {t("picker.current")}
            </span>
          )}
        </div>
        {total != null && (
          <p
            className="text-muted-foreground text-xs tabular-nums"
            title={
              counts
                ? `${difficultyLabel(t, 1)} ${counts.easy} · ${difficultyLabel(t, 2)} ${counts.hard}`
                : undefined
            }
          >
            {t("ladder.characters", { count: total })}
          </p>
        )}
        {day && (
          <div className="mt-1.5 flex flex-col gap-1.5 border-t pt-2.5">
            <LevelRow level={1} progress={day.easy} />
            {day.showHard && <LevelRow level={2} progress={day.hard} />}
          </div>
        )}
      </div>
    </Link>
  );
}

/** "Easy ●●○○ 2/4": one dot per game, filled once it is over. */
function LevelRow({
  level,
  progress,
}: {
  level: Difficulty;
  progress: LevelDay;
}) {
  const { t } = useTranslation();
  const label = difficultyLabel(t, level);
  const done = progress.total > 0 && progress.over === progress.total;
  return (
    <div className="flex items-center gap-1.5 text-[11px] sm:gap-2">
      <span className="text-muted-foreground min-w-0 flex-1 truncate font-medium uppercase sm:tracking-wide">
        {label}
      </span>
      <span aria-hidden className="flex gap-1">
        {progress.games.map((status, game) => (
          <span
            key={game}
            className={cn(
              "size-1.5 rounded-full sm:size-2",
              status === "won" && "bg-primary",
              status === "lost" && "bg-muted-foreground/45",
              status === "playing" &&
                "ring-muted-foreground/45 ring-1 ring-inset",
            )}
          />
        ))}
      </span>
      <span
        aria-hidden
        className={cn(
          "flex w-9 shrink-0 items-center justify-end gap-0.5 font-semibold tabular-nums",
          done ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {done && <Check className="text-correct size-3" strokeWidth={3} />}
        {progress.over}/{progress.total}
      </span>
      <span className="sr-only">
        {t("picker.progress", {
          level: label,
          over: progress.over,
          total: progress.total,
        })}
      </span>
    </div>
  );
}
