import type { Character, Difficulty } from "./types";

export type DifficultySlug = "easy" | "medium" | "hard";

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
  return value === 1 || value === 2 || value === 3;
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

export function difficultyCounts(
  characters: Character[],
): Record<Difficulty, number> {
  const counts: Record<Difficulty, number> = { 1: 0, 2: 0, 3: 0 };
  for (const character of characters)
    counts[characterDifficulty(character)] += 1;
  return counts;
}

export function unlockedThrough(
  finished: Record<Difficulty, boolean>,
  playable: Record<Difficulty, boolean>,
): Difficulty {
  let unlocked: Difficulty = 1;
  for (const level of [2, 3] as const) {
    const below = (level - 1) as Difficulty;
    if (playable[below] && !finished[below]) break;
    unlocked = level;
  }
  return unlocked;
}
