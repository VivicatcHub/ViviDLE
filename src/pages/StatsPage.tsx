import * as React from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import {
  BarChart3,
  CalendarDays,
  Flame,
  Hash,
  Target,
  Trophy,
} from "lucide-react";

import { ActivityHeatmap } from "@/components/ActivityHeatmap";
import { GuessDistribution } from "@/components/GuessDistribution";
import { Button } from "@/components/ui/button";
import { useDataset, useDatasetId } from "@/data/DatasetProvider";
import { usePuzzleDay } from "@/hooks/useDailyGame";
import { useStatsCells } from "@/hooks/useStatsCells";
import { difficultyLabel, gameLabel } from "@/i18n/labels";
import { formatDayNumber } from "@/lib/daily";
import {
  DIFFICULTIES,
  difficultyFromSlug,
  universeLevels,
} from "@/lib/difficulty";
import { gameFromSlug, gameList } from "@/lib/games";
import {
  activityByDay,
  historySpan,
  totalsFor,
  type StatsCell,
  type Totals,
} from "@/lib/stats";
import type { Difficulty, GameId } from "@/lib/types";
import { cn } from "@/lib/utils";

export function StatsPage() {
  const { t: translate, i18n } = useTranslation();
  const dataset = useDataset();
  const datasetId = useDatasetId();
  const today = usePuzzleDay();
  const cells = useStatsCells(datasetId);
  const [params, setParams] = useSearchParams();

  const games = gameList(dataset.config);
  const levels = universeLevels(dataset.config);
  const single = levels.length === 1;
  const game =
    gameFromSlug(dataset.config, params.get("mode") ?? undefined)?.id ?? null;
  const asked = difficultyFromSlug(params.get("level") ?? undefined);
  // A level the universe doesn't play (Hard, in an Easy-only one) scopes nothing.
  const level = asked && levels.includes(asked) && !single ? asked : null;

  const setScope = (nextGame: GameId | null, nextLevel: Difficulty | null) => {
    const next = new URLSearchParams(params);
    const gameSlug =
      nextGame && games.find((entry) => entry.id === nextGame)?.slug;
    const levelSlug =
      nextLevel &&
      DIFFICULTIES.find((entry) => entry.level === nextLevel)?.slug;
    if (gameSlug) next.set("mode", gameSlug);
    else next.delete("mode");
    if (levelSlug) next.set("level", levelSlug);
    else next.delete("level");
    setParams(next, { replace: true });
  };

  const scoped = React.useMemo(
    () =>
      cells.filter(
        (cell) =>
          (!game || cell.game === game) &&
          (!level || cell.difficulty === level),
      ),
    [cells, game, level],
  );

  const totals = React.useMemo(() => totalsFor(scoped, today), [scoped, today]);
  const everything = React.useMemo(
    () => totalsFor(cells, today),
    [cells, today],
  );
  const activity = React.useMemo(() => activityByDay(scoped), [scoped]);
  const span = React.useMemo(() => historySpan(activity), [activity]);

  const scopeLabel = [
    game ? gameLabel(translate, game, dataset.config) : null,
    level ? difficultyLabel(translate, level) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const decimal = (value: number, digits = 2) =>
    value.toLocaleString(i18n.language, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });

  return (
    <div className="flex flex-col gap-8">
      <header className="flex items-start gap-3">
        <div className="bg-primary/15 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
          <BarChart3 className="size-5" />
        </div>
        <div>
          <h1 className="font-display text-xl leading-tight sm:text-2xl">
            {translate("stats.title")}
          </h1>
          <p className="text-muted-foreground mt-0.5 text-sm">
            {everything.played === 0
              ? translate("stats.empty", { universe: dataset.config.name })
              : translate("stats.subtitle", {
                  count: everything.played,
                  universe: dataset.config.name,
                })}
          </p>
        </div>
      </header>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <ChipRow label={translate("common.game")}>
            <Chip active={!game} onClick={() => setScope(null, level)}>
              {translate("common.all")}
            </Chip>
            {games.map((entry) => (
              <Chip
                key={entry.id}
                active={game === entry.id}
                onClick={() => setScope(entry.id, level)}
              >
                {gameLabel(translate, entry.id, dataset.config)}
              </Chip>
            ))}
          </ChipRow>
          {/* One level: nothing to slice by. */}
          {!single && (
            <ChipRow label={translate("common.level")}>
              <Chip active={!level} onClick={() => setScope(game, null)}>
                {translate("common.all")}
              </Chip>
              {DIFFICULTIES.filter((entry) => levels.includes(entry.level)).map(
                (entry) => (
                  <Chip
                    key={entry.slug}
                    active={level === entry.level}
                    onClick={() => setScope(game, entry.level)}
                  >
                    {difficultyLabel(translate, entry.level)}
                  </Chip>
                ),
              )}
            </ChipRow>
          )}
        </div>

        <Headline totals={totals} scopeLabel={scopeLabel} />
      </section>

      <Panel
        icon={Hash}
        title={translate("stats.distribution")}
        caption={
          totals.averageGuesses
            ? translate("stats.distributionCaption", {
                average: decimal(totals.averageGuesses),
              }) +
              (totals.perfect > 0
                ? translate("stats.distributionPerfect", {
                    count: totals.perfect,
                  })
                : "")
            : translate("stats.distributionEmptyCaption")
        }
      >
        <GuessDistribution
          buckets={totals.distribution}
          losses={totals.losses}
          highlight={
            totals.distribution.reduce(
              (best, bucket) =>
                bucket.count > (best?.count ?? 0) ? bucket : best,
              totals.distribution[0],
            )?.guesses
          }
        />
      </Panel>

      <Panel
        icon={CalendarDays}
        title={translate("stats.activity")}
        caption={
          span.daysPlayed > 0
            ? translate("stats.activityCaption", {
                days: span.daysPlayed,
                run: span.longestRun,
                date: formatDayNumber(
                  span.firstDay ?? today,
                  undefined,
                  i18n.language,
                ),
              })
            : translate("stats.activityEmptyCaption")
        }
      >
        <ActivityHeatmap days={activity} today={today} />
        <p className="text-muted-foreground text-[11px]">
          {translate("stats.activityNote")}
        </p>
      </Panel>

      <Panel
        icon={Target}
        title={translate("stats.matrix")}
        caption={translate("stats.matrixCaption")}
      >
        <Matrix
          cells={cells}
          today={today}
          game={game}
          level={level}
          onPick={setScope}
        />
      </Panel>

      <Panel
        icon={Trophy}
        title={translate("stats.records")}
        caption={scopeLabel || translate("stats.allScopes")}
      >
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Fact label={translate("common.finished")} value={totals.played} />
          <Fact label={translate("stats.won")} value={totals.wins} />
          <Fact label={translate("stats.givenUp")} value={totals.losses} />
          <Fact
            label={translate("stats.guessesSpent")}
            value={totals.guessesSpent}
          />
          <Fact label={translate("stats.perfect")} value={totals.perfect} />
          <Fact
            label={translate("stats.fastest")}
            value={totals.fastest ?? "—"}
            unit={translate("stats.guessesUnit")}
          />
          <Fact
            label={translate("stats.slowest")}
            value={totals.slowest ?? "—"}
            unit={translate("stats.guessesUnit")}
          />
          <Fact
            label={translate("common.bestStreak")}
            value={totals.bestStreak}
          />
        </dl>
      </Panel>
    </div>
  );
}

