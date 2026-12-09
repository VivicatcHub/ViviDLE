// Runtime imports inside lib/ carry their extension so `node --test` can load
// these modules directly — it resolves ESM specifiers verbatim.
import { allNames } from "./names.ts";
import type { Character, DatasetConfig } from "./types";

/**
 * Lowercase and strip diacritics, so "Hyuga" finds "Hyūga". ♀ and ♂ stay:
 * they are all that tells Nidoran♀ from Nidoran♂.
 */
export function normalize(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s♀♂]/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export interface SearchOptions {
  /**
   * Accept the displayed name only: no other language's name, no alias. For a
   * game whose clue is another name of the answer (its name in the other
   * language), which typing back would otherwise win.
   */
  nameOnly?: boolean;
}

/**
 * Normalised terms per character object, so a 1,000-strong roster isn't
 * normalised again on every keystroke. A language switch loads a fresh config
 * and a fresh roster, so it starts a fresh cache.
 */
const termCache = new WeakMap<
  DatasetConfig,
  WeakMap<Character, { all: string[]; own: string[] }>
>();

function searchableTerms(
  character: Character,
  config: DatasetConfig,
  options: SearchOptions = {},
): string[] {
  let cache = termCache.get(config);
  if (!cache) {
    cache = new WeakMap();
    termCache.set(config, cache);
  }
  let terms = cache.get(character);
  if (!terms) {
    const own = [normalize(characterName(character, config))];
    const aliases = Array.isArray(character.aliases) ? character.aliases : [];
    const all = [
      ...new Set([...own, ...[...allNames(character, config), ...aliases].map(normalize)]),
    ];
    terms = { all, own };
    cache.set(character, terms);
  }
  return options.nameOnly ? terms.own : terms.all;
}

export function characterName(character: Character, config: DatasetConfig): string {
  return String(character[config.nameKey] ?? character.id);
}

/**
 * Rank matches: prefix of the full name first, then prefix of any word,
 * then anything containing the query.
 */
export function searchCharacters(
  characters: Character[],
  config: DatasetConfig,
  query: string,
  limit = 8,
  options: SearchOptions = {},
): Character[] {
  const needle = normalize(query);
  if (!needle) return [];

  const scored: Array<{ character: Character; score: number }> = [];
  for (const character of characters) {
    const terms = searchableTerms(character, config, options);
    let best = Infinity;
    for (const term of terms) {
      if (term.startsWith(needle)) best = Math.min(best, 0);
      else if (term.split(" ").some((word) => word.startsWith(needle))) best = Math.min(best, 1);
      else if (term.includes(needle)) best = Math.min(best, 2);
    }
    if (best < Infinity) scored.push({ character, score: best });
  }

  return scored
    .sort(
      (a, b) =>
        a.score - b.score ||
        characterName(a.character, config).localeCompare(characterName(b.character, config)),
    )
    .slice(0, limit)
    .map((entry) => entry.character);
}

/** Exact-ish lookup used when the player hits Enter without picking a suggestion. */
export function findCharacter(
  characters: Character[],
  config: DatasetConfig,
  query: string,
  options: SearchOptions = {},
): Character | undefined {
  const needle = normalize(query);
  if (!needle) return undefined;
  return characters.find((character) =>
    searchableTerms(character, config, options).some((term) => term === needle),
  );
}
