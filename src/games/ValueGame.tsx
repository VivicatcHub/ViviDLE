import * as React from "react";
import { useTranslation } from "react-i18next";
import { Quote } from "lucide-react";

import { CharacterSearch } from "@/components/CharacterSearch";
import { GameHeader } from "@/components/GameHeader";
import { GuessList } from "@/components/GuessList";
import { HintPanel } from "@/components/HintPanel";
import { ResultPanel } from "@/components/ResultPanel";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useDataset } from "@/data/DatasetProvider";
import { useDailyGame, usePuzzleDay } from "@/hooks/useDailyGame";
import {
  difficultyLabel,
  gameDescription,
  gameShareLabel,
  gameTitle,
} from "@/i18n/labels";
import {
  compareAttribute,
  formatValue,
  UNKNOWN,
} from "@/lib/compare";
import { valueAttributeKey } from "@/lib/answers";
import { pickHints } from "@/lib/hints";
import type { Character, Difficulty } from "@/lib/types";

export function ValueGame({ difficulty }: { difficulty: Difficulty }) {
  const { t: translate } = useTranslation();
  const dataset = useDataset();
  const { config, attributeMap, localizeValue } = dataset;
  const day = usePuzzleDay();

  // Reveal a field the answer can actually fill — the same pick that decides
  // which characters this game draws from today.
  const attribute = React.useMemo(() => {
    const key = valueAttributeKey(config, dataset.characters, difficulty, day);
    return key ? attributeMap[key] : undefined;
  }, [config, dataset.characters, difficulty, day, attributeMap]);

  // Two characters can share the clue (Ace and Sabo both ate the Mera Mera no
  // Mi); either one is a right answer.
  const matches = React.useCallback(
    (guess: Character, answer: Character) =>
      !!attribute &&
      compareAttribute(guess, answer, attribute).state === "correct",
    [attribute],
  );

  const game = useDailyGame("value", difficulty, matches);
  const shown = game.solvedBy ?? game.answer;

  const clue = attribute
    ? formatValue(game.answer[attribute.key], attribute, localizeValue)
    : UNKNOWN;
  const quoted = attribute?.key === "quote";

  const hints = React.useMemo(
    () =>
      pickHints(
        game.answer,
        config,
        "value",
        attributeMap,
        attribute ? [attribute.key] : [],
        localizeValue,
      ),
    [game.answer, config, attributeMap, attribute, localizeValue],
  );

  const shareText = React.useMemo(() => {
    const squares = game.guesses
      .map((c) => (c.id === shown.id ? "🟩" : "🟥"))
      .join("");
    const header = translate("result.shareHeader", {
      universe: config.name,
      game: gameShareLabel(translate, "value", config),
      level: difficultyLabel(translate, difficulty),
      day: game.day,
      score: game.guesses.length,
    });
    return `${header}\n${squares}`;
  }, [
    translate,
    config,
    difficulty,
    game.day,
    game.status,
    game.guesses,
    shown.id,
  ]);

  return (
    <div className="flex flex-col gap-5">
      <GameHeader
        icon={<Quote className="size-5" />}
        title={gameTitle(translate, "value", config)}
        description={gameDescription(translate, "value", config)}
      />

      <Card className="from-primary/12 border-primary/25 bg-gradient-to-br to-transparent py-0">
        <CardContent className="flex flex-col items-center gap-2 px-5 py-7 text-center">
          <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
            {attribute?.label ?? translate("play.clue")}
          </p>
          <p className="font-display text-2xl leading-snug text-balance sm:text-3xl">
            {quoted ? `“${clue}”` : clue}
          </p>
        </CardContent>
      </Card>

      {game.status === "playing" && (
        <HintPanel key={game.answer.id} hints={hints} wrong={game.wrong} />
      )}

      {game.status === "playing" ? (
        <div className="flex flex-col gap-2">
          <CharacterSearch
            characters={game.pool}
            config={config}
            onGuess={game.guess}
          />
          {game.guesses.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="self-start"
              onClick={game.giveUp}
            >
              {translate("play.giveUp")}
            </Button>
          )}
        </div>
      ) : (
        <ResultPanel
          status={game.status}
          answer={shown}
          dataset={dataset}
          guessCount={game.guesses.length}
          stats={game.stats}
          game={"value"}
          day={game.day}
          difficulty={difficulty}
          shareText={shareText}
        />
      )}

      <GuessList guesses={game.guesses} answer={shown} config={config} />
    </div>
  );
}
