import * as React from "react";
import { useSearchParams } from "react-router-dom";

import { useDatasetContext } from "@/data/DatasetProvider";
import { dailyIndex, dayNumberFor, dayNumberFromISO } from "@/lib/daily";
import { charactersAt } from "@/lib/difficulty";
import {
  loadProgress,
  loadStats,
  markCharacterFound,
  recordResult,
  saveProgress,
  type GameStats,
} from "@/lib/storage";
import type { Character, Difficulty, GameId } from "@/lib/types";
import { celebrateVictory } from "@/lib/victory";

export type GameStatus = "playing" | "won" | "lost";

export interface DailyGame {
  day: number;
  difficulty: Difficulty;
  answer: Character;
  /** The guess that won — the answer itself, or a twin `matches` accepted. */
  solvedBy: Character | undefined;
  /** Guesses that missed. */
  wrong: number;
  previousAnswer: Character | undefined;
  guesses: Character[];
  status: GameStatus;
  pool: Character[];
  stats: GameStats;
  guess: (character: Character) => void;
  giveUp: () => void;
}

export function usePuzzleDay(): number {
  const [params] = useSearchParams();
  const override = params.get("date");
  return React.useMemo(() => {
    const parsed = override ? dayNumberFromISO(override) : null;
    return parsed ?? dayNumberFor();
  }, [override]);
}

export function useDailyGame(
  gameId: GameId,
  difficulty: Difficulty,
  eligible?: (character: Character) => boolean,
  /**
   * Also counts a guess as right when it is not the answer but cannot be told
   * apart from it — two characters who ate the same fruit, say.
   */
  matches?: (guess: Character, answer: Character) => boolean,
): DailyGame {
  const { dataset, datasetId } = useDatasetContext();
  const day = usePuzzleDay();

  if (!dataset) throw new Error("useDailyGame requires a loaded dataset");

  const characters = React.useMemo(() => {
    const roster = charactersAt(dataset.characters, difficulty);
    return eligible ? roster.filter(eligible) : roster;
  }, [dataset.characters, difficulty, eligible]);

  if (characters.length === 0)
    throw new Error(
      `"${datasetId}" has no eligible character for ${gameId} at difficulty ${difficulty}`,
    );

  const seedKey = `${datasetId}:${gameId}:d${difficulty}`;

  const answer = React.useMemo(
    () => characters[dailyIndex(seedKey, characters.length, day)],
    [characters, seedKey, day],
  );

  const previousAnswer = React.useMemo(() => {
    const character =
      characters[dailyIndex(seedKey, characters.length, day - 1)];
    return character && character.id !== answer.id ? character : undefined;
  }, [answer.id, characters, seedKey, day]);

  const byId = React.useMemo(
    () => new Map(characters.map((character) => [character.id, character])),
    [characters],
  );

  const restore = () => {
    const progress = loadProgress(datasetId, gameId, difficulty, day);
    return {
      guesses: progress.guesses
        .map((id) => byId.get(id))
        .filter((c): c is Character => Boolean(c)),
      status: progress.status,
      stats: loadStats(datasetId, gameId, difficulty),
    };
  };

  const [guesses, setGuesses] = React.useState<Character[]>(
    () => restore().guesses,
  );
  const [status, setStatus] = React.useState<GameStatus>(
    () => restore().status,
  );
  const [stats, setStats] = React.useState<GameStats>(() => restore().stats);

  const puzzleKey = `${datasetId}:${gameId}:d${difficulty}:${day}`;
  const [loadedKey, setLoadedKey] = React.useState(puzzleKey);
  if (loadedKey !== puzzleKey) {
    setLoadedKey(puzzleKey);
    const fresh = restore();
    setGuesses(fresh.guesses);
    setStatus(fresh.status);
    setStats(fresh.stats);
  }

  const finish = React.useCallback(
    (nextGuesses: Character[], nextStatus: Exclude<GameStatus, "playing">) => {
      setStatus(nextStatus);
      saveProgress(datasetId, gameId, difficulty, {
        day,
        guesses: nextGuesses.map((c) => c.id),
        status: nextStatus,
      });
      setStats(
        recordResult(
          datasetId,
          gameId,
          difficulty,
          day,
          nextStatus === "won",
          nextGuesses.length,
        ),
      );
    },
    [datasetId, gameId, difficulty, day],
  );

  const guess = React.useCallback(
    (character: Character) => {
      if (status !== "playing") return;
      if (guesses.some((existing) => existing.id === character.id)) return;

      const next = [...guesses, character];
      setGuesses(next);

      if (character.id === answer.id || matches?.(character, answer)) {
        finish(next, "won");
        markCharacterFound(datasetId, character.id);
        celebrateVictory();
      } else {
        saveProgress(datasetId, gameId, difficulty, {
          day,
          guesses: next.map((c) => c.id),
          status: "playing",
        });
      }
    },
    [answer, datasetId, day, difficulty, finish, gameId, guesses, matches, status],
  );

  const giveUp = React.useCallback(() => {
    if (status !== "playing") return;
    finish(guesses, "lost");
  }, [finish, guesses, status]);

  const pool = React.useMemo(
    () =>
      characters.filter(
        (character) => !guesses.some((g) => g.id === character.id),
      ),
    [characters, guesses],
  );

  const solvedBy = status === "won" ? guesses[guesses.length - 1] : undefined;
  const wrong = guesses.length - (solvedBy ? 1 : 0);

  return {
    day,
    difficulty,
    answer,
    solvedBy,
    wrong,
    previousAnswer,
    guesses,
    status,
    pool,
    stats,
    guess,
    giveUp,
  };
}
