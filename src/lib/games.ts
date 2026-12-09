/**
 * A universe's mini games, read from `config.games`.
 *
 * Each universe lists its own, in tab order: the key is the game's id, the
 * value says what it plays like (`kind`), and for a picture game how the
 * picture is hidden (`effect`). The id is what the URLs, the storage keys, the
 * stats and the daily seeds are built from, so a game keeps it for good.
 *
 * The four ids every universe started with need no `kind`: they default to
 * exactly what they always were, so `{"hidden": {"levels": 6}}` is still the
 * Blurred game at `/game/blurred`.
 */

// Runtime imports inside lib/ carry their extension so `node --test` can load
// these modules directly — it resolves ESM specifiers verbatim.
import { CLUE_STYLES } from "./clues.ts";
import type {
  DatasetConfig,
  GameConfig,
  GameId,
  GameKind,
  ImageEffect,
  ImageFit,
  ZoomAnchorMode,
} from "./types";

/**
 * Which of the app's generic words a game falls back on when its universe
 * doesn't name it: `games.<words>.label` and the tour's `welcome.<words>`.
 */
export type GameWords =
  "classic" | "value" | "hidden" | "zoomed" | "silhouette" | "picture";

export interface GameDef {
  id: GameId;
  /** The URL segment: `/<universe>/game/<slug>`. */
  slug: string;
  kind: GameKind;
  /** How the picture is hidden; `null` for a game without one. */
  effect: ImageEffect | null;
  /** How the picture fills its square (picture games). */
  fit: ImageFit;
  /** Misses it takes to reveal the picture (picture games). */
  levels: number;
  /** Where a zoom starts: a fixed point, or moved onto the drawing. */
  anchor: ZoomAnchorMode;
  /** A lucide icon name, kebab case; see `GameIcon`. */
  icon: string;
  words: GameWords;
  /** The game's own entry in `config.games`, as given. */
  settings: GameConfig;
}

/** What the original four ids mean when they don't say. */
export const LEGACY_GAMES: Readonly<Record<string, Readonly<GameConfig>>> = {
  classic: { kind: "classic" },
  value: { kind: "value" },
  hidden: { kind: "image", effect: "blur", slug: "blurred" },
  zoomed: { kind: "image", effect: "zoom" },
};

export const GAME_KINDS: readonly GameKind[] = ["classic", "value", "image"];
export const IMAGE_EFFECTS: readonly ImageEffect[] = [
  "blur",
  "zoom",
  "silhouette",
  "none",
];
export const IMAGE_FITS: readonly ImageFit[] = ["cover", "contain"];
export const ZOOM_ANCHOR_MODES: readonly ZoomAnchorMode[] = ["fixed", "opaque"];

/** Misses it takes to reveal a picture when the game doesn't say. */
export const DEFAULT_LEVELS = 6;

const EFFECT_WORDS: Record<ImageEffect, GameWords> = {
  blur: "hidden",
  zoom: "zoomed",
  silhouette: "silhouette",
  none: "picture",
};

const DEFAULT_ICONS: Record<GameWords, string> = {
  classic: "grid-3x3",
  value: "quote",
  hidden: "eye",
  zoomed: "zoom-in",
  silhouette: "contrast",
  picture: "image",
};

/** Ids and slugs: a letter, then letters, digits, `-` or `_`. Never all digits, so key order holds. */
const ID_PATTERN = /^[a-z][a-z0-9_-]*$/i;

/** A legacy id's defaults; nothing for any other id (`constructor` included). */
const legacyDefaults = (id: GameId): GameConfig | undefined =>
  Object.hasOwn(LEGACY_GAMES, id) ? LEGACY_GAMES[id] : undefined;

function define(id: GameId, given: GameConfig): GameDef {
  const settings = { ...legacyDefaults(id), ...given };
  const kind = settings.kind as GameKind;
  const effect = kind === "image" ? (settings.effect ?? "blur") : null;
  const words: GameWords = effect
    ? EFFECT_WORDS[effect]
    : (kind as "classic" | "value");
  return {
    id,
    slug: settings.slug ?? id,
    kind,
    effect,
    fit: settings.fit ?? "cover",
    levels: settings.levels ?? DEFAULT_LEVELS,
    anchor: settings.anchor ?? "fixed",
    icon: settings.icon ?? DEFAULT_ICONS[words],
    words,
    settings: given,
  };
}

