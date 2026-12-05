import * as React from "react";

import { loadDayBoard, type DayBoard } from "@/lib/day";
import { subscribeToProgress } from "@/lib/storage";

/**
 * Every game of `day` at every level, kept live: finishing a puzzle anywhere
 * re-renders whoever reads it. The snapshot is serialised so
 * `useSyncExternalStore` compares it by value.
 */
export function useDayBoard(datasetId: string, day: number): DayBoard {
  const snapshot = React.useCallback(
    () => JSON.stringify(loadDayBoard(datasetId, day)),
    [datasetId, day],
  );
  const serialised = React.useSyncExternalStore(
    subscribeToProgress,
    snapshot,
    snapshot,
  );
  return React.useMemo(() => JSON.parse(serialised) as DayBoard, [serialised]);
}
