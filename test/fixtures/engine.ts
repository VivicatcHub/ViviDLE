/**
 * A made-up universe for the engine tests: six games, two of them value games
 * and three picture games (silhouette, zoom, a clean one), with knobs for the
 * difficulty variants. Not a universe of `public/data`: nothing ships it.
 */
import type { Character, DatasetConfig, DifficultyConfig } from "../../src/lib/types.ts";

export const ELEMENTS = ["Fire", "Water", "Grass", "Electric"];

/** 60 characters: 1–20 Easy, 21–60 Hard. Every third has no technique, every fifth no chart. */
export function engineCharacters(levels: 1 | 2 = 2): Character[] {
  return Array.from({ length: 60 }, (_, index) => {
    const id = index + 1;
    return {
      id,
      name: `Character ${id}`,
      difficulty: levels === 1 || id <= 20 ? 1 : 2,
      image: `/images/test/${id}.png`,
      art: `/images/test/art-${id}.png`,
      chart: id % 5 === 0 ? undefined : `/images/test/chart-${id}.png`,
      quote: `Line number ${id}`,
      technique: id % 3 === 0 ? undefined : `Technique ${id}`,
      element: ELEMENTS[id % ELEMENTS.length],
      gen: String(1 + (id % 3)),
    } as Character;
  });
}

export function engineConfig(difficulty?: DifficultyConfig): DatasetConfig {
  return {
    id: "engine",
    name: "Engine",
    nameKey: "name",
    imageKey: "image",
    attributes: [
      { key: "name", label: "Name", type: "text" },
      { key: "image", label: "Portrait", type: "image" },
      { key: "art", label: "Artwork", type: "image" },
      { key: "chart", label: "Chart", type: "image" },
      { key: "quote", label: "Quote", type: "text" },
      { key: "technique", label: "Technique", type: "text" },
      { key: "element", label: "Element", type: "text" },
      { key: "gen", label: "Generation", type: "ordinal", order: ["1", "2", "3"] },
    ],
    games: {
      classic: { attributes: ["image", "name", "element", "gen"] },
      value: { label: "Quote", attributes: ["quote"], hints: ["element"] },
      technique: {
        kind: "value",
        label: "Technique",
        icon: "swords",
        attributes: ["technique"],
        clue: "quote",
      },
      silhouette: {
        kind: "image",
        effect: "silhouette",
        fit: "contain",
        imageKey: "art",
        slug: "shadow",
      },
      zoomed: { levels: 5 },
      chart: { kind: "image", effect: "none", imageKey: "chart", fit: "contain" },
    },
    hints: ["element", "gen"],
    ...(difficulty ? { difficulty } : {}),
  };
}
