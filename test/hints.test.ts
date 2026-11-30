import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { compactNumber, formatValue } from "../src/lib/compare.ts";
import { HINT_THRESHOLDS, pickHints } from "../src/lib/hints.ts";
import type { AttributeDef, Character, DatasetConfig } from "../src/lib/types.ts";

const attrs: AttributeDef[] = [
  { key: "status", label: "Status", type: "text" },
  { key: "age", label: "Age", type: "number" },
  { key: "occupation", label: "Occupation", type: "text" },
  { key: "rank", label: "Rank", type: "text" },
];
const map = Object.fromEntries(attrs.map((a) => [a.key, a]));
const config = { hints: ["status", "age", "occupation", "rank"] } as DatasetConfig;
const answer = { id: 1, status: "Alive", age: 19, occupation: "", rank: "Kage" } as Character;

describe("pickHints", () => {
  it("skips empty fields and caps at three, weakest first", () => {
    const hints = pickHints(answer, config, map, []);
    assert.deepEqual(hints.map((h) => h.attribute.key), ["status", "age", "rank"]);
    assert.deepEqual(hints.map((h) => h.unlocksAt), [...HINT_THRESHOLDS]);
  });

  it("never hints a field the game already shows", () => {
    const hints = pickHints(answer, config, map, ["status"]);
    assert.deepEqual(hints.map((h) => h.attribute.key), ["age", "rank"]);
  });
});

describe("compact bounties", () => {
  it("writes big numbers short, in the player's language", () => {
    assert.equal(compactNumber(3_000_000_000, "en"), "3B");
    assert.equal(compactNumber(1_111_000_000, "en"), "1.11B");
    assert.match(compactNumber(3_000_000_000, "fr"), /^3\sMd$/);
  });

  it("adds the unit", () => {
    const bounty: AttributeDef = { key: "bounty", label: "Bounty", type: "number", unit: "berries", format: "compact", locale: "en" };
    assert.equal(formatValue(330_000_000, bounty), "330M berries");
  });
});
