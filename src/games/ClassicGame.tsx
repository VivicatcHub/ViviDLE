import * as React from "react";
import { useTranslation } from "react-i18next";
import { Grid3x3 } from "lucide-react";

import { CharacterSearch } from "@/components/CharacterSearch";
import { GameHeader } from "@/components/GameHeader";
import { GuessGrid, type GuessRow } from "@/components/GuessGrid";
import { HintPanel } from "@/components/HintPanel";
import { ResultPanel } from "@/components/ResultPanel";
import { Button } from "@/components/ui/button";
import { useDataset } from "@/data/DatasetProvider";
import { useDailyGame } from "@/hooks/useDailyGame";
import {
  difficultyLabel,
  gameDescription,
  gameShareLabel,
  gameTitle,
} from "@/i18n/labels";
import {
  compareAttribute,
  compareCharacter,
  resultsToEmoji,
  UNKNOWN,
  type CellResult,
} from "@/lib/compare";
import { pickHints } from "@/lib/hints";
import { SURPRISE_COLUMN, surpriseAttribute } from "@/lib/surprise";
import type { AttributeDef, Character, Difficulty } from "@/lib/types";

export function ClassicGame({ difficulty }: { difficulty: Difficulty }) {
  const { t } = useTranslation();
  const dataset = useDataset();
  const { config, attributeMap, localizeValue } = dataset;
  const settings = config.games.classic;

  const attributes = React.useMemo(
    () =>
      settings.attributes
        .map((key) => attributeMap[key])
        .filter((attribute): attribute is AttributeDef => Boolean(attribute)),
    [settings.attributes, attributeMap],
  );

  const game = useDailyGame("classic", difficulty);

  // Hard adds a Surprise column: one more field per row, never named.
  const surprise = difficulty === 2;
  const columns = React.useMemo<AttributeDef[]>(
    () =>
      surprise
        ? [
            ...attributes,
            { key: SURPRISE_COLUMN, label: t("play.surprise"), type: "text" },
          ]
        : attributes,
    [surprise, attributes, t],
  );

  const compareRow = React.useCallback(
    (character: Character): CellResult[] => {
      const results = compareCharacter(
        character,
        game.answer,
        attributes,
        localizeValue,
      );
      if (!surprise) return results;
      const field = surpriseAttribute(config, character, game.day);
      return [
        ...results,
        field
          ? compareAttribute(character, game.answer, field, localizeValue)
          : { state: "wrong", hint: undefined, display: UNKNOWN },
      ];
    },
    [surprise, config, game.answer, game.day, attributes, localizeValue],
  );

  const surpriseField = React.useCallback(
    (character: Character) =>
      surprise ? surpriseAttribute(config, character, game.day) : undefined,
    [surprise, config, game.day],
  );

  const hints = React.useMemo(
    () =>
      pickHints(
        game.answer,
        config,
        "classic",
        attributeMap,
        settings.attributes,
        localizeValue,
      ),
    [game.answer, config, attributeMap, settings.attributes, localizeValue],
  );

  const guessRows = React.useMemo<GuessRow[]>(
    () =>
      [...game.guesses].reverse().map((character) => ({
        character,
        results: compareRow(character),
        surprise: surpriseField(character),
      })),
    [game.guesses, compareRow, surpriseField],
  );

  const freeRow = React.useMemo<GuessRow | null>(() => {
    const character = game.previousAnswer;
    if (!character) return null;
    if (game.guesses.some((guess) => guess.id === character.id)) return null;
    return {
      character,
      results: compareRow(character),
      surprise: surpriseField(character),
      note: t("play.freeRow"),
    };
  }, [game.previousAnswer, game.guesses, compareRow, surpriseField, t]);

  const rows = React.useMemo<GuessRow[]>(
    () => (freeRow ? [...guessRows, freeRow] : guessRows),
    [guessRows, freeRow],
  );

  const pool = React.useMemo(
    () =>
      game.previousAnswer
        ? game.pool.filter(
            (character) => character.id !== game.previousAnswer?.id,
          )
        : game.pool,
    [game.pool, game.previousAnswer],
  );

  const shareText = React.useMemo(() => {
    const header = t("result.shareHeader", {
      universe: config.name,
      game: gameShareLabel(t, "classic", config),
      level: difficultyLabel(t, difficulty),
      day: game.day,
      score: game.guesses.length,
    });
    const board = [...guessRows]
      .reverse()
      .map((row) =>
        resultsToEmoji(
          row.results.filter((_, i) => columns[i].type !== "image"),
        ),
      )
      .join("\n");
    return `${header}\n${board}`;
  }, [
    t,
    config,
    difficulty,
    game.day,
    game.status,
    game.guesses.length,
    guessRows,
    columns,
  ]);

  return (
    <div className="flex flex-col gap-5">
      <GameHeader
        icon={<Grid3x3 className="size-5" />}
        title={gameTitle(t, "classic", config)}
        description={gameDescription(t, "classic", config)}
      />

      {game.status === "playing" ? (
        <div className="flex flex-col gap-2">
          <CharacterSearch
            characters={pool}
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
              {t("play.giveUp")}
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
          game={"classic"}
          day={game.day}
          difficulty={difficulty}
          shareText={shareText}
        />
      )}

      {game.status === "playing" && (
        <HintPanel key={game.answer.id} hints={hints} wrong={game.wrong} />
      )}

      {rows.length > 0 && (
        <GuessGrid
          attributes={columns}
          rows={rows}
          config={config}
          answer={game.answer}
          cumulative={difficulty === 2}
        />
      )}
    </div>
  );
}
