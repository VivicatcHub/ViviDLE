import * as React from "react";

import { GAME_IDS } from "@/lib/games";
import { loadHistory, loadStats, subscribeToProgress } from "@/lib/storage";
import type { StatsCell } from "@/lib/stats";
import type { Difficulty } from "@/lib/types";

const LEVELS: Difficulty[] = [1, 2, 3];

function readCells(datasetId: string): StatsCell[] {
  return GAME_IDS.flatMap((game) =>
    LEVELS.map((difficulty) => ({
      game,
      difficulty,
      stats: loadStats(datasetId, game, difficulty),
      history: loadHistory(datasetId, game, difficulty),
    })),
  );
}

/**
 * Every game at every difficulty for one universe — the twelve records the
 * stats page slices. It re-reads whenever a puzzle is saved, so finishing one
 * in another tab of the app updates the numbers here without a reload.
 */
export function useStatsCells(datasetId: string): StatsCell[] {
  const [cells, setCells] = React.useState<StatsCell[]>(() =>
    readCells(datasetId),
  );

  React.useEffect(() => {
    const refresh = () => setCells(readCells(datasetId));
    refresh();
    return subscribeToProgress(refresh);
  }, [datasetId]);

  return cells;
}
