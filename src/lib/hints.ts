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
 * Stands for the field a value game shows today, inside a hint key: with
 * `"{clue}Icon"`, a day that shows `skill` hints `skillIcon`, one that shows
 * `burst` hints `burstIcon`. A game without a clue skips such keys.
 */
export const CLUE_PLACEHOLDER = "{clue}";

/** A hint key with {@link CLUE_PLACEHOLDER} filled in; `null` when there is no clue to fill it with. */
export function resolveHintKey(key: string, clue?: string): string | null {
  if (!key.includes(CLUE_PLACEHOLDER)) return key;
  return clue ? key.split(CLUE_PLACEHOLDER).join(clue) : null;
}

/**
 * The fields one game draws its hints from, in order: the game's own `hints`,
 * then the universe's as a fallback. `clue` is the field a value game shows
 * today, for keys built on it ({@link CLUE_PLACEHOLDER}).
 */
export function hintKeys(config: DatasetConfig, game: GameId, clue?: string): string[] {
  return [
    ...new Set(
      [...(config.games[game]?.hints ?? []), ...(config.hints ?? [])]
        .map((key) => resolveHintKey(key, clue))
        .filter((key): key is string => key !== null),
    ),
  ];
}

/**
 * Up to three hints for today's answer in `game`: fields the game does not
 * already show (`exclude`) and that the answer actually fills, in the order
 * {@link hintKeys} gives. A value game passes the field its clue shows today
 * as `clue`.
 */
export function pickHints(
  answer: Character,
  config: DatasetConfig,
  game: GameId,
  attributeMap: Record<string, AttributeDef>,
  exclude: readonly string[],
  localize?: ValueLocalizer,
  clue?: string,
): Hint[] {
  const skip = new Set(exclude);
  return hintKeys(config, game, clue)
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
