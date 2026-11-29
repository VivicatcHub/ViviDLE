import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  dailyIndex,
  dailyPick,
  dayNumberFromISO,
  formatCountdown,
  isoForDayNumber,
  weekdayForDayNumber,
} from "../src/lib/daily.ts";

const START = dayNumberFromISO("2026-01-01")!;

describe("dailyIndex", () => {
  for (const count of [1, 2, 3, 12, 75, 170]) {
    it(`never repeats yesterday's answer (${count} characters)`, () => {
      if (count === 1) return;
      for (let day = START; day < START + count * 4; day += 1) {
        assert.notEqual(dailyIndex("classic#1", count, day), dailyIndex("classic#1", count, day - 1));
      }
    });

    it(`deals the whole roster before repeating (${count} characters)`, () => {
      const cycle = Math.ceil(START / count) * count;
      const seen = new Set<number>();
      for (let day = cycle; day < cycle + count; day += 1) seen.add(dailyIndex("value#2", count, day));
      assert.equal(seen.size, count);
    });
  }

  it("is deterministic and stays in range", () => {
    for (let day = START; day < START + 50; day += 1) {
      const index = dailyIndex("hidden#2", 92, day);
      assert.equal(index, dailyIndex("hidden#2", 92, day));
      assert.ok(index >= 0 && index < 92);
    }
  });

  it("returns -1 for an empty roster", () => {
    assert.equal(dailyIndex("classic#1", 0, START), -1);
  });

  it("gives each seed its own sequence", () => {
    const a = Array.from({ length: 30 }, (_, i) => dailyIndex("classic#1", 85, START + i));
    const b = Array.from({ length: 30 }, (_, i) => dailyIndex("classic#2", 85, START + i));
    assert.notDeepEqual(a, b);
  });
});

describe("day helpers", () => {
  it("round-trips ISO dates", () => {
    assert.equal(isoForDayNumber(dayNumberFromISO("2026-08-01")!), "2026-08-01");
    assert.equal(dayNumberFromISO("not a date"), null);
  });

  it("knows 1970-01-01 was a Thursday", () => {
    assert.equal(weekdayForDayNumber(0), 4);
    assert.equal(weekdayForDayNumber(-1), 3);
  });

  it("picks from the options and refuses an empty list", () => {
    assert.ok(["a", "b"].includes(dailyPick("value", ["a", "b"], START)));
    assert.throws(() => dailyPick("value", [], START));
  });

  it("formats a countdown", () => {
    assert.equal(formatCountdown(3_723_000), "01:02:03");
    assert.equal(formatCountdown(-5), "00:00:00");
  });
});
