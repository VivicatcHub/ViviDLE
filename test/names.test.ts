import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DISTINCT_FROM, dailyAnswers, gameRoster } from "../src/lib/answers.ts";
import {
  clueAccepts,
  clueLanguage,
  clueStyle,
  languageName,
  writeClue,
} from "../src/lib/clues.ts";
import { formatValue } from "../src/lib/compare.ts";
import { gameConfigErrors, gameDef } from "../src/lib/games.ts";
import {
  allNames,
  localizeNames,
  nameConfigErrors,
  nameIn,
  nameLanguages,
} from "../src/lib/names.ts";
import { opaqueAnchor, parseAnchor } from "../src/lib/picture.ts";
import {
  findCharacter,
  normalize,
  searchCharacters,
} from "../src/lib/search.ts";
import type { Character, DatasetConfig } from "../src/lib/types.ts";
import { pickDemoCast } from "../src/lib/welcome.ts";

/** A small bilingual roster, in id order as the app loads it: Pikachu and the Nidoran keep one name. */
const raw: Character[] = [
  {
    id: 1,
    name: "Bulbasaur",
    nameFr: "Bulbizarre",
    difficulty: 1,
    image: "/1.png",
    gen: "I",
    color: "Green",
  },
  {
    id: 4,
    name: "Charmander",
    nameFr: "Salamèche",
    difficulty: 1,
    image: "/4.png",
    gen: "I",
    color: "Red",
  },
  {
    id: 6,
    name: "Charizard",
    nameFr: "Dracaufeu",
    aliases: ["Lizardon"],
    difficulty: 1,
    image: "/6.png",
    gen: "I",
    color: "Red",
  },
  {
    id: 25,
    name: "Pikachu",
    difficulty: 1,
    image: "/25.png",
    gen: "I",
    color: "Yellow",
  },
  {
    id: 29,
    name: "Nidoran♀",
    difficulty: 1,
    image: "/29.png",
    gen: "I",
    color: "Blue",
  },
  {
    id: 32,
    name: "Nidoran♂",
    difficulty: 1,
    image: "/32.png",
    gen: "I",
    color: "Purple",
  },
  {
    id: 152,
    name: "Chikorita",
    nameFr: "Germignon",
    difficulty: 2,
    image: "/152.png",
    gen: "II",
    color: "Green",
  },
];

const config: DatasetConfig = {
  id: "names",
  name: "Names",
  nameKey: "name",
  imageKey: "image",
  names: { en: "nameEn", fr: "nameFr" },
  attributes: [
    { key: "image", label: "Artwork", type: "image" },
    { key: "name", label: "Name", type: "text" },
    { key: "gen", label: "Generation", type: "ordinal", order: ["I", "II"] },
    { key: "color", label: "Colour", type: "text" },
  ],
  games: {
    classic: { attributes: ["image", "name", "gen", "color"] },
    reverse: {
      kind: "value",
      attributes: ["name"],
      clue: "translation",
      hints: ["gen"],
    },
    zoomed: { fit: "contain", anchor: "opaque" },
  },
  difficulty: { hardIncludesEasy: true },
};

const byId = (characters: Character[], id: number) =>
  characters.find((c) => c.id === id)!;

