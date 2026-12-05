import { useDayBoard } from "@/hooks/useDayBoard";
import { dayNumberFor } from "@/lib/daily";
import { easyCleared, type DayBoard } from "@/lib/day";

/**
 * Whether the Vivre Card is open today: once the day's Easy puzzles are all
 * over. It closes again with the new day, as Hard does.
 */
export function useVivreCardOpen(datasetId: string): {
  open: boolean;
  board: DayBoard;
} {
  const board = useDayBoard(datasetId, dayNumberFor());
  return { open: easyCleared(board), board };
}
