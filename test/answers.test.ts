import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { dailyAnswers, DISTINCT_FROM, gameRoster } from "../src/lib/answers.ts";
import { dailyIndex } from "../src/lib/daily.ts";
import { DIFFICULTIES, universeLevels } from "../src/lib/difficulty.ts";
import { gameIds } from "../src/lib/games.ts";
import type { Character, DatasetConfig } from "../src/lib/types.ts";

const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(`../public/data/${path}`, import.meta.url), "utf8"));

const index = read<{ datasets: { id: string }[] }>("index.json");
const DAYS = 400;

for (const { id } of index.datasets) {
  const config = read<DatasetConfig>(`${id}/config.json`);
  // The app sorts the roster by id; the deal indexes into that order.
  const characters = read<Character[]>(`${id}/characters.json`).sort((a, b) => a.id - b.id);

  // Only the levels the universe plays: an Easy-only one has no Hard deal to check.
  for (const { level, slug } of DIFFICULTIES.filter(({ level }) => universeLevels(config).includes(level))) {
    describe(`${id} · ${slug}`, () => {
      it("never gives two games the same character on one day", () => {
        for (let day = DISTINCT_FROM; day < DISTINCT_FROM + DAYS; day += 1) {
          const ids = Object.values(dailyAnswers(id, config, characters, level, day)).map((c) => c.id);
          assert.equal(new Set(ids).size, ids.length, `day ${day}: ${ids}`);
        }
      });

      it("never repeats a game's answer from the day before", () => {
        for (let day = DISTINCT_FROM; day < DISTINCT_FROM + DAYS; day += 1) {
          const today = dailyAnswers(id, config, characters, level, day);
          const yesterday = dailyAnswers(id, config, characters, level, day - 1);
          for (const game of gameIds(config)) assert.notEqual(today[game]?.id, yesterday[game]?.id, `${game} on day ${day}`);
        }
      });

      it("only asks about characters the game can show", () => {
        for (let day = DISTINCT_FROM; day < DISTINCT_FROM + 60; day += 1) {
          const answers = dailyAnswers(id, config, characters, level, day);
          for (const game of gameIds(config)) {
            const roster = gameRoster(config, characters, game, level, day);
            assert.ok(roster.some((c) => c.id === answers[game]?.id), `${game} on day ${day}`);
          }
        }
      });

      it("leaves the days before the change as they were dealt", () => {
        for (let day = DISTINCT_FROM - 30; day < DISTINCT_FROM; day += 1) {
          const answers = dailyAnswers(id, config, characters, level, day);
          for (const game of gameIds(config)) {
            const roster = gameRoster(config, characters, game, level, day);
            const dealt = roster[dailyIndex(`${id}:${game}:d${level}`, roster.length, day)];
            assert.equal(answers[game]?.id, dealt.id);
          }
        }
      });
    });
  }
}
