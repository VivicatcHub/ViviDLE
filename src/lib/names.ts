/**
 * Character names in the player's language.
 *
 * Most universes call a character by one name whatever the language (Naruto
 * Uzumaki is Naruto Uzumaki in French), and add the French spellings as
 * search `aliases`. A universe whose characters genuinely change names from
 * one language to the next (Bulbasaur is Bulbizarre in French) lists the
 * field holding each language's name under `names` in its config:
 *
 *     "names": { "en": "nameEn", "fr": "nameFr" }
 *
 * A character without one of those fields is called by its `nameKey` in that
 * language too, so the data only spells out the names that differ. On load,
 * {@link localizeNames} fills every language's field and puts the player's
 * language's name in `nameKey`: the grid, the search box, the result card, the
 * Vivre Card, the share text, the tour and the backstage page, which all read
 * `nameKey`, then speak the player's language with no change of their own.
 * The search box still accepts every language's name (`search.ts`).
 *
 * Ids, storage keys and daily answers never depend on a name, so switching
 * language changes what a character is called, never who the answer is.
 */

// Runtime imports inside lib/ carry their extension so `node --test` can load
// these modules directly — it resolves ESM specifiers verbatim.
import { hasValue } from "./compare.ts";
import type { Character, DatasetConfig } from "./types";

type NameConfig = Pick<DatasetConfig, "nameKey" | "names">;

/** The languages a universe names its characters in, in config order; empty without `names`. */
export function nameLanguages(config: NameConfig): string[] {
  return Object.keys(config.names ?? {});
}

/**
 * `character`'s name in `language`: its field for that language, else its
 * `nameKey`. Reads raw and localised characters alike, since localising fills
 * every language's field before it touches `nameKey`.
 */
export function nameIn(
  character: Character,
  config: NameConfig,
  language: string,
): string {
  const field = config.names?.[language];
  const own = field ? character[field] : undefined;
  return String(
    hasValue(own) ? own : (character[config.nameKey] ?? character.id),
  );
}

/** Every name the character goes by across the universe's languages, without repeats. */
export function allNames(character: Character, config: NameConfig): string[] {
  return [
    ...new Set([
      String(character[config.nameKey] ?? character.id),
      ...nameLanguages(config).map((language) =>
        nameIn(character, config, language),
      ),
    ]),
  ];
}

/**
 * The roster as the player reads it in `language`: each character a copy with
 * every language's name field filled and `nameKey` set to `language`'s name.
 * The input comes back untouched when the universe has no `names`.
 */
export function localizeNames(
  characters: Character[],
  config: NameConfig,
  language: string,
): Character[] {
  const fields = config.names;
  if (!fields || Object.keys(fields).length === 0) return characters;
  return characters.map((character) => {
    const copy: Character = { ...character };
    for (const lang of Object.keys(fields))
      copy[fields[lang]] = nameIn(character, config, lang);
    if (fields[language]) copy[config.nameKey] = copy[fields[language]];
    return copy;
  });
}

/** What is wrong with a universe's `names`; empty when nothing is. Run by the tests. */
export function nameConfigErrors(config: NameConfig): string[] {
  const errors: string[] = [];
  for (const [language, field] of Object.entries(config.names ?? {})) {
    if (!/^[a-z]{2,3}(-[A-Za-z0-9]+)*$/.test(language))
      errors.push(`names: "${language}" is not a language code`);
    if (field === config.nameKey)
      errors.push(
        `names.${language}: "${field}" is the nameKey, which localising overwrites; name another field`,
      );
  }
  return errors;
}