describe("names: one name per language", () => {
  const fr = localizeNames(raw, config, "fr");
  const en = localizeNames(raw, config, "en");

  it("puts the player's language's name in nameKey, the others' in their fields", () => {
    assert.equal(byId(fr, 1).name, "Bulbizarre");
    assert.equal(byId(fr, 1).nameEn, "Bulbasaur");
    assert.equal(byId(en, 1).name, "Bulbasaur");
    assert.equal(byId(en, 1).nameFr, "Bulbizarre");
  });

  it("reads a missing language field as the canonical name", () => {
    assert.equal(byId(fr, 25).name, "Pikachu");
    assert.equal(nameIn(byId(raw, 25), config, "fr"), "Pikachu");
    assert.equal(nameIn(byId(fr, 1), config, "en"), "Bulbasaur");
    assert.deepEqual(allNames(byId(raw, 4), config), [
      "Charmander",
      "Salamèche",
    ]);
  });

  it("keeps ids and leaves the raw roster alone", () => {
    assert.deepEqual(
      fr.map((c) => c.id),
      raw.map((c) => c.id),
    );
    assert.equal(byId(raw, 1).name, "Bulbasaur");
    assert.equal("nameEn" in byId(raw, 1), false);
  });

  it("does nothing for a universe without `names`, or a language it lacks", () => {
    const plain = { ...config, names: undefined };
    assert.equal(localizeNames(raw, plain, "fr"), raw);
    assert.equal(byId(localizeNames(raw, config, "de"), 1).name, "Bulbasaur");
    assert.deepEqual(nameLanguages(plain), []);
  });

  it("refuses a `names` field that is the nameKey itself", () => {
    assert.deepEqual(nameConfigErrors(config), []);
    assert.match(
      nameConfigErrors({ nameKey: "name", names: { en: "name" } }).join(),
      /nameKey/,
    );
    assert.match(
      nameConfigErrors({ nameKey: "name", names: { French: "nameFr" } }).join(),
      /language code/,
    );
  });
});

describe("names: the search box", () => {
  const fr = localizeNames(raw, config, "fr");

  it("finds a character by its name in any language, and shows the player's", () => {
    assert.equal(searchCharacters(fr, config, "salam")[0].name, "Salamèche");
    assert.equal(searchCharacters(fr, config, "charm")[0].name, "Salamèche");
    assert.equal(findCharacter(fr, config, "charmander")?.id, 4);
    assert.equal(findCharacter(fr, config, "lizardon")?.id, 6);
  });

  it("takes the displayed name only when asked (`nameOnly`)", () => {
    assert.deepEqual(
      searchCharacters(fr, config, "charm", 8, { nameOnly: true }),
      [],
    );
    assert.equal(
      findCharacter(fr, config, "charmander", { nameOnly: true }),
      undefined,
    );
    assert.equal(
      findCharacter(fr, config, "lizardon", { nameOnly: true }),
      undefined,
    );
    assert.equal(
      findCharacter(fr, config, "salameche", { nameOnly: true })?.id,
      4,
    );
  });

  it("tells Nidoran♀ from Nidoran♂", () => {
    assert.notEqual(normalize("Nidoran♀"), normalize("Nidoran♂"));
    assert.equal(normalize("Hyūga"), "hyuga");
    assert.equal(searchCharacters(fr, config, "nidoran").length, 2);
    assert.equal(findCharacter(fr, config, "Nidoran♂")?.id, 32);
  });
});

describe("names: the `translation` clue", () => {
  const game = gameDef(config, "reverse");
  const fr = localizeNames(raw, config, "fr");
  const en = localizeNames(raw, config, "en");

  it("writes the English name on the French site, the French one on the English site", () => {
    assert.deepEqual(
      writeClue({
        answer: byId(fr, 4),
        config,
        attribute: undefined,
        game,
        language: "fr",
      }),
      {
        text: "Charmander",
        label: languageName("en", "fr"),
        quoted: false,
      },
    );
    assert.equal(
      writeClue({
        answer: byId(en, 4),
        config,
        attribute: undefined,
        game,
        language: "en",
      }).text,
      "Salamèche",
    );
    assert.equal(clueLanguage(byId(en, 4), config, "en"), "fr");
  });

  it("names the language in the player's language", () => {
    assert.equal(languageName("en", "fr"), "Anglais");
    assert.equal(languageName("fr", "en"), "French");
  });

  it("only asks about names that differ beyond accents and case, the same in both languages", () => {
    const style = clueStyle(game);
    assert.equal(style.nameOnly, true);
    assert.ok(style.eligible?.(byId(raw, 1), config));
    assert.ok(!style.eligible?.(byId(raw, 25), config));
    assert.ok(
      !style.eligible?.({ id: 9, name: "Flabébé", nameFr: "Flabebe" }, config),
    );
    const day = DISTINCT_FROM + 5;
    const ids = (characters: Character[]) =>
      gameRoster(config, characters, "reverse", 1, day).map((c) => c.id);
    assert.deepEqual(ids(fr), [1, 4, 6]);
    assert.deepEqual(ids(en), ids(fr));
    assert.deepEqual(ids(raw), ids(fr));
    // Hard draws from Easy too, still without Pikachu.
    assert.deepEqual(
      gameRoster(config, fr, "reverse", 2, day).map((c) => c.id),
      [1, 4, 6, 152],
    );
    // The classic game keeps everyone.
    assert.equal(gameRoster(config, fr, "classic", 1, day).length, 6);
  });

  it("deals the same answers whatever the language", () => {
    for (let day = DISTINCT_FROM; day < DISTINCT_FROM + 20; day += 1) {
      const answers = (characters: Character[]) =>
        Object.fromEntries(
          Object.entries(dailyAnswers("names", config, characters, 1, day)).map(
            ([g, c]) => [g, c.id],
          ),
        );
      assert.deepEqual(
        answers(localizeNames(raw, config, "fr")),
        answers(localizeNames(raw, config, "en")),
      );
    }
  });

  it("accepts the answer itself only", () => {
    assert.ok(clueAccepts(game, byId(fr, 4), byId(fr, 4), undefined));
    assert.ok(!clueAccepts(game, byId(fr, 6), byId(fr, 4), undefined));
  });

  it("keeps the tour's demo on a character the clue can be about", () => {
    const cast = pickDemoCast(
      config,
      localizeNames(raw, config, "fr"),
      new Set([1]),
    );
    assert.equal(cast?.answer.id, 4);
    assert.equal(cast?.clueKeys.reverse, "name");
  });
});

