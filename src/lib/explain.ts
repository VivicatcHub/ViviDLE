/**
 * What a cell of the Classic grid means, in words: the pop-up a tap on a cell
 * opens. One cell at a time — it translates that cell's colour and arrow, it
 * doesn't add up the other guesses — except on a timeline field (the debut
 * arc), whose pop-up places the answer between the closest guesses so far.
 */

// Runtime imports inside lib/ carry their extension so `node --test` can load
// them as they are.
import { hasValue, ladderOf, toList, type CellResult } from "./compare.ts";
import type { AttributeDef, AttributeValue } from "./types";

/** Guessed values up to which the orange cell lists every possible answer. */
export const MAX_ENUMERATED = 3;

export interface Possibility {
  /** Values the answer holds for sure in this case. */
  values: string[];
  /** …and at least one more, not among the guessed ones. */
  more: boolean;
}

export type Explanation =
  /** Green. `empty`: both sides have nothing, which matches too. */
  | { kind: "correct"; empty: boolean }
  /** Red list: the answer holds none of these. */
  | { kind: "noneOf"; values: string[] }
  /** Red single value. */
  | { kind: "not"; value: string }
  /** Red ordinal with `ladders`: not this value, nor anything on its ladder. */
  | { kind: "otherLadder"; value: string }
  /** Red, the guess had nothing: the answer has something. */
  | { kind: "hasValue" }
  /** Red, the guess had something: the answer has nothing. */
  | { kind: "noValue" }
  /** Red with an arrow: the answer is above / below this value. */
  | { kind: "more" | "less"; value: string; ordinal: boolean }
  /** Orange, few values: every answer it can be. */
  | { kind: "oneOf"; options: Possibility[] }
  /** Orange, many values: some of these, not exactly all of them alone. */
  | { kind: "someOf"; values: string[] };

/** Every non-empty subset of `values`, smallest first, in their order. */
function subsets(values: string[]): string[][] {
  const out: string[][] = [];
  const count = 1 << values.length;
  for (let mask = 1; mask < count; mask += 1) {
    out.push(values.filter((_, i) => mask & (1 << i)));
  }
  return out.sort((a, b) => a.length - b.length);
}

/**
 * The answers an orange list allows: it shares at least one value with the
 * guess and isn't the very same set. For Fire, Water: Fire · Water · Fire + … ·
 * Water + … · Fire + Water + … — the exact subsets first, then those with more.
 */
export function partialPossibilities(values: string[]): Possibility[] {
  const all = subsets(values);
  const exact = all.filter((subset) => subset.length < values.length);
  return [
    ...exact.map((subset) => ({ values: subset, more: false })),
    ...all.map((subset) => ({ values: subset, more: true })),
  ];
}

export function explainCell(
  attribute: AttributeDef,
  guess: AttributeValue,
  result: CellResult,
): Explanation {
  const values = toList(guess);
  const isList = attribute.type === "list" || attribute.type === "symbols";

  if (result.state === "correct") return { kind: "correct", empty: !hasValue(guess) };

  if (result.state === "partial") {
    return values.length <= MAX_ENUMERATED
      ? { kind: "oneOf", options: partialPossibilities(values) }
      : { kind: "someOf", values };
  }

  if (result.hint) {
    return {
      kind: result.hint === "higher" ? "more" : "less",
      value: String(guess),
      ordinal: attribute.type === "ordinal",
    };
  }
  if (!hasValue(guess)) return { kind: "hasValue" };
  if (result.otherLadder) return { kind: "otherLadder", value: String(guess) };
  // A wrong list that held something: either the answer has none of them, or
  // it has nothing at all — "none of these" is true both ways.
  if (isList) return { kind: "noneOf", values };
  return { kind: "not", value: String(guess) };
}

/* ------------------------------------------------------------------------ */
/* Timeline                                                                 */
/* ------------------------------------------------------------------------ */

export interface Timeline {
  /** The closest guess later than the answer; null when none was. */
  later: string | null;
  /** At least one step between the answer and `later` (or the last step). */
  gapLater: boolean;
  /** The answer, once a guess found it; null until then. */
  answer: string | null;
  gapEarlier: boolean;
  /** The closest guess earlier than the answer. */
  earlier: string | null;
}

/**
 * Where the answer sits on an ordered field — the debut arc — between the
 * closest guesses on each side. The dots between say whether at least one
 * step lies in between, which the answer itself tells.
 */
export function timeline(
  attribute: AttributeDef,
  guesses: AttributeValue[],
  answer: AttributeValue,
): Timeline | null {
  const order = attribute.order ?? [];
  const target = order.indexOf(String(answer));
  if (target < 0) return null;

  let later = order.length;
  let earlier = -1;
  let found = false;
  for (const guess of guesses) {
    const index = order.indexOf(String(guess));
    if (index < 0) continue;
    if (index === target) found = true;
    else if (index > target) later = Math.min(later, index);
    else earlier = Math.max(earlier, index);
  }

  return {
    later: later < order.length ? order[later] : null,
    gapLater: later - target > 1,
    answer: found ? order[target] : null,
    gapEarlier: target - earlier > 1,
    earlier: earlier >= 0 ? order[earlier] : null,
  };
}

