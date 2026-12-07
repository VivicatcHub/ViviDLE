import { formatValue, hasValue, type ValueLocalizer } from "./compare.ts";
import type { AttributeDef, AttributeValue, Character, DatasetConfig, GameId } from "./types";

/** Wrong guesses it takes to unlock each hint, weakest hint first. */
export const HINT_THRESHOLDS = [4, 7, 10] as const;

export interface Hint {
  attribute: AttributeDef;
  value: string;
  /** The field as the data holds it, for fields drawn rather than written. */
  raw: AttributeValue;
  /** Wrong guesses needed before the player may reveal it. */
  unlocksAt: number;
}

/**
 * The fields one game draws its hints from, in order: the game's own `hints`,
 * then the universe's as a fallback.
 */
export function hintKeys(config: DatasetConfig, game: GameId): string[] {
  return [...new Set([...(config.games[game]?.hints ?? []), ...(config.hints ?? [])])];
}

/**
 * Up to three hints for today's answer in `game`: fields the game does not
 * already show (`exclude`) and that the answer actually fills, in the order
 * {@link hintKeys} gives.
 */
export function pickHints(
  answer: Character,
  config: DatasetConfig,
  game: GameId,
  attributeMap: Record<string, AttributeDef>,
  exclude: readonly string[],
  localize?: ValueLocalizer,
): Hint[] {
  const skip = new Set(exclude);
  return hintKeys(config, game)
    .filter((key) => attributeMap[key] && !skip.has(key))
    .filter((key) => hasValue(answer[key]))
    .slice(0, HINT_THRESHOLDS.length)
    .map((key, index) => ({
      attribute: attributeMap[key],
      value: formatValue(answer[key], attributeMap[key], localize),
      raw: answer[key],
      unlocksAt: HINT_THRESHOLDS[index],
    }));
}
