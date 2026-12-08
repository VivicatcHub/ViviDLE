import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  charactersFor,
  diffCharacters,
  gameplayFor,
  isUpdatesPath,
  pickText,
  shouldShowUpdate,
  updatesPath,
  type UpdateNotes,
} from "../src/lib/updates.ts";

function storage(entries: Record<string, string>) {
  const keys = Object.keys(entries);
  return {
    length: keys.length,
    key: (i: number) => keys[i] ?? null,
    getItem: (key: string) => entries[key] ?? null,
  };
}

const notes: UpdateNotes = {
  id: "2026-12-08",
  date: "2026-12-08",
  gameplay: [
    { title: "Everywhere", body: "…" },
    { title: "Naruto only", body: "…", universes: ["naruto"] },
  ],
  characters: {
    naruto: { added: [], removed: [], changed: [{ id: 1, fields: [{ key: "difficulty", before: 1, after: 2 }] }] },
    onepiece: { added: [], removed: [], changed: [] },
  },
};

const returning = { "vividle:naruto:welcomed": "1", "vividle:onepiece:welcomed": "1", "vividle:towerofgod:welcomed": "1" };

describe("update notes", () => {
  it("live at /<universe>/updates", () => {
    assert.equal(updatesPath("naruto"), "/naruto/updates");
    assert.ok(isUpdatesPath("/naruto/updates"));
    assert.ok(isUpdatesPath("/naruto/updates/"));
    assert.ok(!isUpdatesPath("/naruto/game"));
  });

  it("are never shown to a newcomer, who gets the tour instead", () => {
    assert.equal(shouldShowUpdate(notes, "naruto", storage({})), false);
  });

  it("are shown to a returning player who hasn't seen this update", () => {
    assert.equal(shouldShowUpdate(notes, "naruto", storage(returning)), true);
    // A player from before the tour existed counts as returning too.
    assert.equal(shouldShowUpdate(notes, "naruto", storage({ "vividle:naruto:classic:d1:stats": "{}" })), true);
  });

  it("are not shown again once read, nor for an older update's mark", () => {
    const read = { ...returning, "vividle:naruto:update-seen": notes.id, "vividle:update-seen": notes.id };
    assert.equal(shouldShowUpdate(notes, "naruto", storage(read)), false);
    const older = { ...returning, "vividle:naruto:update-seen": "2026-11-01" };
    assert.equal(shouldShowUpdate(notes, "naruto", storage(older)), true);
  });

  it("skip a universe with nothing left to read once gameplay is read elsewhere", () => {
    const gameplayRead = { ...returning, "vividle:naruto:update-seen": notes.id, "vividle:update-seen": notes.id };
    // One Piece has no character change: the gameplay was already read.
    assert.equal(shouldShowUpdate(notes, "onepiece", storage(gameplayRead)), false);
    // Unread gameplay is still news there.
    assert.equal(shouldShowUpdate(notes, "onepiece", storage(returning)), true);
  });

  it("show nothing when there is no notes file", () => {
    assert.equal(shouldShowUpdate(null, "naruto", storage(returning)), false);
  });

  it("keep universe-only gameplay to its universe", () => {
    assert.equal(gameplayFor(notes, "naruto").length, 2);
    assert.equal(gameplayFor(notes, "onepiece").length, 1);
  });

  it("treat a universe without changes as no character section", () => {
    assert.ok(charactersFor(notes, "naruto"));
    assert.equal(charactersFor(notes, "onepiece"), null);
    assert.equal(charactersFor(notes, "towerofgod"), null);
  });

  it("pick the text in the visitor's language, French first", () => {
    assert.equal(pickText({ fr: "Salut", en: "Hi" }, "en"), "Hi");
    assert.equal(pickText({ fr: "Salut", en: "Hi" }, "de"), "Salut");
    assert.equal(pickText({ en: "Hi" }, "fr"), "Hi");
    assert.equal(pickText("Same", "fr"), "Same");
  });
});

describe("character diff", () => {
  const before = [
    { id: 1, name: "A", difficulty: 1, tags: ["x"] },
    { id: 2, name: "B", image: "/b.png" },
    { id: 3, name: "C", tags: [] },
  ];
  const after = [
    { id: 1, name: "A", difficulty: 2, tags: ["x", "y"] },
    { id: 3, name: "C" },
    { id: 4, name: "D" },
  ];
  const diff = diffCharacters(before, after);

  it("lists who joined and who left", () => {
    assert.deepEqual(diff.added, [4]);
    assert.deepEqual(diff.removed, [{ id: 2, name: "B", image: "/b.png" }]);
  });

  it("lists changed fields, not an empty list turned missing", () => {
    assert.deepEqual(diff.changed, [
      {
        id: 1,
        fields: [
          { key: "difficulty", before: 1, after: 2 },
          { key: "tags", before: ["x"], after: ["x", "y"] },
        ],
      },
    ]);
  });
});

describe("public/data/update.json", () => {
  const file = new URL("../public/data/update.json", import.meta.url);
  const shipped = JSON.parse(readFileSync(file, "utf8")) as UpdateNotes;
  const index = JSON.parse(readFileSync(new URL("../public/data/index.json", import.meta.url), "utf8")) as {
    datasets: { id: string }[];
  };
  const universes = new Set(index.datasets.map((d) => d.id));

  it("has an id, a date and gameplay notes in French and English", () => {
    assert.ok(shipped.id);
    assert.match(shipped.date, /^\d{4}-\d{2}-\d{2}$/);
    for (const note of shipped.gameplay) {
      for (const text of [note.title, note.body]) {
        if (typeof text === "string") continue;
        assert.ok(text.fr?.trim() && text.en?.trim(), JSON.stringify(note.title));
      }
      for (const universe of note.universes ?? []) assert.ok(universes.has(universe), universe);
      const images = typeof note.image === "string" ? [note.image] : Object.values(note.image ?? {});
      for (const image of images)
        if (image && !/^https?:/.test(image))
          assert.ok(existsSync(new URL(`../public${image}`, import.meta.url)), image);
      if (note.image && typeof note.image !== "string")
        for (const universe of Object.keys(note.image)) assert.ok(universes.has(universe), universe);
    }
  });

  it("names only known universes and characters that exist", () => {
    for (const [universe, changes] of Object.entries(shipped.characters)) {
      assert.ok(universes.has(universe), universe);
      const ids = new Set(
        (JSON.parse(readFileSync(new URL(`../public/data/${universe}/characters.json`, import.meta.url), "utf8")) as { id: number }[]).map(
          (c) => c.id,
        ),
      );
      for (const id of changes.added) assert.ok(ids.has(id), `${universe} added ${id}`);
      for (const { id } of changes.changed) assert.ok(ids.has(id), `${universe} changed ${id}`);
    }
  });
});