/**
 * What is wrong with a universe's `games`, one sentence per problem; empty
 * when nothing is. The tests run it on every bundled universe.
 */
export function gameConfigErrors(
  config: Pick<DatasetConfig, "games">,
): string[] {
  const errors: string[] = [];
  const entries = Object.entries(config.games ?? {});
  if (entries.length === 0) errors.push("no game at all");
  const slugs = new Set<string>();
  for (const [id, given] of entries) {
    const settings = { ...legacyDefaults(id), ...given };
    if (!ID_PATTERN.test(id))
      errors.push(`${id}: ids are a letter, then letters, digits, - or _`);
    if (!settings.kind) errors.push(`${id}: says no "kind"`);
    else if (!GAME_KINDS.includes(settings.kind))
      errors.push(`${id}: unknown kind "${settings.kind}"`);
    if (settings.effect !== undefined) {
      if (settings.kind !== "image")
        errors.push(`${id}: only a picture game has an "effect"`);
      else if (!IMAGE_EFFECTS.includes(settings.effect))
        errors.push(`${id}: unknown effect "${settings.effect}"`);
    }
    if (settings.clue !== undefined) {
      if (settings.kind !== "value")
        errors.push(`${id}: only a value game has a "clue"`);
      else if (!(settings.clue in CLUE_STYLES))
        errors.push(`${id}: unknown clue "${settings.clue}"`);
    }
    if (settings.anchor !== undefined) {
      if (settings.kind !== "image" || (settings.effect ?? "blur") !== "zoom")
        errors.push(`${id}: only a zoom game has an "anchor"`);
      else if (!ZOOM_ANCHOR_MODES.includes(settings.anchor))
        errors.push(`${id}: unknown anchor "${settings.anchor}"`);
    }
    if (settings.fit !== undefined && !IMAGE_FITS.includes(settings.fit))
      errors.push(`${id}: unknown fit "${settings.fit}"`);
    if (
      settings.levels !== undefined &&
      !(Number.isInteger(settings.levels) && settings.levels > 0)
    )
      errors.push(`${id}: "levels" must be a whole number above 0`);
    if (
      (settings.kind === "classic" || settings.kind === "value") &&
      !settings.attributes?.length
    )
      errors.push(`${id}: a ${settings.kind} game needs "attributes"`);
    const slug = settings.slug ?? id;
    if (!ID_PATTERN.test(slug))
      errors.push(`${id}: slug "${slug}" is not URL-safe`);
    if (slugs.has(slug)) errors.push(`${id}: slug "${slug}" is taken`);
    slugs.add(slug);
  }
  return errors;
}

const lists = new WeakMap<object, readonly GameDef[]>();

/**
 * The universe's games, in tab order — the order of `config.games`. Throws on
 * a config `gameConfigErrors` objects to: a universe can't half-work.
 */
export function gameList(
  config: Pick<DatasetConfig, "games" | "id">,
): readonly GameDef[] {
  const cached = lists.get(config.games);
  if (cached) return cached;
  const errors = gameConfigErrors(config);
  if (errors.length)
    throw new Error(`"${config.id}" games: ${errors.join("; ")}`);
  const list = Object.entries(config.games).map(([id, given]) =>
    define(id, given),
  );
  lists.set(config.games, list);
  return list;
}

/** The ids alone, in tab order. */
export function gameIds(config: Pick<DatasetConfig, "games" | "id">): GameId[] {
  return gameList(config).map((game) => game.id);
}

/** The games of one kind, in tab order. */
export function gamesOfKind(
  config: Pick<DatasetConfig, "games" | "id">,
  kind: GameKind,
): readonly GameDef[] {
  return gameList(config).filter((game) => game.kind === kind);
}

export function gameFromSlug(
  config: Pick<DatasetConfig, "games" | "id">,
  slug: string | undefined,
): GameDef | null {
  return gameList(config).find((game) => game.slug === slug) ?? null;
}

/** One game by id. Throws on an id the universe doesn't have. */
export function gameDef(
  config: Pick<DatasetConfig, "games" | "id">,
  id: GameId,
): GameDef {
  const found = gameList(config).find((game) => game.id === id);
  if (!found) throw new Error(`"${config.id}" has no game "${id}"`);
  return found;
}

/** The fields a classic or value game names in `attributes`. */
export function gameAttributes(
  config: Pick<DatasetConfig, "games" | "id">,
  id: GameId,
): string[] {
  return gameDef(config, id).settings.attributes ?? [];
}