describe("numbers: decimals in the player's language", () => {
  it("writes 0,7 m in French, 0.7 m in English, and leaves whole numbers alone", () => {
    const height = {
      key: "height",
      label: "Height",
      type: "number" as const,
      unit: "m",
    };
    assert.equal(formatValue(0.7, { ...height, locale: "fr" }), "0,7 m");
    assert.equal(formatValue(0.7, { ...height, locale: "en" }), "0.7 m");
    assert.equal(formatValue(1200, { ...height, locale: "fr" }), "1200 m");
  });
});

describe("picture: a zoom anchored on the drawing", () => {
  const SIZE = 20;
  /** A square of drawing from (x0, y0) to (x1, y1), in pixels; transparent elsewhere. */
  const blob = (x0: number, y0: number, x1: number, y1: number) =>
    Array.from({ length: SIZE * SIZE }, (_, i) => {
      const [x, y] = [i % SIZE, Math.floor(i / SIZE)];
      return x >= x0 && x < x1 && y >= y0 && y < y1 ? 255 : 0;
    });

  it("reads anchors", () => {
    assert.deepEqual(parseAnchor("30% 45%"), [0.3, 0.45]);
    assert.deepEqual(parseAnchor("nonsense"), [0.5, 0.5]);
  });

  it("keeps an anchor that already lands on the drawing", () => {
    assert.equal(opaqueAnchor(blob(4, 4, 16, 16), SIZE, "50% 45%"), "50% 45%");
  });

  it("moves one on empty background to the nearest drawn point", () => {
    const moved = opaqueAnchor(blob(10, 10, 18, 18), SIZE, "30% 30%");
    assert.notEqual(moved, "30% 30%");
    const [x, y] = parseAnchor(moved);
    assert.ok(x >= 0.5 && x <= 0.9 && y >= 0.5 && y <= 0.9, moved);
  });

  it("leaves a blank or unreadable picture alone", () => {
    assert.equal(opaqueAnchor(blob(0, 0, 0, 0), SIZE, "30% 30%"), "30% 30%");
    assert.equal(opaqueAnchor([], SIZE, "30% 30%"), "30% 30%");
  });

  it("is a zoom game's option only", () => {
    assert.deepEqual(gameConfigErrors(config), []);
    assert.equal(gameDef(config, "zoomed").anchor, "opaque");
    assert.equal(gameDef(config, "classic").anchor, "fixed");
    const errors = (games: object) =>
      gameConfigErrors({ games } as DatasetConfig).join();
    assert.match(errors({ hidden: { anchor: "opaque" } }), /only a zoom game/);
    assert.match(errors({ zoomed: { anchor: "centre" } }), /unknown anchor/);
  });
});
