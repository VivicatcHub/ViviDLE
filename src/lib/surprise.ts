/**
 * The Surprise column of the Classic game on Hard.
 *
 * Each guessed row compares one more field, drawn from those the grid does not
 * already show, without saying which: the player reads the field from the
 * value. The draw is seeded by the day and the guessed character, so a row
 * keeps its field through a reload, and differs from row to row.
 */

// Runtime imports inside lib/ carry their extension so `node --test` can load
// these modules directly — it resolves ESM specifiers verbatim.
import { hasValue } from "./compare.ts";
import { dailyPick } from "./daily.ts";
import type { AttributeDef, Character, DatasetConfig } from "./types";

/** The column's key in the grid; no attribute is ever called this. */
export const SURPRISE_COLUMN = "__surprise";

/**
 * Fields the Surprise can draw: neither shown by the Classic grid, nor a
 * picture, nor the name, nor the Value game's clue (a quote, a fruit), which
 * would hand over another game's answer.
 */
export function surpriseCandidates(config: DatasetConfig): AttributeDef[] {
  const shown = new Set([
    ...config.games.classic.attributes,
    ...config.games.value.attributes,
    config.nameKey,
  ]);
  return config.attributes.filter(
    (attribute) => attribute.type !== "image" && !shown.has(attribute.key),
  );
}

/**
 * The field the Surprise compares on `guess`'s row. Only fields the guess
 * fills are drawn, so the cell always has something to say.
 */
export function surpriseAttribute(
  config: DatasetConfig,
  guess: Character,
  day: number,
): AttributeDef | undefined {
  const candidates = surpriseCandidates(config);
  const filled = candidates.filter((attribute) => hasValue(guess[attribute.key]));
  const pool = filled.length ? filled : candidates;
  if (pool.length === 0) return undefined;
  return dailyPick(`${config.id}:surprise:${guess.id}`, pool, day);
}
