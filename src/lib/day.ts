/**
 * The whole of one day across a universe: every mini game at every level.
 *
 * Read by the result card to point at the next puzzle still open and, once a
 * level is cleared, to share the day in one message.
 */

// Runtime imports inside lib/ carry their extension so `node --test` can load
// these modules directly — it resolves ESM specifiers verbatim.
import { DIFFICULTIES } from "./difficulty.ts";
import { loadProgress, type GameProgress } from "./storage.ts";
import type { Difficulty, GameId } from "./types";

/**
 * Each level's games, keyed by game id in the universe's tab order: the board
 * carries that order, so everything here reads it from the board. (Game ids
 * never look like numbers, so the keys keep their order.)
 */
export type DayBoard = Record<Difficulty, Record<GameId, GameProgress>>;

export interface GameSlot {
  game: GameId;
  difficulty: Difficulty;
}

/** `games`: the universe's game ids, in tab order (`gameIds(config)`). */
export function loadDayBoard(dataset: string, games: readonly GameId[], day: number): DayBoard {
  const board = {} as DayBoard;
  for (const { level } of DIFFICULTIES) {
    board[level] = {} as Record<GameId, GameProgress>;
    for (const game of games) board[level][game] = loadProgress(dataset, game, level, day);
  }
  return board;
}

/** The board's games, in tab order. */
const gamesOf = (board: DayBoard): GameId[] => Object.keys(board[1]);

/** Over either way: won, or given up. The same rule that opens Hard. */
export const isOver = (progress: GameProgress) => progress.status !== "playing";

/**
 * Today's Easy puzzles are all over, won or given up. The Vivre Card opens on
 * it: the whole cast in one place would otherwise give the answers away.
 */
export function easyCleared(board: DayBoard): boolean {
  return gamesOf(board).every((game) => isOver(board[1][game]));
}

/** Hard opens per game once that game's Easy puzzle is over — or when Easy has nobody. */
function isOpen(board: DayBoard, slot: GameSlot, counts: Record<Difficulty, number>): boolean {
  if (counts[slot.difficulty] === 0) return false;
  return slot.difficulty === 1 || counts[1] === 0 || isOver(board[1][slot.game]);
}

/**
 * The puzzle to suggest after `from`: the next game of the same level still to
 * play, in tab order and wrapping around; once the level is cleared, the
 * first open game of the other one. `null` when the day is done.
 */
export function nextGame(
  board: DayBoard,
  from: GameSlot,
  counts: Record<Difficulty, number>,
): GameSlot | null {
  const games = gamesOf(board);
  const start = games.indexOf(from.game);
  const after = [...games.slice(start + 1), ...games.slice(0, start)];
  const waiting = (slot: GameSlot) =>
    isOpen(board, slot, counts) && !isOver(board[slot.difficulty][slot.game]);

  for (const game of after) {
    const slot = { game, difficulty: from.difficulty };
    if (waiting(slot)) return slot;
  }
  for (const { level } of DIFFICULTIES) {
    if (level === from.difficulty) continue;
    for (const game of games) {
      const slot = { game, difficulty: level };
      if (waiting(slot)) return slot;
    }
  }
  return null;
}

/**
 * The levels a day's share covers when `level` is cleared — that level and
 * every one below it, so finishing Hard shares all eight — or `null` while any
 * of them still has a puzzle to play. Levels with nobody in them are left out.
 */
export function clearedLevels(
  board: DayBoard,
  level: Difficulty,
  counts: Record<Difficulty, number>,
): Difficulty[] | null {
  const levels = DIFFICULTIES.map((entry) => entry.level).filter(
    (candidate) => candidate <= level && counts[candidate] > 0,
  );
  if (!levels.includes(level)) return null;
  const cleared = levels.every((candidate) =>
    gamesOf(board).every((game) => isOver(board[candidate][game])),
  );
  return cleared ? levels : null;
}

/** 🟥🟥🟩 — one square per guess, the last one green on a win. */
export function guessSquares(progress: GameProgress): string {
  const misses = progress.status === "won" ? progress.guesses.length - 1 : progress.guesses.length;
  return "🟥".repeat(Math.max(0, misses)) + (progress.status === "won" ? "🟩" : "");
}

export interface DayShareWords {
  /** The first line, already filled in. */
  header: string;
  /** Level label for each block; only printed when there is more than one. */
  levelLabel: (level: Difficulty) => string;
  gameLabel: (game: GameId) => string;
  /** What a given-up game reads as, after its ❌. */
  gaveUp: string;
  url: string;
}

/**
 * The day in one message:
 *
 *     ViviDLE · Naruto #20426 — Easy 3/4
 *     Character — 3 🟥🟥🟩
 *     Quote — 1 🟩
 *     Jutsu — 5 🟥🟥🟥🟥🟩
 *     Zoom — ❌ gave up
 *     https://…/naruto
 */
export function dayShareText(board: DayBoard, levels: Difficulty[], words: DayShareWords): string {
  const lines = [words.header];
  for (const level of levels) {
    if (levels.length > 1) lines.push(words.levelLabel(level));
    for (const game of gamesOf(board)) {
      const progress = board[level][game];
      const label = words.gameLabel(game);
      lines.push(
        progress.status === "won"
          ? `${label} — ${progress.guesses.length} ${guessSquares(progress)}`
          : `${label} — ❌ ${words.gaveUp}`,
      );
    }
  }
  lines.push(words.url);
  return lines.join("\n");
}

/** Puzzles won among `levels`, and how many there were. */
export function dayScore(board: DayBoard, levels: Difficulty[]): { won: number; total: number } {
  let won = 0;
  let total = 0;
  for (const level of levels)
    for (const game of gamesOf(board)) {
      total += 1;
      if (board[level][game].status === "won") won += 1;
    }
  return { won, total };
}
