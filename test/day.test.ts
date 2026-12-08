import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { clearedLevels, dayScore, dayShareText, guessSquares, nextGame, type DayBoard } from "../src/lib/day.ts";
import type { GameProgress } from "../src/lib/storage.ts";
import type { GameId } from "../src/lib/types.ts";

const DAY = 20_426;
const COUNTS = { 1: 80, 2: 90 };

const playing: GameProgress = { day: DAY, guesses: [], status: "playing" };
const won = (guesses: number): GameProgress => ({ day: DAY, guesses: Array.from({ length: guesses }, (_, i) => i), status: "won" });
const lost = (guesses: number): GameProgress => ({ day: DAY, guesses: Array.from({ length: guesses }, (_, i) => i), status: "lost" });

type Row = [GameProgress, GameProgress, GameProgress, GameProgress];
const board = (easy: Row, hard: Row = [playing, playing, playing, playing]): DayBoard => {
  const row = (r: Row) => ({ classic: r[0], value: r[1], hidden: r[2], zoomed: r[3] }) as Record<GameId, GameProgress>;
  return { 1: row(easy), 2: row(hard) };
};

describe("nextGame", () => {
  it("moves to the next game of the level, in tab order", () => {
    const b = board([won(3), playing, playing, playing]);
    assert.deepEqual(nextGame(b, { game: "classic", difficulty: 1 }, COUNTS), { game: "value", difficulty: 1 });
  });

  it("wraps around and skips what is already over", () => {
    const b = board([playing, won(1), lost(4), won(2)]);
    assert.deepEqual(nextGame(b, { game: "zoomed", difficulty: 1 }, COUNTS), { game: "classic", difficulty: 1 });
  });

  it("offers Hard, from the first tab, once Easy is cleared", () => {
    const b = board([won(1), won(2), lost(3), won(4)]);
    assert.deepEqual(nextGame(b, { game: "hidden", difficulty: 1 }, COUNTS), { game: "classic", difficulty: 2 });
  });

  it("never offers a Hard game whose Easy puzzle is still open", () => {
    const b = board([won(1), playing, playing, playing], [won(2), playing, playing, playing]);
    assert.deepEqual(nextGame(b, { game: "classic", difficulty: 2 }, COUNTS), { game: "value", difficulty: 1 });
  });

  it("returns null when the whole day is done", () => {
    const done: Row = [won(1), won(2), lost(3), won(4)];
    assert.equal(nextGame(board(done, done), { game: "zoomed", difficulty: 2 }, COUNTS), null);
  });

  it("skips an empty level", () => {
    const b = board([won(1), won(2), won(3), won(4)]);
    assert.equal(nextGame(b, { game: "zoomed", difficulty: 1 }, { 1: 80, 2: 0 }), null);
  });
});

describe("clearedLevels", () => {
  const easyDone: Row = [won(1), won(2), lost(3), won(4)];

  it("waits for every game of the level", () => {
    assert.equal(clearedLevels(board([won(1), won(2), playing, won(4)]), 1, COUNTS), null);
  });

  it("shares Easy alone once Easy is cleared", () => {
    assert.deepEqual(clearedLevels(board(easyDone), 1, COUNTS), [1]);
  });

  it("shares all eight once Hard is cleared too", () => {
    assert.equal(clearedLevels(board(easyDone, [won(1), won(1), playing, won(1)]), 2, COUNTS), null);
    assert.deepEqual(clearedLevels(board(easyDone, easyDone), 2, COUNTS), [1, 2]);
  });
});

describe("dayShareText", () => {
  const words = {
    header: "ViviDLE · Naruto #20426 — Easy 3/4",
    levelLabel: (level: number) => (level === 1 ? "Easy" : "Hard"),
    gameLabel: (game: GameId) => ({ classic: "Character", value: "Quote", hidden: "Jutsu", zoomed: "Zoom" })[game] ?? game,
    gaveUp: "gave up",
    url: "https://example.test/naruto",
  };

  it("writes one line per game, then the link", () => {
    const b = board([won(3), won(1), won(5), lost(2)]);
    assert.equal(
      dayShareText(b, [1], words),
      [
        "ViviDLE · Naruto #20426 — Easy 3/4",
        "Character — 3 🟥🟥🟩",
        "Quote — 1 🟩",
        "Jutsu — 5 🟥🟥🟥🟥🟩",
        "Zoom — ❌ gave up",
        "https://example.test/naruto",
      ].join("\n"),
    );
    assert.deepEqual(dayScore(b, [1]), { won: 3, total: 4 });
  });

  it("titles each level when it shares both", () => {
    const row: Row = [won(1), won(1), won(1), won(1)];
    const lines = dayShareText(board(row, row), [1, 2], words).split("\n");
    assert.equal(lines.length, 1 + 2 * 5 + 1);
    assert.equal(lines[1], "Easy");
    assert.equal(lines[6], "Hard");
  });

  it("draws the squares of a give-up all red", () => {
    assert.equal(guessSquares(lost(2)), "🟥🟥");
    assert.equal(guessSquares(won(1)), "🟩");
  });
});
