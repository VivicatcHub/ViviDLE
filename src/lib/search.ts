import type { Character, DatasetConfig } from "./types";

/** Lowercase and strip diacritics, so "Hyuga" finds "Hyūga". */
export function normalize(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function searchableTerms(character: Character, config: DatasetConfig): string[] {
  const name = String(character[config.nameKey] ?? character.id);
  const aliases = Array.isArray(character.aliases) ? character.aliases : [];
  return [name, ...aliases].map(normalize);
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
): Character[] {
  const needle = normalize(query);
  if (!needle) return [];

  const scored: Array<{ character: Character; score: number }> = [];
  for (const character of characters) {
    const terms = searchableTerms(character, config);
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
): Character | undefined {
  const needle = normalize(query);
  if (!needle) return undefined;
  return characters.find((character) =>
    searchableTerms(character, config).some((term) => term === needle),
  );
}
