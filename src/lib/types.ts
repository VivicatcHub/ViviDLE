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
}

export interface ClassicGameConfig {
  attributes: string[];
}

export interface ValueGameConfig {
  attributes: string[];
}

export interface ImageGameConfig {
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
