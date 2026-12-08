import type { Character, DatasetConfig, Difficulty } from "./types";

export type DifficultySlug = "easy" | "hard";

export interface DifficultyDef {
  level: Difficulty;
  slug: DifficultySlug;
}

export const DIFFICULTIES: readonly DifficultyDef[] = [
  { level: 1, slug: "easy" },
  { level: 2, slug: "hard" },
] as const;

export const DEFAULT_DIFFICULTY: Difficulty = 1;

export function isDifficulty(value: unknown): value is Difficulty {
  return value === 1 || value === 2;
}

export function difficultyFromSlug(
  slug: string | undefined,
): Difficulty | null {
  const found = DIFFICULTIES.find((entry) => entry.slug === slug);
  return found ? found.level : null;
}

export function difficultyDef(level: Difficulty): DifficultyDef {
  return DIFFICULTIES.find((entry) => entry.level === level) as DifficultyDef;
}

export function difficultySlug(level: Difficulty): DifficultySlug {
  return difficultyDef(level).slug;
}

export function characterDifficulty(character: Character): Difficulty {
  return isDifficulty(character.difficulty) ? character.difficulty : 1;
}

export function charactersAt(
  characters: Character[],
  level: Difficulty,
): Character[] {
  return characters.filter(
    (character) => characterDifficulty(character) === level,
  );
}

type LevelConfig = Pick<DatasetConfig, "difficulty">;

/**
 * The levels a universe plays, lowest first: `difficulty.levels`, else Easy
 * and Hard. An Easy-only universe (`[1]`) has no level switch at all.
 */
export function universeLevels(config: LevelConfig): Difficulty[] {
  const declared = (config.difficulty?.levels ?? []).filter(isDifficulty);
  if (declared.length === 0) return DIFFICULTIES.map((entry) => entry.level);
  return [...new Set(declared)].sort((a, b) => a - b);
}

/** More than one level to choose from: the switch, the ladder, the level chips. */
export function hasLevelChoice(config: LevelConfig): boolean {
  return universeLevels(config).length > 1;
}

/**
 * Who a level's puzzles draw from — and accept as a guess. Usually the
 * characters rated at that level; with `hardIncludesEasy`, Hard takes Easy's
 * too. A level the universe doesn't play has nobody.
 */
export function levelRoster(
  config: LevelConfig,
  characters: Character[],
  level: Difficulty,
): Character[] {
  if (!universeLevels(config).includes(level)) return [];
  if (level === 2 && config.difficulty?.hardIncludesEasy)
    return characters.filter(
      (character) => characterDifficulty(character) <= 2,
    );
  return charactersAt(characters, level);
}

/** How many characters each level's puzzles draw from; 0 for a level not played. */
export function levelCounts(
  config: LevelConfig,
  characters: Character[],
): Record<Difficulty, number> {
  return {
    1: levelRoster(config, characters, 1).length,
    2: levelRoster(config, characters, 2).length,
  };
}

/** Characters by their own rating, whatever pool they also play in. */
export function difficultyCounts(
  characters: Character[],
): Record<Difficulty, number> {
  const counts: Record<Difficulty, number> = { 1: 0, 2: 0 };
  for (const character of characters)
    counts[characterDifficulty(character)] += 1;
  return counts;
}

export function unlockedThrough(
  finished: Record<Difficulty, boolean>,
  playable: Record<Difficulty, boolean>,
): Difficulty {
  let unlocked: Difficulty = 1;
  for (const level of [2] as const) {
    const below = (level - 1) as Difficulty;
    if (playable[below] && !finished[below]) break;
    unlocked = level;
  }
  return unlocked;
}
