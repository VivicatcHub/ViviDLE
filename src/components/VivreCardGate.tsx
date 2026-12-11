import * as React from "react";
import { useTranslation } from "react-i18next";
import { Check, Lock } from "lucide-react";
import { Link } from "react-router-dom";

import { Card, CardContent } from "@/components/ui/card";
import { useDataset, useDatasetId } from "@/data/DatasetProvider";
import { useVivreCardOpen } from "@/hooks/useVivreCardOpen";
import {
  cardGender,
  cardWords,
  difficultyLabel,
  gameLabel,
} from "@/i18n/labels";
import { isOver } from "@/lib/day";
import { difficultySlug, hasLevelChoice } from "@/lib/difficulty";
import { gameList } from "@/lib/games";
import { cn } from "@/lib/utils";

/**
 * Shows its children once today's Easy puzzles are over; until then, what is
 * left to play. The cast in one place would give the day's answers away.
 */
export function VivreCardGate({ children }: { children: React.ReactNode }) {
  const datasetId = useDatasetId();
  const { open } = useVivreCardOpen(datasetId);
  return open ? <>{children}</> : <VivreCardLocked />;
}

function VivreCardLocked() {
  const { t } = useTranslation();
  const datasetId = useDatasetId();
  const { config } = useDataset();
  const { board } = useVivreCardOpen(datasetId);
  const easy = difficultyLabel(t, 1);
  const games = gameList(config);
  const card = cardWords(t, config);
  const context = cardGender(config);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-start gap-3">
        <div className="bg-primary/15 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
          <Lock className="size-5" />
        </div>
        <div>
          <h1 className="font-display text-xl leading-tight sm:text-2xl">
            {t("vivreCard.locked.title", { ...card, context })}
          </h1>
          <p className="text-muted-foreground mt-0.5 max-w-prose text-sm">
            {hasLevelChoice(config)
              ? t("vivreCard.locked.body", {
                  ...card,
                  context,
                  total: games.length,
                  level: easy,
                })
              : t("vivreCard.locked.bodySingle", {
                  ...card,
                  context,
                  total: games.length,
                })}
          </p>
        </div>
      </header>

      <Card className="py-0">
        <CardContent className="p-2">
          <ul className="flex flex-col">
            {games.map((entry) => {
              const done = isOver(board[1][entry.id]);
              const label = gameLabel(t, entry.id, config);
              const body = (
                <>
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full border",
                      done
                        ? "bg-correct text-feedback-foreground border-transparent"
                        : "border-dashed",
                    )}
                  >
                    {done && <Check className="size-3.5" strokeWidth={3} />}
                  </span>
                  <span className="font-medium">{label}</span>
                  <span className="text-muted-foreground ml-auto text-xs">
                    {done
                      ? t("vivreCard.locked.done")
                      : t("vivreCard.locked.play")}
                  </span>
                </>
              );
              const row =
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm";
              return (
                <li key={entry.id}>
                  {done ? (
                    <div className={row}>{body}</div>
                  ) : (
                    <Link
                      to={`/${datasetId}/game/${entry.slug}/${difficultySlug(1)}`}
                      className={cn(row, "hover:bg-accent transition-colors")}
                    >
                      {body}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
