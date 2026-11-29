import * as React from "react";
import { Trans, useTranslation } from "react-i18next";
import { Grid3x3 } from "lucide-react";

import { CharacterSearch } from "@/components/CharacterSearch";
import { GameHeader } from "@/components/GameHeader";
import { GuessGrid, type GuessRow } from "@/components/GuessGrid";
import { ResultPanel } from "@/components/ResultPanel";
import { Button } from "@/components/ui/button";
import { useDataset } from "@/data/DatasetProvider";
import { useDailyGame } from "@/hooks/useDailyGame";
import { difficultyLabel, gameShareLabel } from "@/i18n/labels";
import { compareCharacter, resultsToEmoji } from "@/lib/compare";
import { characterName } from "@/lib/search";
import type { AttributeDef, Difficulty } from "@/lib/types";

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

  const guessRows = React.useMemo<GuessRow[]>(
    () =>
      [...game.guesses].reverse().map((character) => ({
        character,
        results: compareCharacter(
          character,
          game.answer,
          attributes,
          localizeValue,
        ),
      })),
    [game.guesses, game.answer, attributes, localizeValue],
  );

  const freeRow = React.useMemo<GuessRow | null>(() => {
    const character = game.previousAnswer;
    if (!character) return null;
    if (game.guesses.some((guess) => guess.id === character.id)) return null;
    return {
      character,
      results: compareCharacter(
        character,
        game.answer,
        attributes,
        localizeValue,
      ),
      note: t("play.freeRow"),
    };
  }, [
    game.previousAnswer,
    game.guesses,
    game.answer,
    attributes,
    localizeValue,
    t,
  ]);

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
      game: gameShareLabel(t, "classic"),
      level: difficultyLabel(t, difficulty),
      day: game.day,
      score: game.guesses.length,
    });
    const board = [...guessRows]
      .reverse()
      .map((row) =>
        resultsToEmoji(
          row.results.filter((_, i) => attributes[i].type !== "image"),
        ),
      )
      .join("\n");
    return `${header}\n${board}`;
  }, [
    t,
    config.name,
    difficulty,
    game.day,
    game.status,
    game.guesses.length,
    guessRows,
    attributes,
  ]);

  return (
    <div className="flex flex-col gap-5">
      <GameHeader
        icon={<Grid3x3 className="size-5" />}
        title={t("games.classic.title")}
        description={t("games.classic.description")}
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
          difficulty={difficulty}
          shareText={shareText}
        />
      )}

      {game.guesses.length === 0 && (
        <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
          {t("play.classicHint")}
          {freeRow && ` ${t("play.classicFreeHint")}`}
        </p>
      )}

      {rows.length > 0 && (
        <GuessGrid attributes={attributes} rows={rows} config={config} />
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
