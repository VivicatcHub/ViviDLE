import * as React from "react";

import { loadDayBoard, type DayBoard } from "@/lib/day";
import { subscribeToProgress } from "@/lib/storage";
import type { GameId } from "@/lib/types";

/**
 * Every game of `day` at every level, kept live: finishing a puzzle anywhere
 * re-renders whoever reads it. `games` are the universe's game ids in tab
 * order. The snapshot is serialised so `useSyncExternalStore` compares it by
 * value.
 */
export function useDayBoard(
  datasetId: string,
  games: readonly GameId[],
  day: number,
): DayBoard {
  const list = games.join(",");
  const snapshot = React.useCallback(
    () =>
      JSON.stringify(loadDayBoard(datasetId, list ? list.split(",") : [], day)),
    [datasetId, list, day],
  );
  const serialised = React.useSyncExternalStore(
    subscribeToProgress,
    snapshot,
    snapshot,
  );
  return React.useMemo(() => JSON.parse(serialised) as DayBoard, [serialised]);
}
