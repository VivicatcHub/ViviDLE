import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { universeLevels } from "../src/lib/difficulty.ts";
import { surpriseAttribute, surpriseCandidates } from "../src/lib/surprise.ts";
import type { Character, DatasetConfig } from "../src/lib/types.ts";

const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(`../public/data/${path}`, import.meta.url), "utf8"));
const index = read<{ datasets: { id: string }[] }>("index.json");

for (const { id } of index.datasets) {
  const config = read<DatasetConfig>(`${id}/config.json`);
  const characters = read<Character[]>(`${id}/characters.json`);

  // The Surprise column is Hard's: an Easy-only universe never draws one.
  if (!universeLevels(config).includes(2)) continue;

  describe(`Surprise · ${id}`, () => {
    it("only draws fields the grid hides, never a picture, the name or the Value clue", () => {
      const keys = surpriseCandidates(config).map((a) => a.key);
      assert.ok(keys.length > 0);
      for (const key of keys) {
        for (const game of Object.values(config.games)) assert.ok(!(game.attributes ?? []).includes(key), key);
        assert.notEqual(key, config.nameKey);
      }
    });

    it("keeps a row's field for the day, and varies it across rows and days", () => {
      const seen = new Set<string>();
      for (const character of characters.slice(0, 40)) {
        const field = surpriseAttribute(config, character, 20_800)?.key;
        assert.equal(field, surpriseAttribute(config, character, 20_800)?.key);
        if (field) seen.add(field);
      }
      assert.ok(seen.size > 1, [...seen].join());
      const days = new Set([0, 1, 2, 3, 4, 5].map((d) => surpriseAttribute(config, characters[0], 20_800 + d)?.key));
      assert.ok(days.size > 1);
    });
  });
}
