/**
 * Everything the stats page counts.
 *
 * Two independent halves, and they are independent on purpose:
 *
 * - *Play* stats fold the per-(game, difficulty) records the games write into
 *   whatever slice the reader asked for. Nothing here writes.
 * - *Roster* stats are a pure function of the dataset, so a universe has a page
 *   worth reading before a single puzzle has been finished.
 */

// Runtime imports inside lib/ carry their extension so `node --test` can load
// these modules directly — it resolves ESM specifiers verbatim.
import { toList, UNKNOWN } from "./compare.ts";
import type { GameStats, PlayRecord } from "./storage";
import type {
  AttributeDef,
  Character,
  DatasetConfig,
  Difficulty,
  GameId,
} from "./types";

/** Everything stored about one game at one difficulty. */
export interface StatsCell {
  game: GameId;
  difficulty: Difficulty;
  stats: GameStats;
  history: PlayRecord[];
}

export interface Bucket {
  /** Guesses it took. */
  guesses: number;
  count: number;
}

export interface Totals {
  played: number;
  wins: number;
  losses: number;
  /** null when nothing is finished yet — there is no honest 0% to show. */
  winRate: number | null;
  averageGuesses: number | null;
  fastest: number | null;
  slowest: number | null;
  /** Wins on the very first guess. */
  perfect: number;
  /** Guesses spent on wins — losses aren't in the distribution. */
  guessesSpent: number;
  /** One entry per guess count from 1 to the slowest win, gaps included. */
  distribution: Bucket[];
  currentStreak: number;
  bestStreak: number;
}

/**
 * A streak is only alive if the last puzzle it counted was today or yesterday —
 * the stored number is what it was on `lastDay`, and a missed day silently
 * broke it. `recordResult` applies the same rule when the next result lands.
 */
export function liveStreak(stats: GameStats, today: number): number {
  if (stats.lastDay === null) return 0;
  return stats.lastDay >= today - 1 ? stats.streak : 0;
}

function bucketize(counts: Map<number, number>): Bucket[] {
  const slowest = Math.max(0, ...counts.keys());
  return Array.from({ length: slowest }, (_, index) => ({
    guesses: index + 1,
    count: counts.get(index + 1) ?? 0,
  }));
}

export function totalsFor(cells: StatsCell[], today: number): Totals {
  const counts = new Map<number, number>();
  let played = 0;
  let currentStreak = 0;
  let bestStreak = 0;

  for (const cell of cells) {
    played += cell.stats.played;
    currentStreak = Math.max(currentStreak, liveStreak(cell.stats, today));
    bestStreak = Math.max(bestStreak, cell.stats.bestStreak);
    for (const [key, count] of Object.entries(cell.stats.distribution)) {
      const guesses = Number(key);
      if (!Number.isInteger(guesses) || guesses < 1 || count <= 0) continue;
      counts.set(guesses, (counts.get(guesses) ?? 0) + count);
    }
  }

  const distribution = bucketize(counts);
  const wins = distribution.reduce((total, bucket) => total + bucket.count, 0);
  const guessesSpent = distribution.reduce(
    (total, bucket) => total + bucket.guesses * bucket.count,
    0,
  );
  const solved = distribution.filter((bucket) => bucket.count > 0);

  return {
    played,
    wins,
    // A distribution wider than `played` would mean tampered storage; clamp so
    // the page never shows a negative loss count.
    losses: Math.max(0, played - wins),
    winRate: played > 0 ? wins / played : null,
    averageGuesses: wins > 0 ? guessesSpent / wins : null,
    fastest: solved[0]?.guesses ?? null,
    slowest: solved[solved.length - 1]?.guesses ?? null,
    perfect: counts.get(1) ?? 0,
    guessesSpent,
    distribution,
    currentStreak,
    bestStreak,
  };
}

export interface DayActivity {
  day: number;
  finished: number;
  won: number;
}

/** One entry per day anything was finished, for the activity heatmap. */
export function activityByDay(cells: StatsCell[]): Map<number, DayActivity> {
  const days = new Map<number, DayActivity>();
  for (const cell of cells) {
    for (const record of cell.history) {
      const entry = days.get(record.day) ?? {
        day: record.day,
        finished: 0,
        won: 0,
      };
      entry.finished += 1;
      if (record.won) entry.won += 1;
      days.set(record.day, entry);
    }
  }
  return days;
}

export interface HistorySpan {
  /** Days on which at least one puzzle was finished. */
  daysPlayed: number;
  firstDay: number | null;
  lastDay: number | null;
  /** Longest run of consecutive days with any puzzle finished. */
  longestRun: number;
}

export function historySpan(days: Map<number, DayActivity>): HistorySpan {
  const sorted = [...days.keys()].sort((a, b) => a - b);
  let longestRun = 0;
  let run = 0;
  for (let index = 0; index < sorted.length; index += 1) {
    run = index > 0 && sorted[index] === sorted[index - 1] + 1 ? run + 1 : 1;
    longestRun = Math.max(longestRun, run);
  }
  return {
    daysPlayed: sorted.length,
    firstDay: sorted[0] ?? null,
    lastDay: sorted[sorted.length - 1] ?? null,
    longestRun,
  };
}

export interface ValueCount {
  value: string;
  count: number;
}

export interface NumericSummary {
  min: number;
  max: number;
  mean: number;
  median: number;
}

export interface AttributeInsight {
  attribute: AttributeDef;
  /** Characters that have any value for it. */
  filled: number;
  distinct: number;
  /** The most common values, most common first. */
  top: ValueCount[];
  /** Only on numeric attributes. */
  numeric: NumericSummary | null;
}

function summarize(values: number[]): NumericSummary | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return {
    min: sorted[0],
    max: sorted[sorted.length - 1],
    mean: sorted.reduce((total, value) => total + value, 0) / sorted.length,
    median:
      sorted.length % 2 === 0
        ? (sorted[middle - 1] + sorted[middle]) / 2
        : sorted[middle],
  };
}

/**
 * How the roster is made up, attribute by attribute: how complete each field
 * is, how many values it takes, and which ones dominate.
 *
 * The portrait and the name are skipped — one has no values to count and the
 * other is distinct by construction.
 */
export function rosterInsights(
  characters: Character[],
  config: DatasetConfig,
): AttributeInsight[] {
  return config.attributes
    .filter(
      (attribute) =>
        attribute.type !== "image" && attribute.key !== config.nameKey,
    )
    .map((attribute) => {
      const counts = new Map<string, number>();
      const numbers: number[] = [];
      let filled = 0;

      for (const character of characters) {
        const values = toList(character[attribute.key]).filter(
          (value) => value !== UNKNOWN,
        );
        if (values.length === 0) continue;
        filled += 1;
        for (const value of values) {
          counts.set(value, (counts.get(value) ?? 0) + 1);
        }
        if (attribute.type === "number") {
          const parsed = Number(values[0]);
          if (Number.isFinite(parsed)) numbers.push(parsed);
        }
      }

      const top = [...counts.entries()]
        .map(([value, count]) => ({ value, count }))
        // Ties broken alphabetically so the order is stable between renders.
        .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));

      return {
        attribute,
        filled,
        distinct: counts.size,
        top,
        numeric: attribute.type === "number" ? summarize(numbers) : null,
      };
    });
}
