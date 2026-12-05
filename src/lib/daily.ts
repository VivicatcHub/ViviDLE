/**
 * Deterministic "one puzzle per day" picker.
 *
 * Every player sees the same character on the same calendar day, with no
 * network call and no server: the answer is derived from the day number.
 *
 * Characters are dealt out as a seeded permutation of the whole roster, one per
 * day. That guarantees the answer differs from yesterday's *and* that nothing
 * repeats until the entire roster has been used.
 */

const MS_PER_DAY = 86_400_000;

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Small, fast, seedable PRNG (mulberry32). */
function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledIndices(count: number, seed: number): number[] {
  const indices = Array.from({ length: count }, (_, i) => i);
  const random = makeRandom(seed);
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices;
}

/** Days elapsed since 1970-01-01, using the player's local calendar. */
export function dayNumberFor(date: Date = new Date()): number {
  const local = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor(local / MS_PER_DAY);
}

export function dayNumberFromISO(iso: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const [, y, m, d] = match;
  return Math.floor(Date.UTC(Number(y), Number(m) - 1, Number(d)) / MS_PER_DAY);
}

export function isoForDayNumber(day: number): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Weekday of a day number, 0 = Sunday. 1970-01-01 (day 0) was a Thursday. */
export function weekdayForDayNumber(day: number): number {
  return (((day + 4) % 7) + 7) % 7;
}

/**
 * A day number as human text — "23 Jul 2026", or "23 juil. 2026" in French.
 * Days are UTC midnights; `locale` defaults to the browser's.
 */
export function formatDayNumber(
  day: number,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" },
  locale?: string,
): string {
  return new Date(day * MS_PER_DAY).toLocaleDateString(locale, {
    ...options,
    timeZone: "UTC",
  });
}

/**
 * Deals already shuffled. Resolving a day replays every day before it (see
 * `answers.ts`), and the days of one cycle all share the same two deals.
 */
const permutations = new Map<string, number[]>();
const PERMUTATION_CACHE = 256;

function rawPermutation(seedKey: string, cycle: number, count: number): number[] {
  const key = `${seedKey}#${cycle}#${count}`;
  let permutation = permutations.get(key);
  if (!permutation) {
    permutation = shuffledIndices(count, hashString(`${seedKey}#${cycle}`));
    if (permutations.size >= PERMUTATION_CACHE) permutations.clear();
    permutations.set(key, permutation);
  }
  return permutation;
}

/**
 * One entry of the deal for a cycle.
 *
 * A fresh permutation can start with the same character the previous cycle
 * ended on, so swap the first two entries when that happens. The swap must be
 * applied for every position of the cycle — not just position 0 — or the two
 * characters involved would trade places mid-cycle. It deliberately never
 * touches the last entry, which is what keeps the check against the previous
 * cycle consistent (that cycle's own swap cannot have moved its last entry).
 */
function permutationEntry(
  seedKey: string,
  cycle: number,
  count: number,
  position: number,
): number {
  const permutation = rawPermutation(seedKey, cycle, count);
  const previousLast = rawPermutation(seedKey, cycle - 1, count)[count - 1];
  if (permutation[0] === previousLast && position < 2)
    return permutation[1 - position];
  return permutation[position];
}

/**
 * Index of the answer for `day`, guaranteed different from `day - 1`.
 */
export function dailyIndex(seedKey: string, count: number, day: number): number {
  if (count <= 0) return -1;
  if (count === 1) return 0;
  // With two characters the only non-repeating sequence is a strict alternation,
  // and the swap above (which would move the last entry) does not apply.
  if (count === 2) return (((day + hashString(seedKey)) % 2) + 2) % 2;

  const cycle = Math.floor(day / count);
  const position = ((day % count) + count) % count;
  return permutationEntry(seedKey, cycle, count, position);
}

/** Deterministic pick from a list of options for a given day (e.g. which field the Value game reveals). */
export function dailyPick<T>(seedKey: string, options: T[], day: number): T {
  if (options.length === 0) throw new Error(`dailyPick called with no options for "${seedKey}"`);
  const random = makeRandom(hashString(`${seedKey}@${day}`));
  return options[Math.floor(random() * options.length) % options.length];
}

/** Milliseconds until the next local midnight. */
export function msUntilNextDay(now: Date = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return next.getTime() - now.getTime();
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, "0")).join(":");
}
