import * as React from "react";

import { useMaybeDataset } from "@/data/DatasetProvider";
import { useDayBoard } from "@/hooks/useDayBoard";
import { dayNumberFor } from "@/lib/daily";
import { easyCleared, type DayBoard } from "@/lib/day";
import { gameIds } from "@/lib/games";
import type { GameId } from "@/lib/types";

/**
 * The universe's game ids — kept through a reload of the same universe (a
 * language switch), so the header's lock doesn't flicker meanwhile. Empty
 * before the universe has ever loaded.
 */
function useGameIds(datasetId: string): readonly GameId[] {
  const dataset = useMaybeDataset();
  const last = React.useRef<{ id: string; games: readonly GameId[] } | null>(
    null,
  );
  if (dataset) last.current = { id: datasetId, games: gameIds(dataset.config) };
  return last.current?.id === datasetId ? last.current.games : [];
}

/**
 * Whether the Vivre Card is open today: once the day's Easy puzzles are all
 * over. It closes again with the new day, as Hard does.
 */
export function useVivreCardOpen(datasetId: string): {
  open: boolean;
  board: DayBoard;
} {
  const games = useGameIds(datasetId);
  const board = useDayBoard(datasetId, games, dayNumberFor());
  return { open: games.length > 0 && easyCleared(board), board };
}
