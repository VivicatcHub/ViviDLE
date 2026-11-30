import { formatValue, hasValue, type ValueLocalizer } from "./compare.ts";
import type { AttributeDef, Character, DatasetConfig } from "./types";

/** Wrong guesses it takes to unlock each hint, weakest hint first. */
export const HINT_THRESHOLDS = [4, 7, 10] as const;

export interface Hint {
  attribute: AttributeDef;
  value: string;
  /** Wrong guesses needed before the player may reveal it. */
  unlocksAt: number;
}

/**
 * Up to three hints for today's answer, drawn from the universe's `hints`
 * list: fields the game does not already show (`exclude`) and that the answer
 * actually fills, in the configured order.
 */
export function pickHints(
  answer: Character,
  config: DatasetConfig,
  attributeMap: Record<string, AttributeDef>,
  exclude: readonly string[],
  localize?: ValueLocalizer,
): Hint[] {
  const skip = new Set(exclude);
  return (config.hints ?? [])
    .filter((key) => attributeMap[key] && !skip.has(key))
    .filter((key) => hasValue(answer[key]))
    .slice(0, HINT_THRESHOLDS.length)
    .map((key, index) => ({
      attribute: attributeMap[key],
      value: formatValue(answer[key], attributeMap[key], localize),
      unlocksAt: HINT_THRESHOLDS[index],
    }));
}
