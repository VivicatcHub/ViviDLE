import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { GameProgress } from "../src/lib/storage.ts";
import {
  configGames,
  DEFAULT_GAMES,
  hasVisited,
  isFirstVisit,
  isLegacyPath,
  isReservedSegment,
  markVisited,
  newUniverses,
  PICKER_PATH,
  pickerTarget,
  universeDay,
  universeOf,
} from "../src/lib/universes.ts";

function storage(entries: Record<string, string> = {}) {
  const data = { ...entries };
  return {
    get length() {
      return Object.keys(data).length;
    },
    key: (i: number) => Object.keys(data)[i] ?? null,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
  };
}

const IDS = ["naruto", "onepiece", "towerofgod"];
const GAMES = ["classic", "value", "hidden", "zoomed"];

describe("the picker's address", () => {
  it("is /universes, reserved along with the old universe-less bookmarks", () => {
    assert.equal(PICKER_PATH, "/universes");
    for (const segment of [
      "universes",
      "game",
      "stats",
      "vivre-card",
      "welcome",
      "backstage",
      "updates",
    ])
      assert.ok(isReservedSegment(segment), segment);
    assert.ok(!isReservedSegment("naruto"));
  });

  it("keeps old bookmarks, not the picker, on the way to a universe", () => {
    assert.ok(isLegacyPath("/game/value"));
    assert.ok(isLegacyPath("/stats"));
    assert.ok(!isLegacyPath("/universes"));
    assert.ok(!isLegacyPath("/gamer"));
    assert.ok(!isLegacyPath("/"));
  });
});

describe("visits", () => {
  it("counts nothing for a first-time visitor", () => {
    const store = storage();
    assert.ok(isFirstVisit(IDS, store));
    assert.ok(!hasVisited("naruto", store));
    // Everything is new to them, and every card says so.
    assert.deepEqual([...newUniverses(IDS, store)], [...IDS]);
  });

  it("records each universe opened, once", () => {
    const store = storage();
    markVisited("naruto", store);
    markVisited("naruto", store);
    assert.equal(store.getItem("vividle:visited"), JSON.stringify(["naruto"]));
    assert.ok(hasVisited("naruto", store));
    assert.ok(!isFirstVisit(IDS, store));
    assert.deepEqual([...newUniverses(IDS, store)].sort(), [
      "onepiece",
      "towerofgod",
    ]);
  });

  it("counts players from before the picker by what they left behind", () => {
    // The last universe played…
    assert.ok(
      hasVisited("onepiece", storage({ "vividle:dataset": "onepiece" })),
    );
    // …or any progress, stats, found characters or tour stored there.
    const store = storage({
      "vividle:naruto:classic:d1:stats": "{}",
      "vividle:towerofgod:welcomed": "1",
    });
    assert.ok(hasVisited("naruto", store));
    assert.ok(hasVisited("towerofgod", store));
    assert.deepEqual([...newUniverses(IDS, store)], ["onepiece"]);
    // A key of one universe says nothing of another sharing its prefix.
    assert.ok(!hasVisited("naru", store));
  });

  it("badges a universe added after the player's last visit", () => {
    const store = storage();
    for (const id of IDS) markVisited(id, store);
    assert.deepEqual(
      [...newUniverses([...IDS, "demonslayer"], store)],
      ["demonslayer"],
    );
  });

  it("does not leave a key that would hide the welcome tour", () => {
    const store = storage();
    markVisited("naruto", store);
    for (let i = 0; i < store.length; i += 1)
      assert.ok(!store.key(i)?.startsWith("vividle:naruto:"));
  });

  it("badges nothing when storage is unavailable", () => {
    const broken = {
      length: 0,
      key: () => null,
      getItem: () => {
        throw new Error("denied");
      },
    };
    assert.deepEqual([...newUniverses(IDS, broken)], []);
    assert.ok(!isFirstVisit(IDS, broken));
  });
});

describe("a universe's games", () => {
  it("reads them through the engine, legacy slugs included", () => {
    assert.deepEqual(
      configGames({
        id: "x",
        games: {
          classic: { attributes: ["name"] },
          hidden: {},
          quote: { kind: "value", attributes: ["q"] },
        },
      } as never),
      [
        { id: "classic", slug: "classic" },
        { id: "hidden", slug: "blurred" },
        { id: "quote", slug: "quote" },
      ],
    );
    assert.deepEqual(configGames({ id: "x" } as never), [...DEFAULT_GAMES]);
    assert.deepEqual(configGames(null), [...DEFAULT_GAMES]);
    // A config the engine refuses (no kind on an unknown id) falls back.
    assert.deepEqual(
      configGames({ id: "x", games: { mystery: {} } } as never),
      [...DEFAULT_GAMES],
    );
  });
});

