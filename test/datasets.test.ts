import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { charactersAt, universeLevels } from "../src/lib/difficulty.ts";
import { gameConfigErrors } from "../src/lib/games.ts";
import { CLUE_PLACEHOLDER, resolveHintKey } from "../src/lib/hints.ts";
import { nameConfigErrors, nameIn, nameLanguages } from "../src/lib/names.ts";
import { normalize } from "../src/lib/search.ts";
import { parseHex } from "../src/lib/theme.ts";
import { isReservedSegment, PICKER_SEGMENT } from "../src/lib/universes.ts";
import type { Character, DatasetConfig, Difficulty } from "../src/lib/types.ts";

const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(`../public/data/${path}`, import.meta.url), "utf8"));

interface Index {
  default: string;
  datasets: { id: string; name: string; color?: string; counts?: { easy: number; hard: number } }[];
}

const index = read<Index>("index.json");

describe("index.json", () => {
  it("points `default` at a listed universe", () => {
    assert.ok(index.datasets.some((d) => d.id === index.default));
  });

  it("has unique ids, none of them a reserved address such as /universes", () => {
    const ids = index.datasets.map((d) => d.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(isReservedSegment(PICKER_SEGMENT));
    for (const id of ids) assert.ok(!isReservedSegment(id), `"${id}" is a reserved URL segment (src/lib/universes.ts)`);
  });

  it("lists every universe in the GitHub issue forms' universe menus", () => {
    const ids = index.datasets.map((d) => d.id).sort();
    for (const form of ["add-character.yml", "data-error.yml"]) {
      const text = readFileSync(new URL(`../.github/ISSUE_TEMPLATE/${form}`, import.meta.url), "utf8");
      const options = text.match(/^\s*options: \[([^\]]*)\]/m)?.[1].split(",").map((o) => o.trim()).sort();
      assert.deepEqual(options, ids, `.github/ISSUE_TEMPLATE/${form}: the universe dropdown`);
    }
  });

  it("keeps the picker's character counts in step with each characters.json", () => {
    for (const { id, counts } of index.datasets) {
      const characters = read<Character[]>(`${id}/characters.json`);
      const actual = { easy: charactersAt(characters, 1).length, hard: charactersAt(characters, 2).length };
      assert.deepEqual(counts, actual, `index.json: set "counts" of "${id}" to ${JSON.stringify(actual)}`);
    }
  });

  it("keeps 30° of hue between universes, clear of green/amber/red", () => {
    const hues = index.datasets.map((d) => parseHex(d.color ?? "")?.h).filter((h): h is number => h != null);
    const gap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
    for (let i = 0; i < hues.length; i += 1)
      for (let j = i + 1; j < hues.length; j += 1) assert.ok(gap(hues[i], hues[j]) >= 30, `${hues[i]} vs ${hues[j]}`);
  });
});

