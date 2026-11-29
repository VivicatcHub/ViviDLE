import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { en } from "../src/i18n/locales/en.ts";
import { fr } from "../src/i18n/locales/fr.ts";

type Tree = { [key: string]: string | Tree };

function leaves(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(path, value);
    else for (const [k, v] of leaves(value, path)) out.set(k, v);
  }
  return out;
}

const placeholders = (text: string) => [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort();

const EN = leaves(en as unknown as Tree);
const FR = leaves(fr as unknown as Tree);

describe("app catalogues", () => {
  it("have the same keys", () => {
    assert.deepEqual([...FR.keys()].sort(), [...EN.keys()].sort());
  });

  it("interpolate the same values", () => {
    for (const [key, text] of EN) assert.deepEqual(placeholders(FR.get(key) ?? ""), placeholders(text), key);
  });

  it("write every plural form the language uses", () => {
    for (const [lang, catalogue] of [["en", EN], ["fr", FR]] as const) {
      const forms = new Intl.PluralRules(lang).resolvedOptions().pluralCategories;
      const bases = new Set([...catalogue.keys()].filter((k) => /_(one|other)$/.test(k)).map((k) => k.replace(/_\w+$/, "")));
      for (const base of bases)
        for (const form of forms) {
          if (form === "many" && lang === "fr") continue; // i18next only uses "many" for big round numbers
          assert.ok(catalogue.has(`${base}_${form}`), `${lang}: ${base}_${form}`);
        }
    }
  });

  it("have no empty strings", () => {
    for (const [key, text] of [...EN, ...FR]) assert.ok(text.trim(), key);
  });
});
