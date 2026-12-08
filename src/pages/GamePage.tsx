import * as React from "react";
import { Trans, useTranslation } from "react-i18next";
import { NavLink, Navigate, useParams } from "react-router-dom";
import { Check, Lock, TriangleAlert } from "lucide-react";

import { DifficultyDots } from "@/components/DifficultyDots";
import { GameIcon } from "@/components/GameIcon";
import { useDataset, useDatasetId } from "@/data/DatasetProvider";
import { ClassicGame } from "@/games/ClassicGame";
import { ImageGame } from "@/games/ImageGame";
import { ValueGame } from "@/games/ValueGame";
import { usePuzzleDay } from "@/hooks/useDailyGame";
import { useVivreCardOpen } from "@/hooks/useVivreCardOpen";
import {
  useFinishedLevels,
  useUnlockedDifficulty,
} from "@/hooks/useUnlockedDifficulty";
import { difficultyBlurb, difficultyLabel, gameLabel } from "@/i18n/labels";
import {
  DEFAULT_DIFFICULTY,
  DIFFICULTIES,
  difficultyDef,
  difficultyFromSlug,
  levelCounts,
  universeLevels,
} from "@/lib/difficulty";
import { gameFromSlug, gameList } from "@/lib/games";
import {
  loadPreferredDifficulty,
  savePreferredDifficulty,
} from "@/lib/storage";
import type { Difficulty } from "@/lib/types";
import { cn } from "@/lib/utils";

