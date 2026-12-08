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
import type { AttributeDef, Character } from "./types";

export interface ClueInput {
  /** The character the clue is about. */
  answer: Character;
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

export const CLUE_STYLES: Record<string, ClueStyle> = {
  attribute: attributeStyle,
  /** The same, always in quotation marks, whatever the field is called. */
  quote: {
    write: (input) => ({ ...attributeStyle.write(input), quoted: true }),
    accepts: sameValue,
  },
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
