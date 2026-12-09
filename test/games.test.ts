import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { dailyAnswers, DISTINCT_FROM, gameImageKey, gameRoster, valueAttributeKey } from "../src/lib/answers.ts";
import { clueAccepts, writeClue } from "../src/lib/clues.ts";
import { dailyPick } from "../src/lib/daily.ts";
import { dayShareText, easyCleared, nextGame, type DayBoard } from "../src/lib/day.ts";
import { characterDifficulty, hasLevelChoice, levelCounts, levelRoster, universeLevels } from "../src/lib/difficulty.ts";
import { gameConfigErrors, gameDef, gameFromSlug, gameIds, gameList } from "../src/lib/games.ts";
import { pictureStyle, silhouetteBrightness } from "../src/lib/picture.ts";
import type { GameProgress } from "../src/lib/storage.ts";
import { surpriseCandidates } from "../src/lib/surprise.ts";
import type { DatasetConfig } from "../src/lib/types.ts";
import { pickDemoCast } from "../src/lib/welcome.ts";
import { engineCharacters, engineConfig } from "./fixtures/engine.ts";

const DAYS = 300;

describe("games: the four legacy ids", () => {
  const legacy = {
    id: "legacy",
    games: { classic: { attributes: ["a"] }, value: { attributes: ["q"] }, hidden: { levels: 6 }, zoomed: { levels: 6 } },
  } as unknown as DatasetConfig;

  it("keep their ids, slugs, kinds and effects without saying so", () => {
    assert.deepEqual(
      gameList(legacy).map((g) => [g.id, g.slug, g.kind, g.effect, g.fit, g.levels, g.words, g.icon]),
      [
        ["classic", "classic", "classic", null, "cover", 6, "classic", "grid-3x3"],
        ["value", "value", "value", null, "cover", 6, "value", "quote"],
        ["hidden", "blurred", "image", "blur", "cover", 6, "hidden", "eye"],
        ["zoomed", "zoomed", "image", "zoom", "cover", 6, "zoomed", "zoom-in"],
      ],
    );
    assert.deepEqual(gameConfigErrors(legacy), []);
  });

  it("are found by slug, and the Blurred game by `blurred` only", () => {
    assert.equal(gameFromSlug(legacy, "blurred")?.id, "hidden");
    assert.equal(gameFromSlug(legacy, "hidden"), null);
    assert.equal(gameFromSlug(legacy, undefined), null);
    assert.throws(() => gameDef(legacy, "nope"));
  });

  it("keep tab order: the order of `games`", () => {
    const reordered = { ...legacy, games: { zoomed: {}, classic: { attributes: ["a"] } } } as unknown as DatasetConfig;
    assert.deepEqual(gameIds(reordered), ["zoomed", "classic"]);
  });
});

describe("games: configs the engine refuses", () => {
  const errors = (games: object) => gameConfigErrors({ games } as DatasetConfig);

  it("needs a kind for any id but the legacy four", () => {
    assert.match(errors({ technique: { attributes: ["x"] } }).join(), /kind/);
    assert.deepEqual(errors({ technique: { kind: "value", attributes: ["x"] } }), []);
  });

  it("checks effects, fits, clues, levels and attributes", () => {
    assert.match(errors({ a: { kind: "image", effect: "sepia" } }).join(), /unknown effect/);
    assert.match(errors({ a: { kind: "value", attributes: ["x"], effect: "blur" } }).join(), /only a picture game/);
    assert.match(errors({ a: { kind: "image", fit: "fill" } }).join(), /unknown fit/);
    assert.match(errors({ a: { kind: "value", attributes: ["x"], clue: "nope" } }).join(), /unknown clue/);
    assert.match(errors({ a: { kind: "image", levels: 0 } }).join(), /levels/);
    assert.match(errors({ a: { kind: "classic" } }).join(), /needs "attributes"/);
  });

  it("wants unique, URL-safe slugs and ids that never look like numbers", () => {
    assert.match(errors({ a: { kind: "image" }, b: { kind: "image", slug: "a" } }).join(), /taken/);
    assert.match(errors({ "1": { kind: "image" } }).join(), /ids are/);
    assert.match(errors({ a: { kind: "image", slug: "a b" } }).join(), /URL-safe/);
    assert.match(errors({}).join(), /no game/);
    assert.throws(() => gameList({ id: "bad", games: { x: {} } } as unknown as DatasetConfig), /bad/);
  });
});

