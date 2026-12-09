import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { compareAttribute, formatValue, resultsToEmoji, UNKNOWN } from "../src/lib/compare.ts";
import { normalize } from "../src/lib/search.ts";
import type { AttributeDef, Character } from "../src/lib/types.ts";

const char = (fields: Partial<Character>): Character => ({ id: 0, ...fields }) as Character;

const text: AttributeDef = { key: "village", label: "Village", type: "text" };
const list: AttributeDef = { key: "tags", label: "Tags", type: "list" };
const number: AttributeDef = { key: "age", label: "Age", type: "number", unit: "years" };
const ordinal: AttributeDef = {
  key: "rank",
  label: "Rank",
  type: "ordinal",
  order: ["Genin", "Chūnin", "Jōnin", "Kage"],
};

describe("compareAttribute", () => {
  it("text: green on a case-insensitive match, red otherwise", () => {
    assert.equal(compareAttribute(char({ village: "konoha" }), char({ village: "Konoha" }), text).state, "correct");
    assert.equal(compareAttribute(char({ village: "Suna" }), char({ village: "Konoha" }), text).state, "wrong");
  });

  it("list: green for the same set, yellow for an overlap, red for none", () => {
    const answer = char({ tags: ["A", "B"] });
    assert.equal(compareAttribute(char({ tags: ["b", "a"] }), answer, list).state, "correct");
    assert.equal(compareAttribute(char({ tags: ["A", "C"] }), answer, list).state, "partial");
    assert.equal(compareAttribute(char({ tags: ["C"] }), answer, list).state, "wrong");
    assert.equal(compareAttribute(char({ tags: [] }), char({ tags: [] }), list).state, "correct");
  });

  it("number: arrows point towards the answer", () => {
    const answer = char({ age: 30 });
    assert.deepEqual(compareAttribute(char({ age: 12 }), answer, number).hint, "higher");
    assert.deepEqual(compareAttribute(char({ age: 50 }), answer, number).hint, "lower");
    assert.equal(compareAttribute(char({ age: 30 }), answer, number).state, "correct");
  });

  it("ordinal: compares positions in `order`", () => {
    const answer = char({ rank: "Jōnin" });
    const result = compareAttribute(char({ rank: "Genin" }), answer, ordinal);
    assert.equal(result.state, "wrong");
    assert.equal(result.hint, "higher");
    assert.equal(compareAttribute(char({ rank: "Kage" }), answer, ordinal).hint, "lower");
  });

  it("ordinal with ladders: arrows within a ladder only", () => {
    const laddered: AttributeDef = {
      key: "rank",
      label: "Rank",
      type: "ordinal",
      order: ["None", "Private", "Captain", "Demon", "Lord"],
      ladders: [
        ["Private", "Captain"],
        ["Demon", "Lord"],
      ],
    };
    const lord = char({ rank: "Lord" });
    // Same ladder: an arrow, and the step count stays on the ladder.
    assert.equal(compareAttribute(char({ rank: "Demon" }), lord, laddered).hint, "higher");
    assert.equal(compareAttribute(char({ rank: "Captain" }), char({ rank: "Private" }), laddered).hint, "lower");
    // Captain sits before Demon in `order`, but they share no ladder: no arrow.
    const across = compareAttribute(char({ rank: "Captain" }), lord, laddered);
    assert.equal(across.state, "wrong");
    assert.equal(across.hint, undefined);
    assert.equal(across.otherLadder, true);
    // A stand-alone guess: plain red, no ladder to speak of.
    const alone = compareAttribute(char({ rank: "None" }), lord, laddered);
    assert.equal(alone.hint, undefined);
    assert.equal(alone.otherLadder, undefined);
    assert.equal(compareAttribute(char({ rank: "Lord" }), lord, laddered).state, "correct");
    // Without ladders, nothing changes.
    assert.equal(compareAttribute(char({ rank: "Genin" }), char({ rank: "Kage" }), ordinal).otherLadder, undefined);
  });

  it("ordinal/number: an unknown side falls back to equality, without arrow", () => {
    const result = compareAttribute(char({ rank: "Unknown" }), char({ rank: "Kage" }), ordinal);
    assert.equal(result.state, "wrong");
    assert.equal(result.hint, undefined);
  });
});

describe("formatValue", () => {
  it("renders empty values as the unknown marker", () => {
    assert.equal(formatValue(undefined, text), UNKNOWN);
    assert.equal(formatValue([], list), UNKNOWN);
  });

  it("adds units and localizes each entry", () => {
    assert.equal(formatValue(12, number), "12 years");
    assert.equal(formatValue(["Male"], list, (v) => (v === "Male" ? "Homme" : v)), "Homme");
  });
});

describe("resultsToEmoji", () => {
  it("maps states and hints to squares and arrows", () => {
    assert.equal(
      resultsToEmoji([
        { state: "correct", hint: undefined, display: "" },
        { state: "partial", hint: undefined, display: "" },
        { state: "wrong", hint: "higher", display: "" },
        { state: "wrong", hint: "lower", display: "" },
      ]),
      "🟩🟨🔼🔽",
    );
  });
});

describe("normalize", () => {
  it("ignores case and accents", () => {
    assert.equal(normalize("Hyūga"), normalize("hyuga"));
    assert.equal(normalize("  Chōji   Akimichi "), "choji akimichi");
  });
});