function Headline({
  totals,
  scopeLabel,
}: {
  totals: Totals;
  scopeLabel: string;
}) {
  const { t: translate, i18n } = useTranslation();
  const datasetId = useDatasetId();

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="bg-card flex flex-col justify-center gap-3 rounded-xl border p-4 shadow-sm sm:col-span-1">
        <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
          {scopeLabel
            ? translate("stats.winRateScoped", { scope: scopeLabel })
            : translate("stats.winRate")}
        </p>
        <p className="text-5xl leading-none font-bold tabular-nums [font-stretch:110%]">
          {totals.winRate === null
            ? "—"
            : `${Math.round(totals.winRate * 100)}%`}
        </p>
        <span className="bg-primary/15 h-2 overflow-hidden rounded-[4px]">
          <span
            className="bg-primary block h-full rounded-[4px] transition-[width] duration-500"
            style={{ width: `${(totals.winRate ?? 0) * 100}%` }}
          />
        </span>
        <p className="text-muted-foreground text-xs">
          {totals.played === 0 ? (
            <Button asChild variant="link" className="h-auto p-0 text-xs">
              <Link to={`/${datasetId}/game/classic`}>
                {translate("stats.playOne")}
              </Link>
            </Button>
          ) : (
            translate("stats.wonOf", {
              wins: totals.wins,
              played: totals.played,
            })
          )}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:col-span-2">
        <Tile
          icon={Flame}
          label={translate("stats.currentStreak")}
          value={totals.currentStreak}
          hint={translate("stats.currentStreakHint")}
        />
        <Tile
          icon={Trophy}
          label={translate("common.bestStreak")}
          value={totals.bestStreak}
        />
        <Tile
          icon={BarChart3}
          label={translate("common.finished")}
          value={totals.played}
        />
        <Tile
          icon={Target}
          label={translate("stats.averageGuesses")}
          value={
            totals.averageGuesses === null
              ? "—"
              : totals.averageGuesses.toLocaleString(i18n.language, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })
          }
        />
      </div>
    </div>
  );
}

