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
  vivreCard?: {
    highlight: string[];
    filters?: string[];
  };
}

export type AttributeValue = string | number | string[] | null | undefined;

export type Difficulty = 1 | 2 | 3;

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
