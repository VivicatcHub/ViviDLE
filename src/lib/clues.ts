/**
 * What a value game shows as its clue, and which guesses that clue accepts.
 *
 * A value game picks one of its `attributes` per day (`valueAttributeKey()`
 * in `answers.ts`); a *clue style* turns the answer's value of that field into
 * the text on the card. The game's `clue` option names the style, `attribute`
 * when it doesn't say. Every screen that shows a clue — the game, the welcome
 * tour's demo, the backstage page — goes through {@link writeClue}, so a new
 * style is one entry in {@link CLUE_STYLES}.
 */

// Runtime imports inside lib/ carry their extension so `node --test` can load
// these modules directly — it resolves ESM specifiers verbatim.
import {
  compareAttribute,
  formatValue,
  UNKNOWN,
  type ValueLocalizer,
} from "./compare.ts";
import type { GameDef } from "./games.ts";
import { nameIn, nameLanguages } from "./names.ts";
import { normalize } from "./search.ts";
import type { AttributeDef, Character, DatasetConfig } from "./types";

export interface ClueInput {
  /** The character the clue is about. */
  answer: Character;
  /** The universe, as loaded (localised). */
  config: Pick<DatasetConfig, "nameKey" | "names">;
  /** The day's field; `undefined` when the game has none to draw. */
  attribute: AttributeDef | undefined;
  game: GameDef;
  localize?: ValueLocalizer;
  /** The player's language (`fr`, `en`), for a clue that depends on it. */
  language: string;
}

export interface Clue {
  /** The clue itself. */
  text: string;
  /** What it is, above the clue ("Quote", "Devil Fruit"); the app's "Clue" when absent. */
  label?: string;
  /** Wrapped in quotation marks. */
  quoted: boolean;
}

export interface ClueStyle {
  write(input: ClueInput): Clue;
  /**
   * Whether `guess` is a right answer too: a character the clue cannot tell
   * apart from the answer (Ace and Sabo both ate the Mera Mera no Mi). By
   * default, anyone with the same value in the day's field.
   */
  accepts?(
    guess: Character,
    answer: Character,
    attribute: AttributeDef | undefined,
  ): boolean;
  /**
   * Whether the clue can be about `character` at all; the game never asks
   * about the others. It must not depend on the player's language: everyone
   * plays the same answer. By default, anyone with the day's field.
   */
  eligible?(
    character: Character,
    config: Pick<DatasetConfig, "nameKey" | "names">,
  ): boolean;
  /**
   * The search box accepts the displayed name only: no other language's
   * name, no alias. For a clue that is itself another name of the answer.
   */
  nameOnly?: boolean;
}

const sameValue = (
  guess: Character,
  answer: Character,
  attribute: AttributeDef | undefined,
) =>
  !!attribute && compareAttribute(guess, answer, attribute).state === "correct";

/** The answer's value of the day's field, as the data has it (translated). */
const attributeStyle: ClueStyle = {
  write: ({ answer, attribute, localize }) => ({
    text: attribute
      ? formatValue(answer[attribute.key], attribute, localize)
      : UNKNOWN,
    label: attribute?.label,
    // A field called `quote` reads as one: Naruto's and Tower of God's quotes.
    quoted: attribute?.key === "quote",
  }),
  accepts: sameValue,
};

/** "French", "Anglais": a language's name, in the player's language. */
export function languageName(code: string, inLanguage: string): string {
  try {
    const name = new Intl.DisplayNames([inLanguage], { type: "language" }).of(
      code,
    );
    if (name && name !== code)
      return name.charAt(0).toLocaleUpperCase(inLanguage) + name.slice(1);
  } catch {
    // An unknown code or an engine without the data: the code will do.
  }
  return code.toUpperCase();
}

/**
 * The language the `translation` clue writes `answer`'s name in: the first
 * of the universe's other languages that calls it something else, else the
 * first other one.
 */
export function clueLanguage(
  answer: Character,
  config: Pick<DatasetConfig, "nameKey" | "names">,
  language: string,
): string | undefined {
  const own = normalize(nameIn(answer, config, language));
  const others = nameLanguages(config).filter((other) => other !== language);
  return (
    others.find((other) => normalize(nameIn(answer, config, other)) !== own) ??
    others[0]
  );
}

/**
 * The answer's name in another of the universe's languages (`names` in the
 * config): its English name on the French site, its French name on the
 * English one. Only characters whose names differ beyond accents and case
 * can be asked (Pikachu is Pikachu in both), and the search box takes the
 * player's language's name only, or typing the clue back would win.
 */
const translationStyle: ClueStyle = {
  write: ({ answer, config, language }) => {
    const other = clueLanguage(answer, config, language);
    return {
      text: other
        ? nameIn(answer, config, other)
        : String(answer[config.nameKey] ?? answer.id),
      label: other ? languageName(other, language) : undefined,
      quoted: false,
    };
  },
  accepts: (guess, answer) => guess.id === answer.id,
  eligible: (character, config) =>
    new Set(
      nameLanguages(config).map((language) =>
        normalize(nameIn(character, config, language)),
      ),
    ).size > 1,
  nameOnly: true,
};

export const CLUE_STYLES: Record<string, ClueStyle> = {
  attribute: attributeStyle,
  /** The same, always in quotation marks, whatever the field is called. */
  quote: {
    write: (input) => ({ ...attributeStyle.write(input), quoted: true }),
    accepts: sameValue,
  },
  translation: translationStyle,
};

/** The style a value game uses: its `clue`, else `attribute`. */
export function clueStyle(game: GameDef): ClueStyle {
  return CLUE_STYLES[game.settings.clue ?? "attribute"] ?? attributeStyle;
}

export function writeClue(input: ClueInput): Clue {
  return clueStyle(input.game).write(input);
}

/** Does the clue accept `guess` as well as the answer itself? */
export function clueAccepts(
  game: GameDef,
  guess: Character,
  answer: Character,
  attribute: AttributeDef | undefined,
): boolean {
  return (clueStyle(game).accepts ?? sameValue)(guess, answer, attribute);
}