describe("today on a card", () => {
  const progress = (
    status: GameProgress["status"],
    guesses = status === "playing" ? 0 : 3,
  ): GameProgress => ({
    day: 1,
    guesses: Array.from({ length: guesses }, (_, i) => i),
    status,
  });
  const board =
    (
      easy: Record<string, GameProgress>,
      hard: Record<string, GameProgress> = {},
    ) =>
    (game: string, level: 1 | 2) =>
      (level === 1 ? easy : hard)[game] ?? progress("playing");

  it("counts the Easy puzzles over, won or given up", () => {
    const day = universeDay(
      GAMES,
      board({ classic: progress("won"), value: progress("lost") }),
    );
    assert.equal(day.easy.over, 2);
    assert.equal(day.easy.won, 1);
    assert.equal(day.easy.total, 4);
    assert.deepEqual(day.easy.games, ["won", "lost", "playing", "playing"]);
    assert.ok(!day.showHard);
    assert.ok(!day.done);
  });

  it("follows the universe's own list of games", () => {
    const day = universeDay(
      ["classic", "value"],
      board({ classic: progress("won"), value: progress("won") }),
    );
    assert.equal(day.easy.total, 2);
    assert.equal(day.hard.total, 2);
    // Easy is cleared with two games: Hard comes in, still to play.
    assert.ok(day.showHard);
    assert.ok(!day.done);
  });

  it("brings Hard in once Easy is cleared, and checks the day when both are", () => {
    const easy = Object.fromEntries(GAMES.map((g) => [g, progress("won")]));
    const cleared = universeDay(GAMES, board(easy));
    assert.ok(cleared.showHard);
    assert.ok(!cleared.done);
    const hard = Object.fromEntries(GAMES.map((g) => [g, progress("lost")]));
    assert.ok(universeDay(GAMES, board(easy, hard)).done);
  });

  it("shows Hard as soon as a Hard puzzle is started", () => {
    const day = universeDay(
      GAMES,
      board({ classic: progress("won") }, { classic: progress("playing", 2) }),
    );
    assert.ok(day.showHard);
    assert.ok(day.hard.started);
    assert.equal(day.hard.over, 0);
  });

  it("never mentions Hard where nobody is rated Hard", () => {
    const easy = Object.fromEntries(GAMES.map((g) => [g, progress("won")]));
    const day = universeDay(GAMES, board(easy), false);
    assert.ok(!day.showHard);
    assert.ok(day.done);
  });
});

describe("where a pick leads", () => {
  it("from the landing: the universe's front page", () => {
    assert.equal(pickerTarget("onepiece", null, DEFAULT_GAMES), "/onepiece");
  });

  it("from a universe's page: the same page, one segment over", () => {
    assert.equal(
      pickerTarget("onepiece", "/naruto/game/zoomed", DEFAULT_GAMES),
      "/onepiece/game/zoomed",
    );
    assert.equal(
      pickerTarget("onepiece", "/naruto/game/blurred/hard", DEFAULT_GAMES),
      "/onepiece/game/blurred/hard",
    );
    assert.equal(
      pickerTarget("onepiece", "/naruto/stats", DEFAULT_GAMES),
      "/onepiece/stats",
    );
    assert.equal(
      pickerTarget("onepiece", "/naruto/vivre-card/stats", null),
      "/onepiece/vivre-card/stats",
    );
    assert.equal(
      pickerTarget("onepiece", "/naruto", DEFAULT_GAMES),
      "/onepiece",
    );
  });

  it("drops the universe-bound ?character= and keeps the rest", () => {
    assert.equal(
      pickerTarget(
        "onepiece",
        "/naruto/vivre-card?character=12",
        DEFAULT_GAMES,
      ),
      "/onepiece/vivre-card",
    );
    assert.equal(
      pickerTarget(
        "onepiece",
        "/naruto/game/classic?date=2026-08-01&character=3",
        DEFAULT_GAMES,
      ),
      "/onepiece/game/classic?date=2026-08-01",
    );
  });

  it("falls back to the front page for a game the target doesn't have", () => {
    assert.equal(
      pickerTarget(
        "towerofgod",
        "/naruto/game/zoomed",
        DEFAULT_GAMES.slice(0, 2),
      ),
      "/towerofgod",
    );
    assert.equal(
      pickerTarget("towerofgod", "/naruto/game/nonsense", DEFAULT_GAMES),
      "/towerofgod",
    );
    // Unknown until its config is in: the page itself redirects if need be.
    assert.equal(
      pickerTarget("towerofgod", "/naruto/game/zoomed", null),
      "/towerofgod/game/zoomed",
    );
  });

  it("picking the universe you came from goes straight back", () => {
    assert.equal(
      pickerTarget("naruto", "/naruto/vivre-card?character=12", DEFAULT_GAMES),
      "/naruto/vivre-card?character=12",
    );
  });

  it("knows which universe a path belongs to", () => {
    assert.equal(universeOf("/naruto/game/zoomed", IDS), "naruto");
    assert.equal(universeOf("/onepiece?x=1", IDS), "onepiece");
    assert.equal(universeOf("/universes", IDS), null);
    assert.equal(universeOf(null, IDS), null);
  });
});
