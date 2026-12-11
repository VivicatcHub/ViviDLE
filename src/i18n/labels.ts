/**
 * Names for the things `lib/` only knows by id.
 *
 * The registries in `lib/games.ts` and `lib/difficulty.ts` are pure data — an
 * id, a slug, a level — because they are what the URLs, the storage keys and
 * the daily seeds are built from, and those must not move when the language
 * does. The words go here instead.
 *
 * Each helper takes the `t` of the component calling it, so a language change
 * re-renders through the usual `useTranslation()` subscription.
 */

import type { TFunction } from "i18next";

import { difficultySlug, hasLevelChoice } from "@/lib/difficulty";
import { gameDef } from "@/lib/games";
import type {
  CardGender,
  DatasetConfig,
  Difficulty,
  GameId,
} from "@/lib/types";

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

const NUMBER_WORDS = [
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
] as const;

/** "four" for 4, in the player's language; digits past eight. */
export function countWord(t: TFunction, count: number): string {
  const word = NUMBER_WORDS[count - 1];
  return word ? t(`numbers.${word}`) : String(count);
}

/*
 * A universe can name a game after what it shows ("Quote", "Fruit", "Jutsu");
 * otherwise the app's generic words for its kind and effect (`games.<words>`).
 */

export function gameLabel(
  t: TFunction,
  id: GameId,
  config: DatasetConfig,
): string {
  const game = gameDef(config, id);
  return game.settings.label ?? t(`games.${game.words}.label`);
}

/** The heading above a game: "Quote DLE". */
export function gameTitle(
  t: TFunction,
  id: GameId,
  config: DatasetConfig,
): string {
  const game = gameDef(config, id);
  const label = game.settings.label;
  return label
    ? t("games.titleFor", { label })
    : t(`games.${game.words}.title`);
}

export function gameDescription(
  t: TFunction,
  id: GameId,
  config: DatasetConfig,
): string {
  const game = gameDef(config, id);
  return game.settings.description ?? t(`games.${game.words}.description`);
}

/** The game's name as it appears in the shared score line. */
export function gameShareLabel(
  t: TFunction,
  id: GameId,
  config: DatasetConfig,
): string {
  const game = gameDef(config, id);
  return game.settings.label ?? t(`games.${game.words}.shareLabel`);
}

/**
 * The first line of one game's shared result: `ViviDLE · Naruto — Quote Easy
 * #20658 4`. A universe with a single level leaves the level out.
 */
export function gameShareHeader(
  t: TFunction,
  config: DatasetConfig,
  id: GameId,
  level: Difficulty,
  day: number,
  score: number,
): string {
  const values = {
    universe: config.name,
    game: gameShareLabel(t, id, config),
    day,
    score,
  };
  return hasLevelChoice(config)
    ? t("result.shareHeader", { ...values, level: difficultyLabel(t, level) })
    : t("result.shareHeaderSingle", values);
}

/** The welcome tour's sentence under the game's demo. */
export function gameTour(
  t: TFunction,
  id: GameId,
  config: DatasetConfig,
): string {
  const game = gameDef(config, id);
  return game.settings.tour ?? t(`welcome.${game.words}`);
}

/**
 * What a universe calls its file on every character, ready for a sentence:
 * `card` alone ("Pokédex"), `theCard`, `TheCard` and `toTheCard` with their
 * articles ("le Pokédex", "à la Vivre Card", "l'Almanach").
 */
export type CardWords = {
  card: string;
  theCard: string;
  TheCard: string;
  toTheCard: string;
};

/**
 * The gender the rest of a French sentence agrees with ("verrouillée"): the
 * i18next `context` of the strings that say more than the name.
 */
export function cardGender(
  config: DatasetConfig | null | undefined,
): CardGender {
  // The generic fallback, "le fichier des personnages", is masculine.
  return config?.vivreCard?.gender ?? "masculine";
}

/** A name the article elides before: "l'Index", not "le Index". */
const ELIDES = /^[aeiouyàâäéèêëîïôöùûüœæ]/i;

export function cardWords(
  t: TFunction,
  config: DatasetConfig | null | undefined,
): CardWords {
  const card = config?.vivreCard?.name ?? t("card.fallback");
  const article = ELIDES.test(card) ? "elided" : cardGender(config);
  return {
    card,
    theCard: t("card.the", { card, context: article }),
    TheCard: t("card.The", { card, context: article }),
    toTheCard: t("card.toThe", { card, context: article }),
  };
}
