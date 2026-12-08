import * as React from "react";

import { useDataset } from "@/data/DatasetProvider";
import { universeLevels } from "@/lib/difficulty";
import { gameIds } from "@/lib/games";
import { loadHistory, loadStats, subscribeToProgress } from "@/lib/storage";
import type { StatsCell } from "@/lib/stats";
import type { Difficulty, GameId } from "@/lib/types";

function readCells(
  datasetId: string,
  games: readonly GameId[],
  levels: readonly Difficulty[],
): StatsCell[] {
  return games.flatMap((game) =>
    levels.map((difficulty) => ({
      game,
      difficulty,
      stats: loadStats(datasetId, game, difficulty),
      history: loadHistory(datasetId, game, difficulty),
    })),
  );
}

/**
 * Every game at every level the universe plays — the records the stats page
 * slices. It re-reads whenever a puzzle is saved, so finishing one in another
 * tab of the app updates the numbers here without a reload.
 */
export function useStatsCells(datasetId: string): StatsCell[] {
  const { config } = useDataset();
  // Joined, so a new config object with the same games doesn't re-read.
  const games = gameIds(config).join(",");
  const levels = universeLevels(config).join(",");

  const read = React.useCallback(
    () =>
      readCells(
        datasetId,
        games.split(","),
        levels.split(",").map(Number) as Difficulty[],
      ),
    [datasetId, games, levels],
  );
  const [cells, setCells] = React.useState<StatsCell[]>(read);

  React.useEffect(() => {
    const refresh = () => setCells(read());
    refresh();
    return subscribeToProgress(refresh);
  }, [read]);

  return cells;
}
