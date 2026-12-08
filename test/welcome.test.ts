import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { dailyAnswers } from "../src/lib/answers.ts";
import { dayNumberFromISO } from "../src/lib/daily.ts";
import { characterDifficulty, universeLevels } from "../src/lib/difficulty.ts";
import {
  hasSeenWelcome,
  isWelcomePath,
  pickDemoCast,
  welcomePath,
} from "../src/lib/welcome.ts";
import type { Character, DatasetConfig } from "../src/lib/types.ts";

const read = <T>(path: string): T =>
  JSON.parse(readFileSync(new URL(`../public/data/${path}`, import.meta.url), "utf8"));

function storage(entries: Record<string, string>) {
  const keys = Object.keys(entries);
  return {
    length: keys.length,
    key: (i: number) => keys[i] ?? null,
    getItem: (key: string) => entries[key] ?? null,
  };
}

describe("welcome tour", () => {
  it("replays at /<universe>/welcome", () => {
    assert.equal(welcomePath("naruto"), "/naruto/welcome");
    assert.ok(isWelcomePath("/naruto/welcome"));
    assert.ok(isWelcomePath("/onepiece/welcome/"));
    assert.ok(!isWelcomePath("/naruto/game/classic"));
    assert.ok(!isWelcomePath("/welcome"));
  });

  it("shows once per universe, and never to someone who already played there", () => {
    assert.ok(!hasSeenWelcome("naruto", storage({})));
    assert.ok(hasSeenWelcome("naruto", storage({ "vividle:naruto:welcomed": "1" })));
    assert.ok(!hasSeenWelcome("onepiece", storage({ "vividle:naruto:welcomed": "1" })));
    assert.ok(hasSeenWelcome("naruto", storage({ "vividle:naruto:classic:d1:stats": "{}" })));
    // App-wide settings say nothing about a universe.
    assert.ok(!hasSeenWelcome("naruto", storage({ "vividle:lang": "fr", "vividle:dataset": "naruto" })));
  });

  const index = read<{ datasets: { id: string }[] }>("index.json");
  const day = dayNumberFromISO("2026-12-06") as number;

  for (const { id } of index.datasets) {
    it(`casts ${id}'s demos from Easy characters, never from today's answers`, () => {
      const config = read<DatasetConfig>(`${id}/config.json`);
      const characters = read<Character[]>(`${id}/characters.json`).sort((a, b) => a.id - b.id);
      const today = new Set<number>();
      for (const level of universeLevels(config)) {
        for (const c of Object.values(dailyAnswers(id, config, characters, level, day))) today.add(c.id);
      }
      const cast = pickDemoCast(config, characters, today);
      assert.ok(cast, "no cast");
      assert.ok(!today.has(cast.answer.id) && !today.has(cast.guess.id));
      assert.notEqual(cast.answer.id, cast.guess.id);
      assert.equal(characterDifficulty(cast.answer), 1);
      assert.equal(characterDifficulty(cast.guess), 1);
      assert.ok(cast.columns.length > 0 && cast.columns.length <= 4);
      assert.ok(cast.valueKey, "no value clue");
    });
  }
});
