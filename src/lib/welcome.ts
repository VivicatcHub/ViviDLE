/**
 * The welcome tour: shown once per universe, on the first visit, and again on
 * demand at `/<universe>/welcome`.
 */

// Runtime imports inside lib/ carry their extension so `node --test` can load
// them as they are.
import { clueStyle } from "./clues.ts";
import { compareCharacter, hasValue } from "./compare.ts";
import { levelRoster, universeLevels } from "./difficulty.ts";
import { gameList, type GameDef } from "./games.ts";
import type { Character, DatasetConfig, GameId } from "./types";

const PREFIX = "vividle";

const seenKey = (dataset: string) => `${PREFIX}:${dataset}:welcomed`;

/** `/naruto/welcome`: the address that replays the tour. */
export const WELCOME_SEGMENT = "welcome";

export function welcomePath(dataset: string): string {
  return `/${dataset}/${WELCOME_SEGMENT}`;
}

export function isWelcomePath(pathname: string): boolean {
  return new RegExp(`^/[^/]+/${WELCOME_SEGMENT}/?$`).test(pathname);
}

/**
 * Has this visitor been through the tour for `dataset`? Anyone who already
 * holds progress, stats or found characters there counts too: they played
 * before the tour existed and are no newcomer.
 */
export function hasSeenWelcome(
  dataset: string,
  storage: Pick<Storage, "getItem" | "key" | "length"> = localStorage,
): boolean {
  try {
    if (storage.getItem(seenKey(dataset))) return true;
    const own = `${PREFIX}:${dataset}:`;
    for (let i = 0; i < storage.length; i += 1) {
      if (storage.key(i)?.startsWith(own)) return true;
    }
  } catch {
    // No storage at all: showing the tour on every visit would be worse.
    return true;
  }
  return false;
}

export function markWelcomeSeen(dataset: string): void {
  try {
    localStorage.setItem(seenKey(dataset), "1");
  } catch {
    /* ignore */
  }
}

/** The characters the tour's little demos are played with. */
export interface DemoCast {
  /** The mystery character of every demo. */
  answer: Character;
  /** A wrong guess at it, near enough to light some cells. */
  guess: Character;
  /** The Classic columns the demo shows after the portrait. */
  columns: string[];
  /** The field the first value game's demo quotes. */
  valueKey: string | undefined;
  /** The field each value game's demo quotes, by game id. */
  clueKeys: Record<GameId, string | undefined>;
}

const DEMO_COLUMNS = 4;

/**
 * Two well-known characters for the demos, never one of `exclude` — today's
 * answers — so the tour cannot give a puzzle away. Picked by id, so the tour
 * looks the same from one visit to the next.
 */
export function pickDemoCast(
  config: DatasetConfig,
  characters: Character[],
  exclude: ReadonlySet<number>,
): DemoCast | null {
  const attributes = new Map(config.attributes.map((a) => [a.key, a]));
  const games = gameList(config);
  const columns = (
    games.find((game) => game.kind === "classic")?.settings.attributes ?? []
  )
    .filter((key) => {
      const type = attributes.get(key)?.type;
      return type && type !== "image" && key !== config.nameKey;
    })
    .slice(0, DEMO_COLUMNS);
  const pictured = (key: string) => (c: Character) => hasValue(c[key]);
  const imageKeys = [
    config.imageKey,
    ...games
      .filter((game) => game.kind === "image")
      .map((game) => game.settings.imageKey),
  ].filter((key): key is string => !!key);

  // The lowest level's names: the ones a newcomer is most likely to know.
  const pool = levelRoster(config, characters, universeLevels(config)[0])
    .filter((c) => !exclude.has(c.id))
    .filter(pictured(config.imageKey));

  const valueGames = games.filter((game) => game.kind === "value");
  const clueKey = (c: Character, game: GameDef) =>
    clueStyle(game).eligible?.(c, config) === false
      ? undefined
      : (game.settings.attributes ?? []).find((key) => hasValue(c[key]));
  const answer =
    pool.find(
      (c) =>
        imageKeys.every((key) => hasValue(c[key])) &&
        valueGames.every((game) => clueKey(c, game)),
    ) ??
    pool.find(
      (c) =>
        imageKeys.every((key) => hasValue(c[key])) &&
        valueGames.some((game) => clueKey(c, game)),
    ) ??
    pool.find((c) => imageKeys.every((key) => hasValue(c[key])));
  if (!answer) return null;

  const defs = columns
    .map((key) => attributes.get(key))
    .filter((a): a is NonNullable<typeof a> => !!a);

  // The most telling wrong guess: some cells green or yellow, at least one red.
  let guess: Character | null = null;
  let best = -1;
  for (const candidate of pool) {
    if (candidate.id === answer.id) continue;
    const states = compareCharacter(candidate, answer, defs).map(
      (r) => r.state,
    );
    if (!states.includes("wrong")) continue;
    const score =
      new Set(states).size * 10 + states.filter((s) => s !== "wrong").length;
    if (score > best) {
      best = score;
      guess = candidate;
    }
  }
  if (!guess) return null;

  const clueKeys = Object.fromEntries(
    valueGames.map((game) => [game.id, clueKey(answer, game)]),
  );
  return {
    answer,
    guess,
    columns,
    valueKey: valueGames.length ? clueKeys[valueGames[0].id] : undefined,
    clueKeys,
  };
}
