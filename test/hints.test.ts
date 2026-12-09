import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { compactNumber, formatValue } from "../src/lib/compare.ts";
import { HINT_THRESHOLDS, hintKeys, pickHints, resolveHintKey } from "../src/lib/hints.ts";
import type { AttributeDef, Character, DatasetConfig } from "../src/lib/types.ts";

const attrs: AttributeDef[] = [
  { key: "status", label: "Status", type: "text" },
  { key: "age", label: "Age", type: "number" },
  { key: "occupation", label: "Occupation", type: "text" },
  { key: "rank", label: "Rank", type: "text" },
];
const map = Object.fromEntries(attrs.map((a) => [a.key, a]));
const config = {
  hints: ["status", "age", "occupation", "rank"],
  games: { classic: { attributes: [] }, value: { attributes: [], hints: ["rank", "occupation"] }, hidden: {}, zoomed: {} },
} as unknown as DatasetConfig;
const answer = { id: 1, status: "Alive", age: 19, occupation: "", rank: "Kage" } as Character;

describe("pickHints", () => {
  it("skips empty fields and caps at three, weakest first", () => {
    const hints = pickHints(answer, config, "classic", map, []);
    assert.deepEqual(hints.map((h) => h.attribute.key), ["status", "age", "rank"]);
    assert.deepEqual(hints.map((h) => h.unlocksAt), [...HINT_THRESHOLDS]);
  });

  it("never hints a field the game already shows", () => {
    const hints = pickHints(answer, config, "classic", map, ["status"]);
    assert.deepEqual(hints.map((h) => h.attribute.key), ["age", "rank"]);
  });

  it("puts a game's own hints first, the universe's after", () => {
    assert.deepEqual(hintKeys(config, "value"), ["rank", "occupation", "status", "age"]);
    const hints = pickHints(answer, config, "value", map, []);
    assert.deepEqual(hints.map((h) => h.attribute.key), ["rank", "status", "age"]);
  });
});

describe("hints built on the day's clue", () => {
  const fields: AttributeDef[] = [
    { key: "skill", label: "Skill", type: "text" },
    { key: "burst", label: "Burst", type: "text" },
    { key: "skillIcon", label: "Skill icon", type: "image" },
    { key: "burstIcon", label: "Burst icon", type: "image" },
    { key: "weapon", label: "Weapon", type: "text" },
  ];
  const byKey = Object.fromEntries(fields.map((a) => [a.key, a]));
  const attack = {
    games: { attack: { kind: "value", attributes: ["skill", "burst"], hints: ["weapon", "{clue}Icon"] } },
  } as unknown as DatasetConfig;
  const hero = {
    id: 7,
    skill: "Salon Solitaire",
    burst: "Let the People Rejoice",
    skillIcon: "https://example.org/skill.png",
    burstIcon: "https://example.org/burst.png",
    weapon: "Sword",
  } as Character;

  it("fills {clue} with the field the value game shows today", () => {
    assert.equal(resolveHintKey("{clue}Icon", "burst"), "burstIcon");
    assert.equal(resolveHintKey("weapon", "burst"), "weapon");
    assert.deepEqual(hintKeys(attack, "attack", "skill"), ["weapon", "skillIcon"]);
    const hints = pickHints(hero, attack, "attack", byKey, ["burst"], undefined, "burst");
    assert.deepEqual(hints.map((h) => h.attribute.key), ["weapon", "burstIcon"]);
    assert.equal(hints[1].raw, "https://example.org/burst.png");
  });

  it("skips such keys when there is no clue to fill them with", () => {
    assert.equal(resolveHintKey("{clue}Icon"), null);
    assert.deepEqual(hintKeys(attack, "attack"), ["weapon"]);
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
