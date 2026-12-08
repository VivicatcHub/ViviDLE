/**
 * The universe picker: its address, who counts as having been somewhere, and
 * what a universe's card says about today.
 *
 * Kept free of React so `node --test` can load it as it is.
 */

// Runtime imports inside lib/ carry their extension so `node --test` can load
// them as they are.
import { gameList, LEGACY_GAMES } from "./games.ts";
import type { GameProgress } from "./storage.ts";
import type { DatasetConfig, Difficulty } from "./types";
import { hasSeenWelcome } from "./welcome.ts";

const PREFIX = "vividle";

/** `/universes`: every universe, with its logo and today's progress. */
export const PICKER_SEGMENT = "universes";
export const PICKER_PATH = `/${PICKER_SEGMENT}`;

/**
 * Sub-paths an old universe-less bookmark may start with (`/game/value`);
 * they are sent on to the preferred universe with the rest of the path.
 */
export const LEGACY_SEGMENTS = [
  "game",
  "vivre-card",
  "stats",
  "welcome",
  "backstage",
  "updates",
] as const;

/**
 * First URL segments that can never be a universe id: the picker, and the
 * legacy bookmarks above. `test/datasets.test.ts` checks `index.json` against
 * this list.
 */
export const RESERVED_SEGMENTS: readonly string[] = [
  PICKER_SEGMENT,
  ...LEGACY_SEGMENTS,
];

export function isReservedSegment(segment: string): boolean {
  return RESERVED_SEGMENTS.includes(segment);
}

/** `/game/value`, `/stats`: a universe-less address worth keeping. */
export function isLegacyPath(pathname: string): boolean {
  return new RegExp(`^/(${LEGACY_SEGMENTS.join("|")})(/|$)`).test(pathname);
}

/* ------------------------------------------------------------------------ */
/* Visits                                                                   */
/* ------------------------------------------------------------------------ */

const VISITED_KEY = `${PREFIX}:visited`;
/** The last universe played, written by `savePreferredDataset`. */
const PREFERRED_KEY = `${PREFIX}:dataset`;

type Store = Pick<Storage, "getItem" | "key" | "length">;

