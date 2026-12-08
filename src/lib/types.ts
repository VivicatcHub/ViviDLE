import type { ValueLocalizer } from "./compare";

export type AttributeType =
  | "image"
  | "text"
  | "list"
  | "number"
  | "ordinal"
  | "symbols";

export interface AttributeDef {
  key: string;
  label: string;
  type: AttributeType;
  order?: string[];
  unit?: string;
  /** `compact` writes big numbers short: 3,000,000,000 → "3B" / "3 Md". */
  format?: "compact";
  /** BCP 47 language the numbers are written in; set by `localizeConfig`. */
  locale?: string;
  icon?: string;
  symbols?: Record<string, string>;
  /**
   * An `ordinal` read as a story's timeline — the debut arc. A tap on its
   * Classic cell places the answer between the closest guesses.
   */
  timeline?: boolean;
}

/**
 * What a universe calls one of its mini games — "Quote" for Naruto's Value
 * game, "Fruit" for One Piece's. Either falls back to the app's generic word.
 */
export interface GameNaming {
  /** Tab, chip and share-line name; the heading reads "<label> DLE". */
  label?: string;
  description?: string;
  /**
   * Hints drawn from first, weakest first, so they fit what the game shows:
   * the fruit's type before its eater's crew. The universe's `hints` back them
   * up when the answer leaves some of these empty.
   */
  hints?: string[];
}

export interface ClassicGameConfig extends GameNaming {
  attributes: string[];
}

export interface ValueGameConfig extends GameNaming {
  attributes: string[];
}

export interface ImageGameConfig extends GameNaming {
  imageKey?: string;
  levels?: number;
}

export interface DatasetConfig {
  id: string;
  name: string;
  nameKey: string;
  imageKey: string;
  locales?: string[];
  attributes: AttributeDef[];
  games: {
    classic: ClassicGameConfig;
    value: ValueGameConfig;
    hidden: ImageGameConfig;
    zoomed: ImageGameConfig;
  };
  /**
   * Fields offered as hints after enough wrong guesses, weakest first. A game
   * skips the ones it already shows, and the answer's empty ones.
   */
  hints?: string[];
  vivreCard?: {
    /** The one field under each card's name — who they belong with. */
    subtitle?: string;
    highlight: string[];
    filters?: string[];
  };
}

export type AttributeValue = string | number | string[] | null | undefined;

export type Difficulty = 1 | 2;

export interface Character {
  id: number;
  aliases?: string[];
  difficulty?: Difficulty;
  [key: string]: AttributeValue;
}

export interface Dataset {
  config: DatasetConfig;
  characters: Character[];
  attributeMap: Record<string, AttributeDef>;
  localizeValue: ValueLocalizer;
}

export type GameId = "classic" | "value" | "hidden" | "zoomed";
