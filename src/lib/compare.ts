import type { AttributeDef, AttributeValue, Character } from "./types";

export type CellState = "correct" | "partial" | "wrong";
export type CellHint = "higher" | "lower" | undefined;

export interface CellResult {
  state: CellState;
  /** Set on numeric/ordinal fields: which way the answer sits from the guess. */
  hint: CellHint;
  /**
   * An ordinal with `ladders`: the guess sits on a ladder and the answer
   * doesn't (another ladder, or a value standing alone), hence no arrow.
   */
  otherLadder?: boolean;
  /** Pretty, always-a-string rendering of the guessed value. */
  display: string;
}

export const UNKNOWN = "—";

export type ValueLocalizer = (value: string) => string;

const CANONICAL: ValueLocalizer = (value) => value;

/**
 * Does a character actually carry this attribute? Empty is null/undefined, the
 * empty string, or the empty list — the same three cases `formatValue` renders
 * as {@link UNKNOWN}. Games that lean on one field (a quote, an image) use this
 * to keep their answer pool to characters that can supply a real clue.
 */
export function hasValue(value: AttributeValue): boolean {
  return !(
    value == null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  );
}

export function toList(value: AttributeValue): string[] {
  if (value == null) return [];
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (value === "") return [];
  return [String(value)];
}

export function formatValue(
  value: AttributeValue,
  attribute: AttributeDef,
  localize: ValueLocalizer = CANONICAL,
): string {
  if (!hasValue(value)) return UNKNOWN;
  if (Array.isArray(value))
    return value.map((entry) => localize(String(entry))).join(", ");
  if (attribute.type === "number") {
    const number =
      attribute.format === "compact" && typeof value === "number"
        ? compactNumber(value, attribute.locale)
        : typeof value === "number" && !Number.isInteger(value)
          ? // A decimal in the player's language: 0.7 m, 0,7 m.
            new Intl.NumberFormat(attribute.locale ?? "en", {
              maximumFractionDigits: 2,
              useGrouping: false,
            }).format(value)
          : String(value);
    return attribute.unit ? `${number} ${attribute.unit}` : number;
  }
  return localize(String(value));
}

/** 3,000,000,000 → "3B" (en) / "3 Md" (fr); three significant digits. */
export function compactNumber(value: number, locale = "en"): string {
  return new Intl.NumberFormat(locale, {
    notation: "compact",
    maximumSignificantDigits: 3,
  }).format(value);
}

/**
 * The scale an ordinal value is compared on: its ladder when the attribute has
 * `ladders`, else the whole `order`; `null` for a value on none of them.
 */
export function ladderOf(
  attribute: AttributeDef,
  value: AttributeValue,
): string[] | null {
  const text = String(value);
  const scales = attribute.ladders ?? [attribute.order ?? []];
  return scales.find((ladder) => ladder.includes(text)) ?? null;
}

function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const normalized = new Set(b.map((v) => v.toLowerCase()));
  return a.every((v) => normalized.has(v.toLowerCase()));
}

function overlaps(a: string[], b: string[]): boolean {
  const normalized = new Set(b.map((v) => v.toLowerCase()));
  return a.some((v) => normalized.has(v.toLowerCase()));
}

export function compareAttribute(
  guess: Character,
  answer: Character,
  attribute: AttributeDef,
  localize: ValueLocalizer = CANONICAL,
): CellResult {
  const guessValue = guess[attribute.key];
  const answerValue = answer[attribute.key];
  const display = formatValue(guessValue, attribute, localize);

  if (attribute.type === "list" || attribute.type === "symbols") {
    const g = toList(guessValue);
    const a = toList(answerValue);
    if (g.length === 0 && a.length === 0)
      return { state: "correct", hint: undefined, display };
    if (sameSet(g, a)) return { state: "correct", hint: undefined, display };
    if (overlaps(g, a)) return { state: "partial", hint: undefined, display };
    return { state: "wrong", hint: undefined, display };
  }

  if (attribute.type === "number" || attribute.type === "ordinal") {
    const ordinal = attribute.type === "ordinal";
    // Two ordinal values compare on the ladder they share; on different
    // ladders (or none) they are just equal or not.
    const guessLadder = ordinal ? ladderOf(attribute, guessValue) : null;
    const answerLadder = ordinal ? ladderOf(attribute, answerValue) : null;
    const shared = guessLadder !== null && guessLadder === answerLadder;
    const g = ordinal
      ? shared
        ? guessLadder.indexOf(String(guessValue))
        : -1
      : Number(guessValue);
    const a = ordinal
      ? shared
        ? guessLadder.indexOf(String(answerValue))
        : -1
      : Number(answerValue);
    const comparable =
      Number.isFinite(g) && Number.isFinite(a) && g >= 0 && a >= 0;
    if (!comparable) {
      // One side is unknown/out of domain: fall back to plain equality.
      const state: CellState =
        String(guessValue) === String(answerValue) ? "correct" : "wrong";
      const otherLadder =
        !!attribute.ladders && state === "wrong" && guessLadder !== null;
      return otherLadder
        ? { state, hint: undefined, display, otherLadder }
        : { state, hint: undefined, display };
    }
    if (g === a) return { state: "correct", hint: undefined, display };
    return { state: "wrong", hint: a > g ? "higher" : "lower", display };
  }

  const state: CellState =
    String(guessValue ?? "")
      .trim()
      .toLowerCase() ===
    String(answerValue ?? "")
      .trim()
      .toLowerCase()
      ? "correct"
      : "wrong";
  return { state, hint: undefined, display };
}

export function compareCharacter(
  guess: Character,
  answer: Character,
  attributes: AttributeDef[],
  localize: ValueLocalizer = CANONICAL,
): CellResult[] {
  return attributes.map((attribute) =>
    compareAttribute(guess, answer, attribute, localize),
  );
}

export function resultsToEmoji(results: CellResult[]): string {
  return results
    .map((result) => {
      if (result.state === "correct") return "🟩";
      if (result.state === "partial") return "🟨";
      if (result.hint === "higher") return "🔼";
      if (result.hint === "lower") return "🔽";
      return "🟥";
    })
    .join("");
}
