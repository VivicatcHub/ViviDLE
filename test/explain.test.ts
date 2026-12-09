import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { compareAttribute } from "../src/lib/compare.ts";
import { explainCell, partialPossibilities, summarizeColumn, timeline } from "../src/lib/explain.ts";
import type { AttributeDef, Character } from "../src/lib/types.ts";

const natures: AttributeDef = { key: "natures", label: "Natures", type: "list" };
const age: AttributeDef = { key: "age", label: "Age", type: "number" };
const rank: AttributeDef = { key: "rank", label: "Rank", type: "ordinal", order: ["Genin", "Chūnin", "Jōnin"] };
const gender: AttributeDef = { key: "gender", label: "Gender", type: "text" };
const ranks: AttributeDef = {
  key: "rank",
  label: "Rank",
  type: "ordinal",
  order: ["None", "Private", "Sergeant", "Captain", "Demon", "Baron", "Lord"],
  ladders: [
    ["Private", "Sergeant", "Captain"],
    ["Demon", "Baron", "Lord"],
  ],
};
const arcs: AttributeDef = { key: "arc", label: "Arc", type: "ordinal", timeline: true, order: ["A", "B", "C", "D", "E", "F"] };

const person = (fields: Partial<Character>): Character => ({ id: 0, ...fields }) as Character;
const explain = (attribute: AttributeDef, guess: Partial<Character>, answer: Partial<Character>) =>
  explainCell(attribute, guess[attribute.key], compareAttribute(person(guess), person(answer), attribute));

describe("cell pop-up", () => {
  it("lists the five answers an orange Fire, Water allows, in the asked order", () => {
    assert.deepEqual(partialPossibilities(["Fire", "Water"]), [
      { values: ["Fire"], more: false },
      { values: ["Water"], more: false },
      { values: ["Fire"], more: true },
      { values: ["Water"], more: true },
      { values: ["Fire", "Water"], more: true },
    ]);
    assert.equal(partialPossibilities(["a", "b", "c"]).length, 13);
  });

  it("enumerates up to three values, sums up beyond", () => {
    assert.equal(explain(natures, { natures: ["Fire", "Water"] }, { natures: ["Fire"] }).kind, "oneOf");
    assert.deepEqual(explain(natures, { natures: ["a", "b", "c", "d"] }, { natures: ["a"] }), {
      kind: "someOf",
      values: ["a", "b", "c", "d"],
    });
  });

  it("says none of them on a red list", () => {
    assert.deepEqual(explain(natures, { natures: ["Fire", "Water"] }, { natures: ["Wind"] }), {
      kind: "noneOf",
      values: ["Fire", "Water"],
    });
    assert.deepEqual(explain(natures, { natures: [] }, { natures: ["Wind"] }), { kind: "hasValue" });
  });

  it("says right on green, empty or not", () => {
    assert.deepEqual(explain(gender, { gender: "Male" }, { gender: "Male" }), { kind: "correct", empty: false });
    assert.deepEqual(explain(natures, { natures: [] }, { natures: [] }), { kind: "correct", empty: true });
  });

  it("follows the arrow", () => {
    assert.deepEqual(explain(age, { age: 20 }, { age: 30 }), { kind: "more", value: "20", ordinal: false });
    assert.deepEqual(explain(rank, { rank: "Jōnin" }, { rank: "Genin" }), { kind: "less", value: "Jōnin", ordinal: true });
  });

  it("says not this on a red text", () => {
    assert.deepEqual(explain(gender, { gender: "Male" }, { gender: "Female" }), { kind: "not", value: "Male" });
  });

  it("says another ladder when an ordinal with ladders has no arrow", () => {
    assert.deepEqual(explain(ranks, { rank: "Captain" }, { rank: "Lord" }), { kind: "otherLadder", value: "Captain" });
    assert.deepEqual(explain(ranks, { rank: "None" }, { rank: "Lord" }), { kind: "not", value: "None" });
    assert.deepEqual(explain(ranks, { rank: "Demon" }, { rank: "Lord" }), { kind: "more", value: "Demon", ordinal: true });
  });
});

describe("timeline pop-up", () => {
  it("keeps the closest guess on each side, and the gaps", () => {
    // Answer C; guesses A, B (earlier) and F, E (later).
    assert.deepEqual(timeline(arcs, ["A", "F", "B", "E"], "C"), {
      later: "E",
      gapLater: true, // D lies between C and E
      answer: null,
      gapEarlier: false, // B is right before C
      earlier: "B",
    });
  });

  it("shows the answer once found, and … where no guess bounds it", () => {
    const line = timeline(arcs, ["C"], "C")!;
    assert.equal(line.answer, "C");
    assert.equal(line.later, null);
    assert.equal(line.earlier, null);
    assert.equal(line.gapLater, true);
    assert.equal(line.gapEarlier, true);
  });

  it("has no dot past the first or last arc", () => {
    const line = timeline(arcs, [], "A")!;
    assert.equal(line.gapEarlier, false);
    assert.equal(timeline(arcs, [], "F")!.gapLater, false);
  });

  it("gives up on an answer outside the order", () => {
    assert.equal(timeline(arcs, ["A"], "Z"), null);
  });
});

describe("hard column pop-up", () => {
  const cells = (attribute: AttributeDef, answer: Partial<Character>, guesses: Partial<Character>[]) =>
    guesses.map((guess) => ({
      value: guess[attribute.key],
      result: compareAttribute(person(guess), person(answer), attribute),
    }));
  const answer = { natures: ["Fire", "Wind"], age: 30, rank: "Chūnin", gender: "Male" };

  it("gives the answer a row already found", () => {
    assert.deepEqual(summarizeColumn(gender, cells(gender, answer, [{ gender: "Female" }, { gender: "Male" }])), {
      kind: "known",
      value: "Male",
    });
  });

  it("adds up every red value", () => {
    assert.deepEqual(summarizeColumn(gender, cells(gender, answer, [{ gender: "Female" }, { gender: "Other" }])), {
      kind: "excluded",
      values: ["Female", "Other"],
      nonEmpty: false,
    });
  });

  it("keeps the tightest bounds", () => {
    assert.deepEqual(summarizeColumn(age, cells(age, answer, [{ age: 12 }, { age: 25 }, { age: 60 }, { age: 40 }])), {
      kind: "between",
      above: "25",
      below: "40",
      ordinal: false,
      steps: null,
    });
    assert.deepEqual(summarizeColumn(rank, cells(rank, answer, [{ rank: "Jōnin" }])), {
      kind: "between",
      above: null,
      below: "Jōnin",
      ordinal: true,
      steps: ["Genin", "Chūnin"],
    });
  });

  it("counts the steps on the answer's ladder only", () => {
    const lord = { rank: "Lord" };
    assert.deepEqual(summarizeColumn(ranks, cells(ranks, lord, [{ rank: "Captain" }, { rank: "Demon" }])), {
      kind: "between",
      above: "Demon",
      below: null,
      ordinal: true,
      steps: ["Baron", "Lord"],
    });
  });

  it("crosses the orange rows with the red ones", () => {
    // Fire+Water is orange, Water+Earth is red: Water is out, Fire is sure.
    const summary = summarizeColumn(
      natures,
      cells(natures, answer, [{ natures: ["Fire", "Water"] }, { natures: ["Water", "Earth"] }]),
    );
    assert.deepEqual(summary, {
      kind: "candidates",
      options: [
        { values: ["Fire"], more: false },
        { values: ["Fire"], more: true },
      ],
      excluded: ["Water", "Earth"],
    });
  });
});