function visitedList(storage: Pick<Storage, "getItem">): string[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(VISITED_KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

/**
 * Has this visitor ever opened `id`? Recorded on every visit since the picker
 * exists; before that, the last universe played, or anything stored under the
 * universe (progress, stats, found characters, the tour) counts too, so
 * existing players don't find every universe flagged new.
 *
 * One list under its own key, rather than a `vividle:<id>:` key: anything
 * under that prefix already means "has played here" to the welcome tour.
 */
export function hasVisited(id: string, storage: Store = localStorage): boolean {
  try {
    if (visitedList(storage).includes(id)) return true;
    if (storage.getItem(PREFERRED_KEY) === id) return true;
  } catch {
    // No storage at all: `hasSeenWelcome` says yes, so nothing reads "new".
  }
  return hasSeenWelcome(id, storage);
}

export function markVisited(
  id: string,
  storage: Pick<Storage, "getItem" | "setItem"> = localStorage,
): void {
  try {
    const list = visitedList(storage);
    if (list.includes(id)) return;
    storage.setItem(VISITED_KEY, JSON.stringify([...list, id]));
  } catch {
    /* ignore */
  }
}

/** Never been anywhere: the front door is the picker, not a universe. */
export function isFirstVisit(
  ids: readonly string[],
  storage: Store = localStorage,
): boolean {
  return !ids.some((id) => hasVisited(id, storage));
}

/**
 * The universes to badge "New": those never opened, but only for someone who
 * has opened another one. A first-time visitor has been nowhere, and a badge
 * on every card says nothing.
 */
export function newUniverses(
  ids: readonly string[],
  storage: Store = localStorage,
): Set<string> {
  const unseen = ids.filter((id) => !hasVisited(id, storage));
  return new Set(unseen.length < ids.length ? unseen : []);
}

/* ------------------------------------------------------------------------ */
/* Games and today's progress                                               */
/* ------------------------------------------------------------------------ */

/** A game as the picker needs it: its id (progress) and slug (URL). */
export interface UniverseGame {
  id: string;
  slug: string;
}

/** The app's four games, for a universe whose config isn't in yet. */
export const DEFAULT_GAMES: readonly UniverseGame[] = Object.entries(
  LEGACY_GAMES,
).map(([id, game]) => ({ id, slug: game.slug ?? id }));

/**
 * The games a universe offers, read from its `config.json` through the
 * engine's own reading (`gameList`), so legacy ids get their legacy slugs.
 * `fallback` when the config is missing or one the engine refuses.
 */
export function configGames(
  config: Pick<DatasetConfig, "games" | "id"> | null | undefined,
  fallback: readonly UniverseGame[] = DEFAULT_GAMES,
): UniverseGame[] {
  if (!config?.games || typeof config.games !== "object") return [...fallback];
  try {
    return gameList(config).map(({ id, slug }) => ({ id, slug }));
  } catch {
    return [...fallback];
  }
}

export interface LevelDay {
  /** Puzzles over today, won or given up. */
  over: number;
  won: number;
  total: number;
  /** At least one guess today, or a puzzle over. */
  started: boolean;
  /** One entry per game, in tab order. */
  games: Array<GameProgress["status"]>;
}

export interface UniverseDay {
  easy: LevelDay;
  hard: LevelDay;
  /**
   * Whether the card mentions Hard at all: once today's Easy puzzles are all
   * over (when the game itself first offers Hard), or as soon as a Hard
   * puzzle has been started. Never for a universe with nobody rated Hard.
   */
  showHard: boolean;
  /** Every puzzle the card shows is over. */
  done: boolean;
}

function levelDay(
  games: readonly string[],
  load: (game: string) => GameProgress,
): LevelDay {
  const statuses = games.map((game) => load(game));
  return {
    over: statuses.filter((p) => p.status !== "playing").length,
    won: statuses.filter((p) => p.status === "won").length,
    total: games.length,
    started: statuses.some(
      (p) => p.status !== "playing" || p.guesses.length > 0,
    ),
    games: statuses.map((p) => p.status),
  };
}

/** What a universe's card says about today. */
export function universeDay(
  games: readonly string[],
  load: (game: string, level: Difficulty) => GameProgress,
  hasHard = true,
): UniverseDay {
  const easy = levelDay(games, (game) => load(game, 1));
  const hard = levelDay(games, (game) => load(game, 2));
  const easyDone = easy.total > 0 && easy.over === easy.total;
  const showHard = hasHard && hard.total > 0 && (easyDone || hard.started);
  const hardDone = hard.over === hard.total;
  return {
    easy,
    hard,
    showHard,
    done: easyDone && (!showHard || hardDone),
  };
}

/* ------------------------------------------------------------------------ */
/* Where a card leads                                                       */
/* ------------------------------------------------------------------------ */

/**
 * Where picking `target` goes. From the landing (`from` null): the universe's
 * own front page. From another universe's page: the same page one segment
 * over (`/naruto/game/zoomed` → `/onepiece/game/zoomed`), without the
 * universe-bound `?character=` — or the universe's front page if it has no
 * such game. `games` is the target's list, `null` while it is unknown.
 */
export function pickerTarget(
  target: string,
  from: string | null | undefined,
  games: readonly UniverseGame[] | null,
): string {
  const root = `/${target}`;
  if (!from) return root;

  const [path, search = ""] = from.split("?");
  const segments = path.split("/").filter(Boolean);
  const [universe, ...rest] = segments;
  if (!universe || isReservedSegment(universe)) return root;
  if (universe === target) return from;

  if (rest[0] === "game" && rest[1] && games) {
    if (!games.some((game) => game.slug === rest[1])) return root;
  }

  const params = new URLSearchParams(search);
  // A character id only means something in the universe it came from.
  params.delete("character");
  const query = params.toString();
  const tail = rest.length ? `/${rest.join("/")}` : "";
  return `${root}${tail}${query ? `?${query}` : ""}`;
}

/** The universe a path belongs to, if it names one of `ids`. */
export function universeOf(
  path: string | null | undefined,
  ids: readonly string[],
): string | null {
  const first = path?.split(/[/?]/).filter(Boolean)[0];
  return first && ids.includes(first) ? first : null;
}
