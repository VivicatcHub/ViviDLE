// The extension keeps this loadable by `node --test`, which resolves verbatim.
import { isDifficulty } from "./difficulty.ts";
import type { Difficulty, GameId } from "./types";

const PREFIX = "vividle";

export interface GameProgress {
  day: number;
  guesses: number[];
  status: "playing" | "won" | "lost";
}

export interface GameStats {
  played: number;
  streak: number;
  bestStreak: number;
  lastDay: number | null;
  distribution: Record<string, number>;
}

/** One finished puzzle, kept so the stats page can look at *when* it was played. */
export interface PlayRecord {
  day: number;
  won: boolean;
  /** Guesses spent — on a loss, how many were used before giving up. */
  guesses: number;
}

const emptyStats: GameStats = {
  played: 0,
  streak: 0,
  bestStreak: 0,
  lastDay: null,
  distribution: {},
};

/** Two years of daily puzzles per game and level — far more than any chart shows. */
const HISTORY_LIMIT = 730;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? ({ ...fallback, ...(JSON.parse(raw) as T) } as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

const progressKey = (dataset: string, game: GameId, difficulty: Difficulty) =>
  `${PREFIX}:${dataset}:${game}:d${difficulty}:progress`;
const statsKey = (dataset: string, game: GameId, difficulty: Difficulty) =>
  `${PREFIX}:${dataset}:${game}:d${difficulty}:stats`;
const historyKey = (dataset: string, game: GameId, difficulty: Difficulty) =>
  `${PREFIX}:${dataset}:${game}:d${difficulty}:history`;

export function loadProgress(
  dataset: string,
  game: GameId,
  difficulty: Difficulty,
  day: number,
): GameProgress {
  const fresh: GameProgress = { day, guesses: [], status: "playing" };
  const stored = read<GameProgress>(
    progressKey(dataset, game, difficulty),
    fresh,
  );
  return stored.day === day ? stored : fresh;
}

export function saveProgress(
  dataset: string,
  game: GameId,
  difficulty: Difficulty,
  progress: GameProgress,
): void {
  write(progressKey(dataset, game, difficulty), progress);
  notifyProgress();
}

const listeners = new Set<() => void>();

export function subscribeToProgress(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyProgress(): void {
  for (const listener of listeners) listener();
}

export function loadStats(
  dataset: string,
  game: GameId,
  difficulty: Difficulty,
): GameStats {
  return read<GameStats>(statsKey(dataset, game, difficulty), emptyStats);
}

function isPlayRecord(value: unknown): value is PlayRecord {
  const record = value as PlayRecord | null;
  return (
    typeof record === "object" &&
    record !== null &&
    Number.isFinite(record.day) &&
    typeof record.won === "boolean" &&
    Number.isFinite(record.guesses)
  );
}

export function loadHistory(
  dataset: string,
  game: GameId,
  difficulty: Difficulty,
): PlayRecord[] {
  try {
    const raw = localStorage.getItem(historyKey(dataset, game, difficulty));
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    // Anything hand-edited into the key is dropped rather than charted.
    return Array.isArray(parsed) ? parsed.filter(isPlayRecord) : [];
  } catch {
    return [];
  }
}

/**
 * The log a finished puzzle is appended to: one entry per day, oldest first,
 * with the far past dropped once the log is full.
 */
export function withRecord(
  history: PlayRecord[],
  record: PlayRecord,
): PlayRecord[] {
  const next = history.filter((entry) => entry.day !== record.day);
  next.push(record);
  next.sort((a, b) => a.day - b.day);
  return next.slice(-HISTORY_LIMIT);
}

export function recordResult(
  dataset: string,
  game: GameId,
  difficulty: Difficulty,
  day: number,
  won: boolean,
  guessCount: number,
): GameStats {
  const stats = loadStats(dataset, game, difficulty);
  if (stats.lastDay === day) return stats;

  const continuesStreak = stats.lastDay === day - 1;
  const next: GameStats = {
    played: stats.played + 1,
    streak: won ? (continuesStreak ? stats.streak : 0) + 1 : 0,
    bestStreak: stats.bestStreak,
    lastDay: day,
    distribution: { ...stats.distribution },
  };
  next.bestStreak = Math.max(stats.bestStreak, next.streak);
  if (won) {
    const bucket = String(guessCount);
    next.distribution[bucket] = (next.distribution[bucket] ?? 0) + 1;
  }
  write(statsKey(dataset, game, difficulty), next);
  write(
    historyKey(dataset, game, difficulty),
    withRecord(loadHistory(dataset, game, difficulty), {
      day,
      won,
      guesses: guessCount,
    }),
  );
  // The stats screen listens too, so a result lands there without a reload.
  notifyProgress();
  return next;
}

/**
 * Characters the player has already found (correctly guessed as the answer) in
 * this universe, across every game and level. Kept as one set per dataset so
 * the Vivre Card and the search can flag them — see `useFoundCharacters`.
 */
const foundKey = (dataset: string) => `${PREFIX}:${dataset}:found`;

export function loadFoundCharacters(dataset: string): Set<number> {
  try {
    const raw = localStorage.getItem(foundKey(dataset));
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return new Set(
      Array.isArray(parsed)
        ? parsed.filter((id): id is number => typeof id === "number")
        : [],
    );
  } catch {
    return new Set();
  }
}

export function markCharacterFound(dataset: string, id: number): void {
  const found = loadFoundCharacters(dataset);
  if (found.has(id)) return;
  found.add(id);
  write(foundKey(dataset), [...found]);
  notifyProgress();
}

const DATASET_KEY = `${PREFIX}:dataset`;

export function loadPreferredDataset(): string | null {
  try {
    return localStorage.getItem(DATASET_KEY);
  } catch {
    return null;
  }
}

export function savePreferredDataset(id: string): void {
  try {
    localStorage.setItem(DATASET_KEY, id);
  } catch {}
}

const DIFFICULTY_KEY = `${PREFIX}:difficulty`;

export function loadPreferredDifficulty(): Difficulty | null {
  try {
    const raw = Number(localStorage.getItem(DIFFICULTY_KEY));
    return isDifficulty(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function savePreferredDifficulty(difficulty: Difficulty): void {
  try {
    localStorage.setItem(DIFFICULTY_KEY, String(difficulty));
  } catch {}
}