for (const { id } of index.datasets) {
  const config = read<DatasetConfig>(`${id}/config.json`);
  const characters = read<Character[]>(`${id}/characters.json`);
  const attributes = new Map(config.attributes.map((a) => [a.key, a]));

  describe(`${id}`, () => {
    it("names real fields for the card subtitle and the timeline", () => {
      const subtitle = config.vivreCard?.subtitle;
      if (subtitle) assert.ok(attributes.has(subtitle), subtitle);
      for (const attribute of config.attributes.filter((a) => a.timeline))
        assert.ok(attribute.type === "ordinal" && attribute.order?.length, `${attribute.key} must be an ordinal with an order`);
    });

    it("names its file on every character, with the gender French agrees with", () => {
      const card = config.vivreCard;
      assert.ok(card?.name?.trim(), `${id}: set vivreCard.name ("Vivre Card", "Pokédex"…)`);
      assert.ok(card?.gender === "masculine" || card?.gender === "feminine", `${id}: set vivreCard.gender`);
      for (const lang of config.locales ?? []) {
        const named = read<{ vivreCard?: { name?: string; gender?: string } }>(`${id}/i18n/${lang}.json`).vivreCard;
        if (named?.name) assert.ok(named.gender === "masculine" || named.gender === "feminine", `${id}/${lang}: a renamed card needs its gender`);
      }
    });

    it("has unique ids and unique searchable names", () => {
      assert.equal(new Set(characters.map((c) => c.id)).size, characters.length);
      const names = characters.map((c) => normalize(String(c[config.nameKey])));
      assert.equal(new Set(names).size, names.length);
      // Localised names (`names`): unique in every language too.
      assert.deepEqual(nameConfigErrors(config), []);
      for (const language of nameLanguages(config)) {
        const localized = characters.map((c) => normalize(nameIn(c, config, language)));
        const twice = localized.filter((name, i) => localized.indexOf(name) !== i);
        assert.deepEqual(twice, [], `${language} names used twice`);
      }
    });

    it("describes its games the way the engine reads them", () => {
      assert.deepEqual(gameConfigErrors(config), []);
    });

    it("rates every character, and leaves no level empty", () => {
      // Easy and Hard unless the universe declares otherwise (`difficulty.levels`).
      const levels = universeLevels(config);
      for (const c of characters) assert.ok(levels.includes(c.difficulty as Difficulty), `${c.id}: ${c.difficulty}`);
      for (const level of levels) assert.ok(charactersAt(characters, level).length > 0, `level ${level}`);
    });

    it("gives every character a portrait", () => {
      for (const c of characters) assert.ok(c[config.imageKey], String(c.id));
    });

    it("only references attributes it defines", () => {
      const used = [
        ...Object.values(config.games).flatMap((game) => game.attributes ?? []),
        ...Object.values(config.games).flatMap((game) => (game.imageKey ? [game.imageKey] : [])),
        ...(config.hints ?? []),
        // A key built on the clue ("{clue}Icon") must exist for every field the game draws its clue from.
        ...Object.values(config.games).flatMap((game) =>
          (game.hints ?? []).flatMap((key) =>
            key.includes(CLUE_PLACEHOLDER)
              ? (game.attributes ?? []).map((clue) => resolveHintKey(key, clue) as string)
              : [key],
          ),
        ),
        ...(config.vivreCard?.highlight ?? []),
        ...(config.vivreCard?.filters ?? []),
      ];
      for (const key of used) assert.ok(attributes.has(key), key);
    });

    it("keeps ordinal values inside their `order`", () => {
      for (const attribute of config.attributes) {
        if (attribute.type !== "ordinal") continue;
        const order = new Set(attribute.order);
        for (const c of characters) {
          const value = c[attribute.key];
          if (value == null || value === "" || value === "—") continue;
          assert.ok(order.has(String(value)), `${c.id}.${attribute.key} = ${value}`);
        }
      }
    });

    it("draws its `ladders` from `order`, each value on one ladder at most, in `order`'s sequence", () => {
      for (const attribute of config.attributes) {
        if (!attribute.ladders) continue;
        assert.equal(attribute.type, "ordinal", `${attribute.key}: ladders need an ordinal`);
        const order = attribute.order ?? [];
        const seen = new Set<string>();
        for (const ladder of attribute.ladders) {
          assert.ok(ladder.length >= 2, `${attribute.key}: a ladder of one value has no arrow to give`);
          for (const value of ladder) {
            assert.ok(order.includes(value), `${attribute.key}: ${value} is not in order`);
            assert.ok(!seen.has(value), `${attribute.key}: ${value} is on two ladders`);
            seen.add(value);
          }
          const positions = ladder.map((value) => order.indexOf(value));
          assert.deepEqual(positions, [...positions].sort((a, b) => a - b), `${attribute.key}: ${ladder}`);
        }
      }
    });

    for (const lang of config.locales ?? []) {
      it(`ships an ${lang} translation that never maps a value to itself`, () => {
        const i18n = read<{ attributes?: Record<string, string>; values?: Record<string, string> }>(`${id}/i18n/${lang}.json`);
        for (const key of Object.keys(i18n.attributes ?? {})) assert.ok(attributes.has(key), key);
        for (const [from, to] of Object.entries(i18n.values ?? {})) assert.notEqual(from, to, from);
      });
    }
  });
}
