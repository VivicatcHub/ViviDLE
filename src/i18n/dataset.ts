/**
 * Translating a universe.
 *
 * `characters.json` stays canonical — the guess comparison, the ordinal
 * `order`, the filter state and the `localStorage` keys all run on those exact
 * strings, and a translation that moved them would quietly change the game.
 * What a language file supplies is a *display* layer over them:
 *
 * - `attributes` renames the columns ("Village" → "Village", "Bounty" → "Prime");
 * - `values` renames the contents, keyed by the canonical string;
 * - `games` renames the mini games a universe gives its own name ("Quote" →
 *   "Citation");
 * - `vivreCard` renames the file on every character ("Great Spirit Library" →
 *   "Grande Bibliothèque spirituelle"), with the gender the sentences around
 *   it agree with.
 *
 * `values` is one flat map rather than one per attribute: a value means the
 * same thing wherever it appears, and Ace's "Fire Fist" is his title in one
 * column and his signature attack in another.
 */

import type { ValueLocalizer } from "@/lib/compare";
import type {
  AttributeDef,
  CardGender,
  DatasetConfig,
  GameId,
  GameNaming,
} from "@/lib/types";

export interface DatasetMessages {
  /** Attribute key → column label. */
  attributes?: Record<string, string>;
  /** Canonical value (or unit) → what the player reads. */
  values?: Record<string, string>;
  /** Game id → its name and description in this language. */
  games?: Partial<Record<GameId, GameNaming>>;
  /** The character file's name in this language. */
  vivreCard?: { name?: string; gender?: CardGender };
}

/** What a universe with no language file gets: the canonical text, untouched. */
export const CANONICAL: ValueLocalizer = (value) => value;

export function valueLocalizer(
  messages: DatasetMessages | null,
): ValueLocalizer {
  const values = messages?.values;
  if (!values) return CANONICAL;
  return (value) => values[value] ?? value;
}

/**
 * The config as the screens should read it: labels and units translated, and
 * everything the game logic depends on — keys, types, `order` — left alone.
 */
export function localizeConfig(
  config: DatasetConfig,
  messages: DatasetMessages | null,
  language = "en",
): DatasetConfig {
  const labels = messages?.attributes ?? {};
  const values = messages?.values ?? {};

  const attributes: AttributeDef[] = config.attributes.map((attribute) => ({
    ...attribute,
    label: labels[attribute.key] ?? attribute.label,
    ...(attribute.unit
      ? { unit: values[attribute.unit] ?? attribute.unit }
      : {}),
    ...(attribute.type === "number" ? { locale: language } : {}),
  }));

  const names = messages?.games ?? {};
  const games = Object.fromEntries(
    Object.entries(config.games).map(([id, game]) => [
      id,
      { ...game, ...names[id as GameId] },
    ]),
  ) as DatasetConfig["games"];

  const card = messages?.vivreCard;
  const vivreCard =
    config.vivreCard && card
      ? { ...config.vivreCard, ...card }
      : config.vivreCard;

  return { ...config, attributes, games, vivreCard };
}

/** Where a universe keeps its language files. `null` when it has none for `language`. */
export function messagesUrl(
  base: string,
  config: DatasetConfig,
  language: string,
): string | null {
  return config.locales?.includes(language)
    ? `${base}/${config.id}/i18n/${language}.json`
    : null;
}
