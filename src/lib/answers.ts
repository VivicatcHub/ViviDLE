/**
 * Who each mini game asks about on a given day.
 *
 * Every game deals its own seeded permutation (see `daily.ts`), so left alone
 * two games could ask about the same character on the same day. From
 * {@link DISTINCT_FROM} on, the day's games are resolved together, in tab
 * order: the first game keeps its deal, and a later one that lands on a
 * character already taken today steps to the next entry of its own deal. The
 * step also skips the game's answer from the day before, so "never yesterday's
 * answer" still holds once a game has been displaced.
 *
 * Levels usually need no such care: a character belongs to exactly one
 * difficulty, so the Easy and Hard rosters never share anyone. A universe
 * whose Hard also draws from Easy (`hardIncludesEasy`) resolves Hard after
 * Easy, with the day's Easy answers already taken.
 */

// Runtime imports inside lib/ carry their extension so `node --test` can load
// these modules directly — it resolves ESM specifiers verbatim.
import { clueStyle } from "./clues.ts";
import { hasValue } from "./compare.ts";
import { dailyIndex, dailyPick, dayNumberFromISO } from "./daily.ts";
import { levelRoster, universeLevels } from "./difficulty.ts";
import { gameDef, gameIds } from "./games.ts";
import type { Character, DatasetConfig, Difficulty, GameId } from "./types";

/**
 * The first day the games of a day are kept apart. Earlier days keep the
 * answers they were played with, so no finished puzzle changes under a player.
 */
export const DISTINCT_FROM = dayNumberFromISO("2026-12-06") as number;

/** By game id; a game with nobody to ask about that day is missing. */
export type DayAnswers = Record<GameId, Character>;

/**
 * Lists derived from a roster, kept per roster array: resolving a day replays
 * every day before it, and these only change with the level or the field.
 */
const derived = new WeakMap<Character[], Map<string, unknown>>();

function remember<T>(characters: Character[], key: string, make: () => T): T {
  let entries = derived.get(characters);
  if (!entries) {
    entries = new Map();
    derived.set(characters, entries);
  }
  if (!entries.has(key)) entries.set(key, make());
  return entries.get(key) as T;
}

/** What the rosters of a universe depend on besides the characters. */
const poolKey = (config: DatasetConfig, difficulty: Difficulty) =>
  `${config.id}:d${difficulty}:${universeLevels(config).join("")}${config.difficulty?.hardIncludesEasy ? "+" : ""}`;

/** The level's roster, kept: every game of every day starts from it. */
function pool(config: DatasetConfig, characters: Character[], difficulty: Difficulty): Character[] {
  return remember(characters, `pool:${poolKey(config, difficulty)}`, () =>
    levelRoster(config, characters, difficulty),
  );
}

/**
 * The field a value game reveals on `day`. Fields no character at this level
 * fills are passed over, so the clue is never blank. Each value game draws on
 * its own seed (`<universe>:<game>-attribute`).
 */
export function valueAttributeKey(
  config: DatasetConfig,
  characters: Character[],
  game: GameId,
  difficulty: Difficulty,
  day: number,
): string | undefined {
  const keys = remember(characters, `value-keys:${game}:${poolKey(config, difficulty)}`, () => {
    const defined = new Set(config.attributes.map((attribute) => attribute.key));
    const known = (gameDef(config, game).settings.attributes ?? []).filter((key) => defined.has(key));
    const roster = pool(config, characters, difficulty);
    const stocked = known.filter((key) => roster.some((c) => hasValue(c[key])));
    return stocked.length ? stocked : known;
  });
  if (keys.length === 0) return undefined;
  return dailyPick(`${config.id}:${game}-attribute`, keys, day);
}

/** The image a picture game shows: its own `imageKey`, else the portrait. */
export function gameImageKey(config: DatasetConfig, game: GameId): string {
  return gameDef(config, game).settings.imageKey ?? config.imageKey;
}

/**
 * The characters one game can ask about — and accept as a guess — on `day`:
 * the level's roster, less anyone missing what the game shows.
 */
export function gameRoster(
  config: DatasetConfig,
  characters: Character[],
  game: GameId,
  difficulty: Difficulty,
  day: number,
): Character[] {
  const def = gameDef(config, game);
  const { kind } = def;
  const key =
    kind === "classic"
      ? null
      : kind === "value"
        ? valueAttributeKey(config, characters, game, difficulty, day)
        : gameImageKey(config, game);
  if (key === undefined) return [];
  // A clue that can't be about everyone (a name that reads the same in every
  // language) narrows its own game's roster.
  const eligible = kind === "value" ? clueStyle(def).eligible : undefined;
  const scope = eligible ? `:${game}` : "";
  return remember(characters, `roster:${poolKey(config, difficulty)}:${key ?? "*"}${scope}`, () => {
    const roster = pool(config, characters, difficulty);
    return roster.filter(
      (character) =>
        (key === null || hasValue(character[key])) && (!eligible || eligible(character, config)),
    );
  });
}

