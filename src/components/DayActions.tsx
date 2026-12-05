import * as React from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, Check, Share2 } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { useDayBoard } from "@/hooks/useDayBoard";
import { difficultyLabel, gameLabel } from "@/i18n/labels";
import {
  clearedLevels,
  dayScore,
  dayShareText,
  nextGame,
} from "@/lib/day";
import { difficultyCounts, difficultySlug } from "@/lib/difficulty";
import { gameDef } from "@/lib/games";
import type { Dataset, Difficulty, GameId } from "@/lib/types";
import { celebrationLeft } from "@/lib/victory";

interface DayActionsProps {
  datasetId: string;
  dataset: Dataset;
  game: GameId;
  difficulty: Difficulty;
  day: number;
}

/** Holds back until the confetti of a fresh win has finished falling. */
function useAfterCelebration(): boolean {
  const [ready, setReady] = React.useState(() => celebrationLeft() === 0);
  React.useEffect(() => {
    if (ready) return;
    const id = window.setTimeout(() => setReady(true), celebrationLeft());
    return () => window.clearTimeout(id);
  }, [ready]);
  return ready;
}

/** Phones get the system share sheet; elsewhere the message is copied. */
const prefersShareSheet = () =>
  typeof navigator.share === "function" &&
  window.matchMedia?.("(pointer: coarse)").matches === true;

/**
 * What comes after a finished puzzle: the next one still open today and, once
 * a level is cleared, the whole day in one message to share.
 */
export function DayActions({
  datasetId,
  dataset,
  game,
  difficulty,
  day,
}: DayActionsProps) {
  const { t } = useTranslation();
  const { search } = useLocation();
  const board = useDayBoard(datasetId, day);
  const ready = useAfterCelebration();
  const [copied, setCopied] = React.useState(false);

  const counts = React.useMemo(
    () => difficultyCounts(dataset.characters),
    [dataset.characters],
  );
  const next = nextGame(board, { game, difficulty }, counts);
  const levels = clearedLevels(board, difficulty, counts);

  if (!ready || (!next && !levels)) return null;

  const config = dataset.config;
  // `?date=` keeps a replayed day on that day from one game to the next.
  const nextLink = next
    ? `/${datasetId}/game/${gameDef(next.game).slug}/${difficultySlug(next.difficulty)}${search}`
    : null;

  const share = async () => {
    if (!levels) return;
    const score = dayScore(board, levels);
    const scope = levels.map((level) => difficultyLabel(t, level)).join(" + ");
    const url = new URL(
      `${import.meta.env.BASE_URL}${datasetId}`,
      window.location.origin,
    ).href;
    const text = dayShareText(board, levels, {
      header: t("day.shareHeader", {
        universe: config.name,
        day,
        scope,
        won: score.won,
        total: score.total,
      }),
      levelLabel: (level) => difficultyLabel(t, level),
      gameLabel: (id) => gameLabel(t, id, config),
      gaveUp: t("day.gaveUp"),
      url,
    });

    if (prefersShareSheet()) {
      try {
        await navigator.share({ text });
        return;
      } catch (cause) {
        // Closing the sheet is a choice, not a failure.
        if ((cause as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked (insecure context) — nothing more to offer */
    }
  };

  const total = levels ? dayScore(board, levels).total : 0;

  return (
    <div className="animate-pop-in flex flex-col gap-2 border-t pt-4 sm:flex-row sm:flex-wrap">
      {next && nextLink && (
        <Button asChild size="lg" className="sm:flex-1">
          <Link to={nextLink}>
            {next.difficulty === difficulty
              ? t("day.next", { game: gameLabel(t, next.game, config) })
              : t("day.nextLevel", {
                  game: gameLabel(t, next.game, config),
                  level: difficultyLabel(t, next.difficulty),
                })}
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      )}
      {levels && (
        <Button
          onClick={share}
          size="lg"
          variant={next ? "outline" : "default"}
          className="sm:flex-1"
        >
          {copied ? (
            <Check className="size-4" />
          ) : (
            <Share2 className="size-4" />
          )}
          {copied ? t("result.copied") : t("day.share", { total })}
        </Button>
      )}
    </div>
  );
}
