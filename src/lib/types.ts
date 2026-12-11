import type { ValueLocalizer } from "./compare";

export type AttributeType =
  "image" | "text" | "list" | "number" | "ordinal" | "symbols";

export interface AttributeDef {
  key: string;
  label: string;
  type: AttributeType;
  order?: string[];
  /**
   * An `ordinal` whose `order` holds several scales that don't compare with
   * each other (Demon Slayer's ranks: the Corps' and the demons'). Each ladder
   * lists its values bottom to top; an arrow only joins two values of one
   * ladder. A value of `order` on no ladder stands alone: equal or not.
   */
  ladders?: string[][];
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
  /** The welcome tour's sentence under the demo. Defaults to the app's own for the kind. */
  tour?: string;
}

/** What a mini game plays like. See `lib/games.ts` for the defaults. */
export type GameKind = "classic" | "value" | "image";

/**
 * How a picture game hides its picture until the answer is found:
 *
 * - `blur`: blurred, a little sharper with every miss;
 * - `zoom`: zoomed right in, pulled back with every miss;
 * - `silhouette`: drawn solid black, a step lighter with every miss — for
 *   artwork on a transparent background;
 * - `none`: shown as it is from the start, for a picture hard enough by itself.
 */
export type ImageEffect = "blur" | "zoom" | "silhouette" | "none";

/**
 * How the picture fills its square: `cover` crops it (portraits, kept to the
 * top so faces stay in), `contain` shows all of it, centred (artwork, charts).
 */
export type ImageFit = "cover" | "contain";

/**
 * One mini game, as `config.json` describes it under `games.<id>`. The id is
 * what URLs, storage keys, stats and daily seeds are built from, so it must
 * never change once players have played it. Every field is optional for the
 * four legacy ids (`classic`, `value`, `hidden`, `zoomed`), which default to
 * what they always were; any other id must say its `kind`.
 */
export interface GameConfig extends GameNaming {
  kind?: GameKind;
  /** The URL segment, `/<universe>/game/<slug>`. Defaults to the id. */
  slug?: string;
  /** A lucide icon name in kebab case (`quote`, `scan-eye`); see `GameIcon`. */
  icon?: string;
  /**
   * Classic: the grid's columns. Value: the fields the clue is drawn from, one
   * per day.
   */
  attributes?: string[];
  /** Value: how the clue is written; see `lib/clues.ts`. Defaults to `attribute`. */
  clue?: string;
  /** Image: see {@link ImageEffect}. Defaults to `blur`. */
  effect?: ImageEffect;
  /** Image: the character field holding the picture. Defaults to the portrait. */
  imageKey?: string;
  /** Image: misses it takes to reveal the picture. Defaults to 6. */
  levels?: number;
  /** Image: see {@link ImageFit}. Defaults to `cover`. */
  fit?: ImageFit;
  /**
   * Image, `zoom`: where the zoom starts. `fixed` (default) is one of six
   * points of the square; `opaque` moves it onto the drawing itself, for
   * artwork on a transparent background (see `opaqueAnchor()` in `picture.ts`).
   */
  anchor?: ZoomAnchorMode;
}

/** See {@link GameConfig.anchor}. */
export type ZoomAnchorMode = "fixed" | "opaque";

/**
 * The levels a universe plays. Without it: Easy and Hard, each its own roster.
 */
export interface DifficultyConfig {
  /**
   * The levels on offer, `[1, 2]` by default. `[1]` makes an Easy-only
   * universe: no level switch, no Hard anywhere.
   */
  levels?: Difficulty[];
  /**
   * Hard draws from Easy's characters as well as its own. A character keeps
   * its own badge: an Easy one is still Easy on its card.
   */
  hardIncludesEasy?: boolean;
}

export interface DatasetConfig {
  id: string;
  name: string;
  nameKey: string;
  imageKey: string;
  /**
   * Localised character names: language → the character field holding the
   * name in it (`{ "en": "nameEn", "fr": "nameFr" }`). A character without
   * that field is called by its `nameKey` in that language too. On load, the
   * player's language's name becomes the `nameKey` everyone reads, and the
   * search box accepts every language's. See `localizeNames()`.
   */
  names?: Record<string, string>;
  locales?: string[];
  attributes: AttributeDef[];
  /** The mini games, in tab order. See {@link GameConfig}. */
  games: Record<GameId, GameConfig>;
  /** Easy and Hard unless it says otherwise. */
  difficulty?: DifficultyConfig;
  /**
   * Fields offered as hints after enough wrong guesses, weakest first. A game
   * skips the ones it already shows, and the answer's empty ones.
   */
  hints?: string[];
  vivreCard?: {
    /**
     * What this universe calls the file on every character: One Piece's Vivre
     * Card, the Pokédex. A language file can rename it (`vivreCard.name`).
     */
    name?: string;
    /** The name's grammatical gender, for the languages that agree with it. */
    gender?: CardGender;
    /** The one field under each card's name — who they belong with. */
    subtitle?: string;
    highlight: string[];
    filters?: string[];
  };
}

export type CardGender = "masculine" | "feminine";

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

/**
 * A mini game's key in `config.games`: `classic`, `value`, `hidden` (the
 * Blurred game), `zoomed`, or any id a universe gives its own games.
 */
export type GameId = string;