const seedKey = (dataset: string, game: GameId, difficulty: Difficulty) =>
  `${dataset}:${game}:d${difficulty}`;

/** Each game's own deal for `day`, with no regard for the others. */
function dealtAnswers(
  dataset: string,
  config: DatasetConfig,
  characters: Character[],
  difficulty: Difficulty,
  day: number,
): DayAnswers {
  const answers: DayAnswers = {};
  for (const game of gameIds(config)) {
    const roster = gameRoster(config, characters, game, difficulty, day);
    if (roster.length === 0) continue;
    answers[game] = roster[dailyIndex(seedKey(dataset, game, difficulty), roster.length, day)];
  }
  return answers;
}

function distinctAnswers(
  dataset: string,
  config: DatasetConfig,
  characters: Character[],
  difficulty: Difficulty,
  day: number,
  yesterday: DayAnswers,
  /** Characters already the answer of another level today. */
  elsewhere: ReadonlySet<number>,
): DayAnswers {
  const answers: DayAnswers = {};
  const taken = new Set<number>(elsewhere);
  for (const game of gameIds(config)) {
    const roster = gameRoster(config, characters, game, difficulty, day);
    const count = roster.length;
    if (count === 0) continue;
    const seed = seedKey(dataset, game, difficulty);
    const free = (character: Character) =>
      !taken.has(character.id) && character.id !== yesterday[game]?.id;

    // Walk the game's own deal forward from today…
    let pick: Character | undefined;
    for (let step = 0; step < count && !pick; step += 1) {
      const candidate = roster[dailyIndex(seed, count, day + step)];
      if (free(candidate)) pick = candidate;
    }
    // …then, should every step be blocked (a tiny roster), anyone free, and
    // as a last resort the deal itself: a repeat beats an empty game.
    pick ??= roster.find(free) ?? roster[dailyIndex(seed, count, day)];

    answers[game] = pick;
    taken.add(pick.id);
  }
  return answers;
}

/**
 * Resolved days, per roster array and level. A day depends on the one before
 * it, so days are resolved in order from {@link DISTINCT_FROM} and kept.
 */
const resolved = new WeakMap<Character[], Map<string, Map<number, DayAnswers>>>();

function memoFor(characters: Character[], key: string): Map<number, DayAnswers> {
  let byKey = resolved.get(characters);
  if (!byKey) {
    byKey = new Map();
    resolved.set(characters, byKey);
  }
  let days = byKey.get(key);
  if (!days) {
    days = new Map();
    byKey.set(key, days);
  }
  return days;
}

/** Hard shares its pool with Easy: keep it off the day's Easy answers. */
function sharedWithBelow(config: DatasetConfig, difficulty: Difficulty): Difficulty | null {
  return difficulty === 2 && config.difficulty?.hardIncludesEasy && universeLevels(config).includes(1)
    ? 1
    : null;
}

/**
 * Every game's answer on `day` at one level. `characters` must be the
 * universe's whole roster in id order, as the app loads it.
 */
export function dailyAnswers(
  dataset: string,
  config: DatasetConfig,
  characters: Character[],
  difficulty: Difficulty,
  day: number,
): DayAnswers {
  if (day < DISTINCT_FROM) return dealtAnswers(dataset, config, characters, difficulty, day);

  const memo = memoFor(
    characters,
    `${dataset}:${gameIds(config).join(",")}:${poolKey(config, difficulty)}`,
  );
  const cached = memo.get(day);
  if (cached) return cached;

  const below = sharedWithBelow(config, difficulty);
  const elsewhere = (current: number) =>
    below === null
      ? new Set<number>()
      : new Set(
          Object.values(dailyAnswers(dataset, config, characters, below, current)).map(
            (character) => character.id,
          ),
        );

  let yesterday = dealtAnswers(dataset, config, characters, difficulty, DISTINCT_FROM - 1);
  let result: DayAnswers = {};
  for (let current = DISTINCT_FROM; current <= day; current += 1) {
    result =
      memo.get(current) ??
      distinctAnswers(dataset, config, characters, difficulty, current, yesterday, elsewhere(current));
    memo.set(current, result);
    yesterday = result;
  }
  return result;
}