function Matrix({
  cells,
  today,
  game,
  level,
  onPick,
}: {
  cells: StatsCell[];
  today: number;
  game: GameId | null;
  level: Difficulty | null;
  onPick: (game: GameId | null, level: Difficulty | null) => void;
}) {
  const { t: translate } = useTranslation();
  const { config } = useDataset();
  const find = (id: GameId, difficulty: Difficulty) =>
    cells.find((cell) => cell.game === id && cell.difficulty === difficulty);
  const levels = universeLevels(config);
  const columns = DIFFICULTIES.filter((entry) => levels.includes(entry.level));

  return (
    <div className="scrollbar-thin -mx-1 overflow-x-auto px-1">
      <table
        className={cn(
          "w-full border-separate border-spacing-1 text-sm",
          columns.length > 1 && "min-w-[26rem]",
        )}
      >
        <thead>
          <tr>
            <th className="w-24" />
            {columns.map((entry) => (
              <th key={entry.slug} scope="col" className="p-0">
                <button
                  type="button"
                  onClick={() =>
                    onPick(game, level === entry.level ? null : entry.level)
                  }
                  className={cn(
                    "hover:bg-accent w-full rounded-lg px-2 py-1 text-xs font-medium transition-colors",
                    level === entry.level
                      ? "text-primary"
                      : "text-muted-foreground",
                  )}
                >
                  {difficultyLabel(translate, entry.level)}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {gameList(config).map((entry) => (
            <tr key={entry.id}>
              <th scope="row" className="p-0">
                <button
                  type="button"
                  onClick={() =>
                    onPick(game === entry.id ? null : entry.id, level)
                  }
                  className={cn(
                    "hover:bg-accent w-full rounded-lg px-2 py-1 text-left text-xs font-medium transition-colors",
                    game === entry.id
                      ? "text-primary"
                      : "text-muted-foreground",
                  )}
                >
                  {gameLabel(translate, entry.id, config)}
                </button>
              </th>
              {columns.map((difficulty) => {
                const cell = find(entry.id, difficulty.level);
                const totals = totalsFor(cell ? [cell] : [], today);
                const selected =
                  game === entry.id && level === difficulty.level;
                return (
                  <td key={difficulty.slug} className="p-0">
                    <button
                      type="button"
                      onClick={() =>
                        onPick(
                          selected ? null : entry.id,
                          selected ? null : difficulty.level,
                        )
                      }
                      title={translate("stats.matrixCell", {
                        game: gameLabel(translate, entry.id, config),
                        level: difficultyLabel(translate, difficulty.level),
                        wins: totals.wins,
                        played: totals.played,
                      })}
                      className={cn(
                        "flex w-full flex-col items-center gap-0.5 rounded-lg border px-2 py-2 transition-all hover:-translate-y-0.5",
                        totals.played === 0 && "border-dashed",
                        selected ? "border-primary/60" : "border-transparent",
                      )}
                      style={{
                        backgroundColor:
                          totals.winRate === null
                            ? undefined
                            : `color-mix(in oklab, var(--primary) ${Math.round(
                                12 + totals.winRate * 58,
                              )}%, transparent)`,
                      }}
                    >
                      <span className="text-sm font-semibold tabular-nums">
                        {totals.winRate === null
                          ? "—"
                          : `${Math.round(totals.winRate * 100)}%`}
                      </span>
                      <span className="text-muted-foreground text-[10px] tabular-nums">
                        {totals.played === 0
                          ? translate("stats.unplayed")
                          : translate("stats.playedCount", {
                              count: totals.played,
                            })}
                      </span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Panel({
  icon: Icon,
  title,
  caption,
  children,
}: {
  icon: React.ElementType;
  title: string;
  caption?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline gap-2">
        <Icon className="text-muted-foreground size-4 shrink-0 self-center" />
        <h2 className="font-display text-base leading-tight">{title}</h2>
      </div>
      {caption && (
        <p className="text-muted-foreground -mt-2 text-xs">{caption}</p>
      )}
      {children}
    </section>
  );
}

function Tile({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
  hint?: string;
}) {
  return (
    <div
      title={hint}
      className="bg-card flex flex-col justify-center gap-1 rounded-xl border p-3 shadow-sm"
    >
      <p className="text-muted-foreground flex items-center gap-1.5 text-[11px] font-medium tracking-wide uppercase">
        <Icon className="size-3.5" />
        {label}
      </p>
      <p className="text-2xl leading-none font-bold tabular-nums [font-stretch:110%]">{value}</p>
    </div>
  );
}

function Fact({
  label,
  value,
  unit,
}: {
  label: string;
  value: React.ReactNode;
  unit?: string;
}) {
  return (
    <div className="bg-muted/40 rounded-lg border p-2.5">
      <dt className="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">
        {label}
      </dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums">
        {value}
        {unit && (
          <span className="text-muted-foreground ml-1 text-[11px] font-normal">
            {unit}
          </span>
        )}
      </dd>
    </div>
  );
}

function ChipRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-muted-foreground w-12 shrink-0 text-xs font-medium tracking-wide uppercase">
        {label}
      </span>
      {children}
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
        active
          ? "bg-primary text-primary-foreground border-transparent"
          : "bg-card hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}