/* ------------------------------------------------------------------------ */
/* Hard: what all the rows say together                                     */
/* ------------------------------------------------------------------------ */

/** One row's cell in the column: what was guessed and how it scored. */
export interface ColumnCell {
  value: AttributeValue;
  result: CellResult;
}

/** Beyond this many possible answers, the pop-up sums them up instead. */
export const MAX_CANDIDATES = 13;
/** Guessed values past which subsets aren't even tried. */
const MAX_POOL = 10;
/** Ordinal steps listed between the bounds, at most. */
export const MAX_STEPS = 8;

export type ColumnSummary =
  /** A green cell elsewhere in the column: the answer is known. */
  | { kind: "known"; value: AttributeValue }
  /** Values the answer can't be (or hold), from every red cell. */
  | { kind: "excluded"; values: string[]; nonEmpty: boolean }
  /** Bounds from every arrow; `steps`: the ordinal entries left between. */
  | {
      kind: "between";
      above: string | null;
      below: string | null;
      ordinal: boolean;
      steps: string[] | null;
    }
  /** Every answer the orange and red cells together still allow. */
  | { kind: "candidates"; options: Possibility[]; excluded: string[] }
  /** Too many to list: what is sure, what may be, what is out. */
  | { kind: "summary"; sure: string[]; maybe: string[]; excluded: string[] };

const lower = (value: string) => value.toLowerCase();

function sameSet(a: string[], b: string[]): boolean {
  const set = new Set(b.map(lower));
  return a.length === b.length && a.every((v) => set.has(lower(v)));
}

/**
 * On Hard, a column's pop-up adds up every row: the answer if a row found it,
 * else what the red cells rule out, the tightest bounds the arrows give, or
 * the answers the orange cells still allow together.
 */
export function summarizeColumn(
  attribute: AttributeDef,
  cells: ColumnCell[],
): ColumnSummary | null {
  const known = cells.find((cell) => cell.result.state === "correct");
  if (known) return { kind: "known", value: known.value };

  if (attribute.type === "number" || attribute.type === "ordinal") {
    const ordinal = attribute.type === "ordinal";
    // An arrow only joins two values of one ladder, so every bound sits on
    // the answer's ladder (the whole `order` for an ordinal without ladders).
    const bound = cells.find((c) => c.result.hint)?.value;
    const order = (ordinal && bound != null ? ladderOf(attribute, bound) : null) ?? attribute.order ?? [];
    const rank = (value: AttributeValue) =>
      ordinal ? order.indexOf(String(value)) : Number(value);
    let above: AttributeValue = null; // the answer is above this
    let below: AttributeValue = null; // …and below this
    for (const { value, result } of cells) {
      if (result.hint === "higher" && (above == null || rank(value) > rank(above))) above = value;
      if (result.hint === "lower" && (below == null || rank(value) < rank(below))) below = value;
    }
    if (above == null && below == null) {
      const values = cells.filter((c) => hasValue(c.value)).map((c) => String(c.value));
      return { kind: "excluded", values: [...new Set(values)], nonEmpty: cells.some((c) => !hasValue(c.value)) };
    }
    let steps: string[] | null = null;
    if (ordinal) {
      const from = above == null ? 0 : rank(above) + 1;
      const to = below == null ? order.length : rank(below);
      const left = order.slice(from, to);
      steps = left.length <= MAX_STEPS ? left : null;
    }
    return {
      kind: "between",
      above: above == null ? null : String(above),
      below: below == null ? null : String(below),
      ordinal,
      steps,
    };
  }

  const isList = attribute.type === "list" || attribute.type === "symbols";
  const excluded = new Map<string, string>();
  let nonEmpty = false;
  for (const { value, result } of cells) {
    if (result.state !== "wrong") continue;
    if (!hasValue(value)) nonEmpty = true;
    for (const entry of toList(value)) excluded.set(lower(entry), entry);
  }
  const partials = cells.filter((c) => c.result.state === "partial").map((c) => toList(c.value));
  if (!isList || partials.length === 0) {
    return { kind: "excluded", values: [...excluded.values()], nonEmpty };
  }

  // The answer's values among those guessed (S), plus maybe others ("+ …").
  const pool = new Map<string, string>();
  for (const guess of partials) for (const entry of guess) if (!excluded.has(lower(entry))) pool.set(lower(entry), entry);
  const values = [...pool.values()];
  const out = [...excluded.values()];

  const allows = (subset: string[], more: boolean) =>
    partials.every((guess) => {
      const set = new Set(guess.map(lower));
      const shares = subset.some((v) => set.has(lower(v)));
      return shares && (more || !sameSet(subset, guess));
    });

  const options: Possibility[] = [];
  if (values.length <= MAX_POOL) {
    const all = subsets(values);
    for (const more of [false, true])
      for (const subset of all) if (allows(subset, more)) options.push({ values: subset, more });
  }
  if (options.length && options.length <= MAX_CANDIDATES) {
    return { kind: "candidates", options, excluded: out };
  }
  const sure = values.filter((v) => options.length > 0 && options.every((o) => o.values.includes(v)));
  const maybe = values.filter((v) => !sure.includes(v));
  return { kind: "summary", sure, maybe, excluded: out };
}
