import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formUrl } from "../src/lib/feedback.ts";

const TEMPLATE =
  "https://docs.google.com/forms/d/e/X/viewform?usp=pp_url&entry.1={kind}&entry.2={universe}&entry.3={character}";

describe("formUrl", () => {
  it("pre-fills the type, universe and character", () => {
    const url = new URL(formUrl(TEMPLATE, "error", { universe: "onepiece", character: "Monkey D. Luffy" }));
    assert.equal(url.searchParams.get("usp"), "pp_url");
    assert.equal(url.searchParams.get("entry.1"), "Signaler une erreur / Report a mistake");
    assert.equal(url.searchParams.get("entry.2"), "One Piece");
    assert.equal(url.searchParams.get("entry.3"), "Monkey D. Luffy");
  });

  it("drops an empty character and falls back on an unknown universe", () => {
    const url = new URL(formUrl(TEMPLATE, "other", {}));
    assert.equal(url.searchParams.has("entry.3"), false);
    assert.equal(url.searchParams.get("entry.2"), "Autre / Other");
  });

  it("leaves a plain link alone", () => {
    assert.equal(formUrl("https://forms.gle/abc", "character", {}), "https://forms.gle/abc");
  });
});