export function GamePage() {
  const { t } = useTranslation();
  const { mode, difficulty: slug } = useParams();
  const datasetId = useDatasetId();
  const { characters, config } = useDataset();
  const day = usePuzzleDay();

  const difficulty = difficultyFromSlug(slug);
  // How many characters each level draws from: 0 for a level not played.
  const counts = React.useMemo(
    () => levelCounts(config, characters),
    [config, characters],
  );
  const games = gameList(config);
  const levels = universeLevels(config);
  const entry = gameFromSlug(config, mode);
  const unlocked = useUnlockedDifficulty(
    datasetId,
    entry?.id ?? games[0].id,
    day,
    counts,
  );
  const finished = useFinishedLevels(datasetId, entry?.id ?? games[0].id, day);
  // The level switch only appears once all of today's Easy puzzles are over:
  // before that there is nothing to switch to.
  const { open: easyDone } = useVivreCardOpen(datasetId);

  // Remembered so a bare game URL reopens at the same level — never a locked one.
  React.useEffect(() => {
    if (difficulty && difficulty <= unlocked)
      savePreferredDifficulty(difficulty);
  }, [difficulty, unlocked]);

  if (!entry)
    return <Navigate to={`/${datasetId}/game/${games[0].slug}`} replace />;

  const link = (level: Difficulty) =>
    `/${datasetId}/game/${entry.slug}/${difficultyDef(level).slug}`;

  if (!difficulty) {
    const preferred = loadPreferredDifficulty() ?? DEFAULT_DIFFICULTY;
    const landing = counts[preferred] > 0 ? preferred : DEFAULT_DIFFICULTY;
    return (
      <Navigate to={link(Math.min(landing, unlocked) as Difficulty)} replace />
    );
  }

  // A level this universe doesn't play: Hard, in an Easy-only one.
  if (!levels.includes(difficulty))
    return <Navigate to={link(levels[0])} replace />;
  if (difficulty > unlocked) return <Navigate to={link(unlocked)} replace />;

  const def = difficultyDef(difficulty);

  return (
    <div className="flex flex-col gap-6">
      <nav
        className="bg-card grid gap-1 rounded-xl border p-1 shadow-sm"
        style={{
          gridTemplateColumns: `repeat(${games.length}, minmax(0, 1fr))`,
        }}
        aria-label={t("games.aria")}
      >
        {games.map((candidate) => {
          return (
            <NavLink
              key={candidate.slug}
              to={`/${datasetId}/game/${candidate.slug}/${def.slug}`}
              // A narrow phone can cut the name; the game's heading spells it out.
              title={gameLabel(t, candidate.id, config)}
              className={({ isActive }) =>
                cn(
                  "flex items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-xs font-medium whitespace-nowrap transition-colors sm:px-3 sm:text-sm",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                )
              }
            >
              <GameIcon
                name={candidate.icon}
                className="hidden size-4 shrink-0 sm:block"
              />
              <span className="truncate">
                {gameLabel(t, candidate.id, config)}
              </span>
            </NavLink>
          );
        })}
      </nav>

      {/* A universe with a single level has nothing to switch between. */}
      {easyDone && levels.length > 1 && (
        <div className="flex flex-col gap-2">
          <nav className="grid grid-cols-2 gap-2" aria-label={t("ladder.aria")}>
            {DIFFICULTIES.filter((entry) => levels.includes(entry.level)).map(
              (level) => {
                const locked = level.level > unlocked;
                const empty = counts[level.level] === 0;
                const done = !locked && finished.includes(level.level);
                const label = difficultyLabel(t, level.level);
                const previous = locked
                  ? difficultyLabel(t, (level.level - 1) as Difficulty)
                  : "";
                const shell =
                  "flex flex-col items-center gap-0.5 rounded-xl border px-2 py-2 text-center shadow-sm transition-colors";
                const body = (
                  <>
                    {/* One state vocabulary, drawn the same in every universe:
                    dots = open, check = done today, lock = locked. */}
                    {locked ? (
                      <Lock className="size-3" />
                    ) : done ? (
                      <Check
                        className="size-3"
                        strokeWidth={3}
                        aria-label={t("ladder.done")}
                      />
                    ) : (
                      <DifficultyDots level={level.level} />
                    )}
                    <span className="text-sm font-semibold">{label}</span>
                    <span className="text-[11px] tabular-nums opacity-70">
                      {locked
                        ? t("ladder.locked", { label: previous })
                        : t("ladder.characters", {
                            count: counts[level.level],
                          })}
                    </span>
                  </>
                );

                return locked || empty ? (
                  <div
                    key={level.slug}
                    aria-disabled
                    title={
                      empty
                        ? t("ladder.emptyHint", { label })
                        : t("ladder.lockedHint", { previous, label })
                    }
                    className={cn(
                      shell,
                      "bg-muted text-muted-foreground cursor-not-allowed border-dashed shadow-none",
                    )}
                  >
                    {body}
                  </div>
                ) : (
                  <NavLink
                    key={level.slug}
                    to={link(level.level)}
                    title={difficultyBlurb(t, level.level)}
                    className={({ isActive }) =>
                      cn(
                        shell,
                        "bg-card",
                        isActive
                          ? "border-primary bg-[color-mix(in_oklab,var(--primary)_15%,var(--card))] text-foreground"
                          : "text-muted-foreground hover:bg-accent hover:text-foreground",
                      )
                    }
                  >
                    {body}
                  </NavLink>
                );
              },
            )}
          </nav>
        </div>
      )}

      {counts[difficulty] === 0 ? (
        <EmptyDifficulty label={difficultyLabel(t, difficulty)} />
      ) : (
        <>
          {/* Keyed by game, so two games of one kind never share state. */}
          {entry.kind === "classic" && (
            <ClassicGame key={entry.id} game={entry} difficulty={difficulty} />
          )}
          {entry.kind === "value" && (
            <ValueGame key={entry.id} game={entry} difficulty={difficulty} />
          )}
          {entry.kind === "image" && (
            <ImageGame key={entry.id} game={entry} difficulty={difficulty} />
          )}
        </>
      )}
    </div>
  );
}

function EmptyDifficulty({ label }: { label: string }) {
  return (
    <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-xl border border-dashed p-8 text-center text-sm">
      <TriangleAlert className="size-5" />
      <p>
        <Trans
          i18nKey="ladder.emptyLevel"
          values={{ label }}
          components={[<strong key="label" />]}
        />
      </p>
    </div>
  );
}