describe("games: two of a kind", () => {
  const config = engineConfig();
  const characters = engineCharacters();

  it("reads every game's settings, with defaults", () => {
    const silhouette = gameDef(config, "silhouette");
    assert.deepEqual([silhouette.slug, silhouette.effect, silhouette.fit, silhouette.words], ["shadow", "silhouette", "contain", "silhouette"]);
    assert.equal(gameDef(config, "chart").words, "picture");
    assert.equal(gameDef(config, "zoomed").levels, 5);
    assert.equal(gameDef(config, "technique").icon, "swords");
    assert.equal(gameImageKey(config, "silhouette"), "art");
    assert.equal(gameImageKey(config, "zoomed"), "image");
  });

  it("gives every game its own answer, never two the same day", () => {
    for (const level of [1, 2] as const)
      for (let day = DISTINCT_FROM; day < DISTINCT_FROM + DAYS; day += 1) {
        const answers = dailyAnswers("engine", config, characters, level, day);
        assert.deepEqual(Object.keys(answers), gameIds(config));
        const ids = Object.values(answers).map((c) => c.id);
        assert.equal(new Set(ids).size, ids.length, `day ${day}`);
      }
  });

  it("only asks each game about characters it can show", () => {
    for (let day = DISTINCT_FROM; day < DISTINCT_FROM + 60; day += 1) {
      const answers = dailyAnswers("engine", config, characters, 2, day);
      assert.ok(answers.technique.technique, `technique on ${day}`);
      assert.ok(answers.chart.chart, `chart on ${day}`);
      for (const game of gameIds(config))
        assert.ok(gameRoster(config, characters, game, 2, day).some((c) => c.id === answers[game].id));
    }
  });

  it("draws each value game's field on its own seed, the legacy one unchanged", () => {
    const day = DISTINCT_FROM + 3;
    assert.equal(valueAttributeKey(config, characters, "value", 1, day), dailyPick("engine:value-attribute", ["quote"], day));
    assert.equal(valueAttributeKey(config, characters, "technique", 1, day), "technique");
    const technique = gameRoster(config, characters, "technique", 1, day);
    assert.ok(technique.length > 0 && technique.every((c) => c.technique));
  });

  it("writes each value game's clue its own way", () => {
    const answer = characters[0];
    const attributes = Object.fromEntries(config.attributes.map((a) => [a.key, a]));
    const quote = writeClue({ answer, config, attribute: attributes.quote, game: gameDef(config, "value"), language: "en" });
    assert.deepEqual(quote, { text: "Line number 1", label: "Quote", quoted: true });
    // `clue: "quote"` quotes a field that isn't called `quote`.
    const technique = writeClue({ answer, config, attribute: attributes.technique, game: gameDef(config, "technique"), language: "en" });
    assert.deepEqual(technique, { text: "Technique 1", label: "Technique", quoted: true });
    const elementGame = { ...gameDef(config, "value"), settings: { kind: "value" as const, attributes: ["element"] } };
    assert.equal(writeClue({ answer, config, attribute: attributes.element, game: elementGame, language: "en" }).quoted, false);
    // A twin with the same value is a right answer too.
    const twin = characters.find((c) => c.id !== answer.id && c.element === answer.element)!;
    assert.ok(clueAccepts(elementGame, twin, answer, attributes.element));
    assert.ok(!clueAccepts(gameDef(config, "value"), twin, answer, attributes.quote));
  });

  it("keeps every value game's clue out of the Surprise column", () => {
    const keys = surpriseCandidates(config).map((a) => a.key);
    assert.ok(!keys.includes("quote") && !keys.includes("technique") && !keys.includes("element"));
  });

  it("casts the tour's demo with a clue for each value game", () => {
    const cast = pickDemoCast(config, characters, new Set());
    assert.ok(cast);
    assert.equal(cast.clueKeys.value, "quote");
    assert.equal(cast.clueKeys.technique, "technique");
    assert.equal(cast.valueKey, "quote");
    assert.ok(cast.answer.chart && cast.answer.art);
  });

  it("walks the day in tab order across all six games", () => {
    const progress = (status: GameProgress["status"]): GameProgress => ({ day: 1, guesses: status === "won" ? [1] : [], status });
    const row = (over: number) =>
      Object.fromEntries(gameIds(config).map((game, i) => [game, progress(i < over ? "won" : "playing")]));
    const board = { 1: row(4), 2: row(0) } as DayBoard;
    const counts = { 1: 20, 2: 40 };
    assert.deepEqual(nextGame(board, { game: "technique", difficulty: 1 }, counts), { game: "zoomed", difficulty: 1 });
    assert.deepEqual(nextGame(board, { game: "chart", difficulty: 1 }, counts), { game: "zoomed", difficulty: 1 });
    assert.ok(!easyCleared(board));
    const done = { 1: row(6), 2: row(0) } as DayBoard;
    assert.ok(easyCleared(done));
    const text = dayShareText(done, [1], { header: "h", levelLabel: String, gameLabel: (g) => g, gaveUp: "x", url: "u" });
    assert.equal(text.split("\n").length, 1 + 6 + 1);
  });
});

