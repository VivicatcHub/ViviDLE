import * as React from "react";
import { Trans, useTranslation } from "react-i18next";
import { Quote } from "lucide-react";

import { CharacterSearch } from "@/components/CharacterSearch";
import { GameHeader } from "@/components/GameHeader";
import { GuessList } from "@/components/GuessList";
import { ResultPanel } from "@/components/ResultPanel";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useDataset } from "@/data/DatasetProvider";
import { useDailyGame, usePuzzleDay } from "@/hooks/useDailyGame";
import { difficultyLabel, gameShareLabel } from "@/i18n/labels";
import { formatValue, hasValue, UNKNOWN } from "@/lib/compare";
import { dailyPick } from "@/lib/daily";
import { charactersAt } from "@/lib/difficulty";
import { characterName } from "@/lib/search";
import type { Character, Difficulty } from "@/lib/types";

export function ValueGame({ difficulty }: { difficulty: Difficulty }) {
  const { t: translate } = useTranslation();
  const dataset = useDataset();
  const { config, attributeMap, localizeValue } = dataset;
  const settings = config.games.value;
  const day = usePuzzleDay();

  // Reveal a field the answer can actually fill. Prefer the fields some
  // character at this difficulty carries, so an all-empty field never gets
  // picked and leaves nothing to draw the answer from.
  const attribute = React.useMemo(() => {
    const roster = charactersAt(dataset.characters, difficulty);
    const stocked = settings.attributes.filter(
      (key) => attributeMap[key] && roster.some((c) => hasValue(c[key])),
    );
    const keys = stocked.length
      ? stocked
      : settings.attributes.filter((key) => attributeMap[key]);
    return attributeMap[dailyPick(`${config.id}:value-attribute`, keys, day)];
  }, [
    settings.attributes,
    attributeMap,
    config.id,
    day,
    dataset.characters,
    difficulty,
  ]);

  // Only characters carrying today's field can be the answer or a fair guess.
  const eligible = React.useCallback(
    (character: Character) => hasValue(character[attribute.key]),
    [attribute.key],
  );

  const game = useDailyGame("value", difficulty, eligible);

  const clue = attribute
    ? formatValue(game.answer[attribute.key], attribute, localizeValue)
    : UNKNOWN;

  const shareText = React.useMemo(() => {
    const squares = game.guesses
      .map((c) => (c.id === game.answer.id ? "🟩" : "🟥"))
      .join("");
    const header = translate("result.shareHeader", {
      universe: config.name,
      game: attribute?.label ?? gameShareLabel(translate, "value"),
      level: difficultyLabel(translate, difficulty),
      day: game.day,
      score: game.guesses.length,
    });
    return `${header}\n${squares}`;
  }, [
    translate,
    config.name,
    attribute,
    difficulty,
    game.day,
    game.status,
    game.guesses,
    game.answer.id,
  ]);

  return (
    <div className="flex flex-col gap-5">
      <GameHeader
        icon={<Quote className="size-5" />}
        title={translate("games.value.title")}
        description={translate("games.value.description", {
          attribute:
            attribute?.label.toLowerCase() ??
            translate("play.clue").toLowerCase(),
        })}
      />

      <Card className="from-primary/12 border-primary/25 bg-gradient-to-br to-transparent py-0">
        <CardContent className="flex flex-col items-center px-5 py-8 text-center">
          <p className="font-display text-2xl leading-snug text-balance sm:text-3xl">
            “{clue}”
          </p>
        </CardContent>
      </Card>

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
          answer={game.answer}
          dataset={dataset}
          guessCount={game.guesses.length}
          stats={game.stats}
          difficulty={difficulty}
          shareText={shareText}
        />
      )}

      {game.guesses.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
          {translate("play.valueHint")}
        </p>
      ) : (
        <GuessList
          guesses={game.guesses}
          answer={game.answer}
          config={config}
          valueFor={
            attribute
              ? (character) =>
                  formatValue(
                    character[attribute.key],
                    attribute,
                    localizeValue,
                  )
              : undefined
          }
        />
      )}

      {game.status !== "playing" && (
        <p className="text-muted-foreground text-center text-sm">
          <Trans
            i18nKey="play.answerWas"
            values={{ name: characterName(game.answer, config) }}
            components={[<strong key="name" />]}
          />
        </p>
      )}
    </div>
  );
}
