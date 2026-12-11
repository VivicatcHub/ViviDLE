import * as React from "react";
import { useTranslation } from "react-i18next";
import { Check, Copy, Timer } from "lucide-react";
import { Link } from "react-router-dom";

import { CharacterAvatar } from "@/components/CharacterAvatar";
import { DayActions } from "@/components/DayActions";
import { SymbolList } from "@/components/SymbolList";
import { UniverseSeal } from "@/components/UniverseArt";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useDatasetId } from "@/data/DatasetProvider";
import { useCountdown } from "@/hooks/useCountdown";
import { useVivreCardOpen } from "@/hooks/useVivreCardOpen";
import type { GameStatus } from "@/hooks/useDailyGame";
import { cardWords, difficultyLabel } from "@/i18n/labels";
import { formatValue, UNKNOWN } from "@/lib/compare";
import { hasLevelChoice } from "@/lib/difficulty";
import { characterName } from "@/lib/search";
import type { Character, Dataset, Difficulty, GameId } from "@/lib/types";
import type { GameStats } from "@/lib/storage";

interface ResultPanelProps {
  status: GameStatus;
  answer: Character;
  dataset: Dataset;
  guessCount: number;
  stats: GameStats;
  game: GameId;
  day: number;
  difficulty: Difficulty;
  shareText: string;
}

export function ResultPanel({
  status,
  answer,
  dataset,
  guessCount,
  stats,
  game,
  day,
  difficulty,
  shareText,
}: ResultPanelProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = React.useState(false);
  const countdown = useCountdown();
  const datasetId = useDatasetId();
  // The Vivre Card stays shut until today's Easy puzzles are over.
  const { open: vivreCardOpen } = useVivreCardOpen(datasetId);

  if (status === "playing") return null;

  const won = status === "won";
  const highlight = dataset.config.vivreCard?.highlight ?? [];
  const level = difficultyLabel(t, difficulty);
  const single = !hasLevelChoice(dataset.config);

  const share = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked (insecure context) — the text is still on screen */
    }
  };

  return (
    <Card className="animate-pop-in overflow-hidden py-0">
      <CardContent className="flex flex-col gap-5 p-5 sm:p-6">
        {/* The answer, framed by the universe's power — the one signature
            move. Same slot, same size in every universe. */}
        <div className="flex items-center gap-4 sm:gap-6">
          <UniverseSeal universe={datasetId} won={won}>
            <CharacterAvatar
              src={answer[dataset.config.imageKey] as string}
              name={characterName(answer, dataset.config)}
              className="size-full rounded-none"
            />
          </UniverseSeal>
          <div className="min-w-0">
            {won && (
              <>
                <p className="font-display text-xl leading-tight sm:text-2xl">
                  {t("result.won")}
                </p>
                <p className="text-muted-foreground text-sm">
                  {t("result.solved", { count: guessCount })}
                </p>
              </>
            )}
            <p className="mt-3 text-base leading-snug font-semibold [overflow-wrap:anywhere]">
              {characterName(answer, dataset.config)}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {highlight.map((key) => {
                const attribute = dataset.attributeMap[key];
                if (!attribute) return null;
                const value = formatValue(
                  answer[key],
                  attribute,
                  dataset.localizeValue,
                );
                if (value === UNKNOWN) return null;
                return (
                  <Badge key={key} variant="secondary" className="font-normal">
                    {attribute.type === "symbols" ? (
                      <SymbolList
                        value={answer[key]}
                        attribute={attribute}
                        localize={dataset.localizeValue}
                        className="gap-1"
                        iconClassName="size-5"
                      />
                    ) : (
                      value
                    )}
                  </Badge>
                );
              })}
            </div>
          </div>
        </div>

        {/* Stats belong to this difficulty alone — the labels say so, or a
            streak carried on another level would look lost. A universe with
            a single level has nothing to tell apart. */}
        <dl className="grid gap-2 border-y py-3 sm:flex sm:flex-wrap sm:gap-x-6">
          <Stat
            label={
              single ? t("result.playedSingle") : t("result.played", { level })
            }
            value={stats.played}
          />
          <Stat
            label={
              single ? t("result.streakSingle") : t("result.streak", { level })
            }
            value={stats.streak}
          />
          <Stat label={t("common.bestStreak")} value={stats.bestStreak} />
        </dl>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={share} variant="outline">
            {copied ? (
              <Check className="size-4" />
            ) : (
              <Copy className="size-4" />
            )}
            {copied ? t("result.copied") : t("result.share")}
          </Button>
          {vivreCardOpen && (
            <Button asChild variant="outline">
              <Link to={`/${datasetId}/vivre-card?character=${answer.id}`}>
                {t("result.vivreCard", cardWords(t, dataset.config))}
              </Link>
            </Button>
          )}
          <span className="text-muted-foreground ml-auto inline-flex items-center gap-1.5 text-sm tabular-nums">
            <Timer className="size-4" />
            {countdown}
          </span>
        </div>

        <DayActions
          datasetId={datasetId}
          dataset={dataset}
          game={game}
          difficulty={difficulty}
          day={day}
        />
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="order-first text-lg leading-none font-bold tabular-nums">
        {value}
      </dd>
    </div>
  );
}