describe("picture effects", () => {
  it("draws a silhouette black, then lighter, then as it is", () => {
    assert.deepEqual(pictureStyle("silhouette", 0, "50% 50%"), { filter: "brightness(0.000)" });
    const steps = [1, 2, 3, 4, 5].map((step) => silhouetteBrightness(step / 6));
    assert.deepEqual([...steps].sort((a, b) => a - b), steps);
    assert.ok(steps.every((value) => value > 0 && value < 1));
    assert.deepEqual(pictureStyle("silhouette", 1, "50% 50%"), {});
  });

  it("never zooms or crops a silhouette or a clean picture", () => {
    for (const progress of [0, 0.5, 1]) {
      assert.equal(pictureStyle("silhouette", progress, "30% 30%", "contain").transform, undefined);
      assert.deepEqual(pictureStyle("none", progress, "30% 30%", "contain"), {});
    }
  });

  it("keeps blur and zoom as they were", () => {
    assert.deepEqual(pictureStyle("blur", 0, "x"), { filter: "blur(26.0px)", transform: "scale(1.15)" });
    assert.deepEqual(pictureStyle("blur", 0, "x", "contain"), { filter: "blur(26.0px)" });
    assert.deepEqual(pictureStyle("zoom", 1, "30% 30%"), { transform: "scale(1.00)", transformOrigin: "30% 30%" });
  });
});

describe("difficulty: an Easy-only universe", () => {
  const config = engineConfig({ levels: [1] });
  const characters = engineCharacters(1);

  it("plays one level, and Hard has nobody", () => {
    assert.deepEqual(universeLevels(config), [1]);
    assert.ok(!hasLevelChoice(config));
    assert.deepEqual(levelCounts(config, characters), { 1: 60, 2: 0 });
    assert.deepEqual(levelRoster(config, characters, 2), []);
    assert.deepEqual(dailyAnswers("engine", config, characters, 2, DISTINCT_FROM + 1), {});
    assert.equal(Object.keys(dailyAnswers("engine", config, characters, 1, DISTINCT_FROM + 1)).length, 6);
  });

  it("is told apart from a universe that says nothing", () => {
    assert.deepEqual(universeLevels(engineConfig()), [1, 2]);
    assert.ok(hasLevelChoice(engineConfig()));
    assert.deepEqual(universeLevels(engineConfig({ levels: [2, 1, 1] })), [1, 2]);
  });
});

describe("difficulty: Hard includes Easy", () => {
  const config = engineConfig({ hardIncludesEasy: true });
  const characters = engineCharacters();

  it("draws Hard from both levels and leaves Easy alone", () => {
    assert.equal(levelRoster(config, characters, 1).length, 20);
    assert.equal(levelRoster(config, characters, 2).length, 60);
    assert.deepEqual(levelCounts(config, characters), { 1: 20, 2: 60 });
    // Each keeps its own badge.
    assert.ok(levelRoster(config, characters, 2).some((c) => characterDifficulty(c) === 1));
    // Easy's answers are the same as without the option.
    const plain = engineCharacters();
    for (let day = DISTINCT_FROM; day < DISTINCT_FROM + 30; day += 1)
      assert.deepEqual(
        Object.values(dailyAnswers("engine", config, characters, 1, day)).map((c) => c.id),
        Object.values(dailyAnswers("engine", engineConfig(), plain, 1, day)).map((c) => c.id),
      );
  });

  it("never gives Hard one of the day's Easy answers", () => {
    let easyInHard = 0;
    for (let day = DISTINCT_FROM; day < DISTINCT_FROM + DAYS; day += 1) {
      const easy = new Set(Object.values(dailyAnswers("engine", config, characters, 1, day)).map((c) => c.id));
      const hard = Object.values(dailyAnswers("engine", config, characters, 2, day));
      assert.equal(hard.length, 6);
      for (const character of hard) {
        assert.ok(!easy.has(character.id), `day ${day}: ${character.id}`);
        if (characterDifficulty(character) === 1) easyInHard += 1;
      }
    }
    // Easy characters do come up on Hard, on other days.
    assert.ok(easyInHard > 0);
  });

  it("still never repeats a game's answer from the day before", () => {
    for (let day = DISTINCT_FROM + 1; day < DISTINCT_FROM + DAYS; day += 1) {
      const today = dailyAnswers("engine", config, characters, 2, day);
      const yesterday = dailyAnswers("engine", config, characters, 2, day - 1);
      for (const game of gameIds(config)) assert.notEqual(today[game].id, yesterday[game].id, `${game} on ${day}`);
    }
  });
});
