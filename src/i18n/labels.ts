/**
 * Names for the things `lib/` only knows by id.
 *
 * The registries in `lib/games.ts` and `lib/difficulty.ts` are pure data — an
 * id, a slug, a level — because they are what the URLs, the storage keys and
 * the daily seeds are built from, and those must not move when the language
 * does. The words go here instead, keyed by that same slug.
 *
 * Each helper takes the `t` of the component calling it, so a language change
 * re-renders through the usual `useTranslation()` subscription.
 */

import type { TFunction } from "i18next";

import { difficultySlug } from "@/lib/difficulty";
import type { DatasetConfig, Difficulty, GameId } from "@/lib/types";

export function difficultyLabel(t: TFunction, level: Difficulty): string {
  return t(`difficulty.${difficultySlug(level)}.label`);
}

export function difficultyBlurb(t: TFunction, level: Difficulty): string {
  return t(`difficulty.${difficultySlug(level)}.blurb`);
}

/** `Hard — Deep cuts…`, the tooltip a level's dots and tiles carry. */
export function difficultyTooltip(t: TFunction, level: Difficulty): string {
  return t("difficulty.tooltip", {
    label: difficultyLabel(t, level),
    blurb: difficultyBlurb(t, level),
  });
}

/**
 * A mini game's name. Pass the universe's config wherever there is one: a
 * universe can name a game after what it shows ("Quote", "Fruit", "Jutsu").
 */
export function gameLabel(
  t: TFunction,
  id: GameId,
  config?: DatasetConfig,
): string {
  return config?.games[id].label ?? t(`games.${id}.label`);
}

/** The heading above a game: "Quote DLE". */
export function gameTitle(
  t: TFunction,
  id: GameId,
  config?: DatasetConfig,
): string {
  const label = config?.games[id].label;
  return label ? t("games.titleFor", { label }) : t(`games.${id}.title`);
}

export function gameDescription(
  t: TFunction,
  id: GameId,
  config?: DatasetConfig,
): string {
  return config?.games[id].description ?? t(`games.${id}.description`);
}

/** The game's name as it appears in the shared score line. */
export function gameShareLabel(
  t: TFunction,
  id: GameId,
  config?: DatasetConfig,
): string {
  return config?.games[id].label ?? t(`games.${id}.shareLabel`);
}
