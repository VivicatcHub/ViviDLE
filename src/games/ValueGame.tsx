import * as React from "react";
import { useTranslation } from "react-i18next";

import { CharacterSearch } from "@/components/CharacterSearch";
import { GameHeader } from "@/components/GameHeader";
import { GameIcon } from "@/components/GameIcon";
import { GuessList } from "@/components/GuessList";
import { HintPanel } from "@/components/HintPanel";
import { ResultPanel } from "@/components/ResultPanel";
import { ValueClueCard } from "@/components/ValueClue";
import { Button } from "@/components/ui/button";
import { useDataset } from "@/data/DatasetProvider";
import { useDailyGame, usePuzzleDay } from "@/hooks/useDailyGame";
import { gameDescription, gameShareHeader, gameTitle } from "@/i18n/labels";
import { valueAttributeKey } from "@/lib/answers";
import { clueAccepts, clueStyle, writeClue } from "@/lib/clues";
import type { GameDef } from "@/lib/games";
import { pickHints } from "@/lib/hints";
import type { Character, Difficulty } from "@/lib/types";

/**
 * A value game: one clue about the answer — a quote, a fruit, a technique —
 * and the player names who it belongs to. What the clue says and how it reads
 * is `lib/clues.ts`'s business; this is the game around it.
 */
export function ValueGame({
  game: def,
  difficulty,
}: {
  game: GameDef;
  difficulty: Difficulty;
}) {
  const { t: translate, i18n } = useTranslation();
  const dataset = useDataset();
  const { config, attributeMap, localizeValue } = dataset;
  const day = usePuzzleDay();

  // Reveal a field the answer can actually fill — the same pick that decides
  // which characters this game draws from today.
  const attribute = React.useMemo(() => {
    const key = valueAttributeKey(
      config,
      dataset.characters,
      def.id,
      difficulty,
      day,
    );
    return key ? attributeMap[key] : undefined;
  }, [config, dataset.characters, def.id, difficulty, day, attributeMap]);

  // Two characters can share the clue (Ace and Sabo both ate the Mera Mera no
  // Mi); either one is a right answer.
  const matches = React.useCallback(
    (guess: Character, answer: Character) =>
      clueAccepts(def, guess, answer, attribute),
    [def, attribute],
  );

  const game = useDailyGame(def.id, difficulty, matches);
  const shown = game.solvedBy ?? game.answer;

  const clue = writeClue({
    answer: game.answer,
    config,
    attribute,
    game: def,
    localize: localizeValue,
    language: i18n.language,
  });

  const hints = React.useMemo(
    () =>
      pickHints(
        game.answer,
        config,
        def.id,
        attributeMap,
        attribute ? [attribute.key] : [],
        localizeValue,
        attribute?.key,
      ),
    [game.answer, config, def.id, attributeMap, attribute, localizeValue],
  );

  const shareText = React.useMemo(() => {
    const squares = game.guesses
      .map((c) => (c.id === shown.id ? "🟩" : "🟥"))
      .join("");
    const header = gameShareHeader(
      translate,
      config,
      def.id,
      difficulty,
      game.day,
      game.guesses.length,
    );
    return `${header}\n${squares}`;
  }, [
    translate,
    config,
    def.id,
    difficulty,
    game.day,
    game.status,
    game.guesses,
    shown.id,
  ]);

  return (
    <div className="flex flex-col gap-5">
      <GameHeader
        icon={<GameIcon name={def.icon} className="size-5" />}
        title={gameTitle(translate, def.id, config)}
        description={gameDescription(translate, def.id, config)}
      />

      <ValueClueCard clue={clue} />

      {game.status === "playing" && (
        <HintPanel key={game.answer.id} hints={hints} wrong={game.wrong} />
      )}

      {game.status === "playing" ? (
        <div className="flex flex-col gap-2">
          <CharacterSearch
            characters={game.pool}
            config={config}
            onGuess={game.guess}
            nameOnly={clueStyle(def).nameOnly}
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
          game={def.id}
          day={game.day}
          difficulty={difficulty}
          shareText={shareText}
        />
      )}

      <GuessList guesses={game.guesses} answer={shown} config={config} />
    </div>
  );
}
