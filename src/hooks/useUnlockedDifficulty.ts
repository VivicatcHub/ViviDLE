import * as React from "react";

import { unlockedThrough } from "@/lib/difficulty";
import { loadProgress, subscribeToProgress } from "@/lib/storage";
import type { Difficulty, GameId } from "@/lib/types";

const LEVELS: Difficulty[] = [1, 2, 3];

export function useUnlockedDifficulty(
  datasetId: string,
  gameId: GameId,
  day: number,
  counts: Record<Difficulty, number>,
): Difficulty {
  const snapshot = React.useCallback((): Difficulty => {
    const finished = { 1: false, 2: false, 3: false } as Record<
      Difficulty,
      boolean
    >;
    const playable = { 1: false, 2: false, 3: false } as Record<
      Difficulty,
      boolean
    >;
    for (const level of LEVELS) {
      finished[level] =
        loadProgress(datasetId, gameId, level, day).status !== "playing";
      playable[level] = counts[level] > 0;
    }
    return unlockedThrough(finished, playable);
  }, [datasetId, gameId, day, counts]);

  return React.useSyncExternalStore(subscribeToProgress, snapshot, () => 1);
}

/**
 * Which of today's levels are over, won or given up — the "done" state of the
 * ladder. Returned as a sorted list so `useSyncExternalStore` can compare
 * snapshots by value.
 */
export function useFinishedLevels(
  datasetId: string,
  gameId: GameId,
  day: number,
): readonly Difficulty[] {
  const snapshot = React.useCallback(
    () =>
      LEVELS.filter(
        (level) =>
          loadProgress(datasetId, gameId, level, day).status !== "playing",
      ).join(","),
    [datasetId, gameId, day],
  );
  const key = React.useSyncExternalStore(subscribeToProgress, snapshot, () => "");
  return React.useMemo(
    () =>
      key ? (key.split(",").map(Number) as Difficulty[]) : ([] as Difficulty[]),
    [key],
  );
}
