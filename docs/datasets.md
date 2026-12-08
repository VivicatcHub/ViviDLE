# Datasets

A universe is three JSON files in `public/data/<id>/`, plus one line in `public/data/index.json`.
Nothing else in the app knows about Naruto, One Piece or Tower of God (bar the optional skin and logo:
see [A colour per universe](#a-colour-per-universe)).

- [Adding your own universe](#adding-your-own-universe)
- [`config.json`](#configjson)
- [`characters.json`](#charactersjson)
- [Translating a universe](#translating-a-universe)
- [A colour per universe](#a-colour-per-universe)
- [Portraits](#portraits)
- [Data accuracy](#data-accuracy)

## Adding your own universe

1. Create `public/data/<your-id>/config.json` and `characters.json`.
2. Optionally translate it: `i18n/<lang>.json` plus a `locales` entry in the config.
3. Register it in `public/data/index.json`:

```json
{
  "default": "naruto",
  "datasets": [
    { "id": "naruto", "name": "Naruto", "color": "#f97316", "counts": { "easy": 84, "hard": 86 } },
    { "id": "onepiece", "name": "One Piece", "color": "#0ea5e9", "counts": { "easy": 75, "hard": 92 } },
    { "id": "towerofgod", "name": "Tower of God", "color": "#e01a4f", "counts": { "easy": 57, "hard": 123 } }
  ]
}
```

The `id` is the first segment of every URL for that universe, so it can't be one of the reserved
segments in `src/lib/universes.ts` (`universes`, the picker's address, and the old universe-less
bookmarks `game`, `stats`, `vivre-card`…). With more than one entry, the universe button in the
header opens the universe picker at `/universes`, which is also where a first-time visitor to `/`
lands; `default` decides where a universe-less bookmark (`/game/value`) goes for someone who has
never played.

`counts` is how many characters each level holds. The picker shows the total on the universe's card
without downloading every `characters.json` for one number; `npm test` fails with the right values
if it drifts from the roster, so update it along with the characters.

> [!TIP]
> `npm test` validates every universe listed here: unique, unreserved ids and names, `counts`, a difficulty on every
> character, no empty level, ordinal values inside their `order`, and translations that actually
> translate.

## `config.json`

```jsonc
{
  "id": "naruto",
  "name": "Naruto",
  "nameKey": "name", // character field holding the display name
  "imageKey": "image", // character field holding the portrait URL
  "locales": ["fr"], // languages with a file in i18n/
  "attributes": [
    { "key": "village", "label": "Village", "type": "text" },
    { "key": "affiliations", "label": "Affiliations", "type": "list" },
    { "key": "age", "label": "Age", "type": "number", "unit": "years" },
    {
      "key": "rank",
      "label": "Rank",
      "type": "ordinal",
      "order": ["Genin", "Chūnin", "Jōnin", "Kage"],
    },
    {
      "key": "debutArc",
      "timeline": true, // an ordinal read as the story's timeline: its Classic cell opens the arc timeline
      "label": "Debut arc",
      "type": "ordinal",
      "order": ["Prologue", "Chūnin Exams"],
    },
  ],
  "games": {
    "classic": { "attributes": ["image", "village", "rank"] },
    // "label" and "description" name a game after what it shows: the tab, the heading
    // ("Quote DLE") and the share lines follow. Without them, the app's generic words.
    // "hints": what this game hints first, weakest first; the top-level "hints" back them up.
    "value": {
      "label": "Quote",
      "description": "Who said it?",
      "hints": ["debutArc", "village", "rank"],
      "attributes": ["quote"],
    },
    "hidden": { "levels": 6 }, // the Blurred game; "imageKey" can point it at another image field
    "zoomed": { "levels": 6 },
  },
  "portraits": {
    "symbolKey": "village", // field the placeholder generator draws a symbol for
    "emblem": "headband", // "headband" (default) or "flag"
  },
  "vivreCard": {
    "subtitle": "village", // the one field on each card's second line
    "highlight": ["village", "rank"], // shown under the answer on the result card
    "filters": ["village", "rank"], // offered as filter chips
  },
}
```

Attribute types decide how a guess is scored:

| Type      | 🟩 Green                                 | 🟨 Yellow                              | 🟥 Red                                      |
| --------- | ---------------------------------------- | -------------------------------------- | ------------------------------------------- |
| `text`    | exact match                              | —                                      | anything else                               |
| `list`    | same set                                 | overlapping, a value missing or extra  | no value in common                          |
| `symbols` | same as `list`, drawn as icons           |                                        |                                             |
| `number`  | equal                                    | —                                      | wrong, **with an arrow** towards the answer |
| `ordinal` | same entry in `order`                    | —                                      | wrong, **with an arrow** towards the answer |
| `image`   | never coloured, just shows the portrait  |                                        |                                             |

`value` picks one of its `attributes` per day, so the clue rotates too.

## `characters.json`

An array of objects. `id` is required and must be stable: it is the `localStorage` key and the
`?character=` link target. `difficulty` is `1` (Easy) or `2` (Hard) and defaults to 1. `aliases` are
extra spellings accepted by the search box. Everything else is whatever your `attributes` reference.

```json
{
  "id": 2,
  "name": "Naruto Uzumaki",
  "difficulty": 1,
  "aliases": ["Seventh Hokage"],
  "image": "https://static.wikia.nocookie.net/naruto/images/7/7d/Naruto_Part_II.png/revision/latest/scale-to-width-down/600",
  "ninja-rank": "Genin",
  "affiliations": ["Konoha", "Mount Myōboku"],
  "age": 17
}
```

`id` can be a number (Naruto) or a slug (One Piece uses `"monkey-d-luffy"`).

Search ignores case and accents, so `Hyuga` finds `Hyūga`.

## Translating a universe

The app's own words live in TypeScript (see [internals](internals.md#languages)). A universe's words
are JSON, in `public/data/<id>/i18n/<lang>.json`:

```jsonc
{
  "attributes": { "village": "Village", "debutArc": "Arc d'apparition" }, // column labels
  "games": { "value": { "label": "Citation", "description": "Qui a dit ça ?" } }, // game names
  "values": { "Male": "Homme", "Land of Waves": "Le Pays des Vagues" }, // and their contents
}
```

- `characters.json` stays canonical. Comparison, ordinal `order`, filter chips and storage keys all
  run on the canonical strings, so switching language never changes whether a guess is green.
- `values` is one flat map: a value means the same thing wherever it appears. Units (`"M berries"`)
  are keyed there too.
- Only list entries that actually differ. Proper nouns (Konohagakure, Akatsuki, East Blue) stay
  out, and the tests reject an entry that translates a value to itself.
- Character **names** are never translated: they are what the search box indexes. French names
  (Itachi Uchiwa, Baggy, Kobby…) are added as `aliases` instead.

`games` is hand-written: the data scripts that regenerate `fr.json` carry it over untouched.

| Game    | Naruto   | One Piece | Tower of God |
| ------- | -------- | --------- | ------------ |
| Value   | Citation | Fruit     | Citation     |
| Blurred | Jutsu    | _Flou_    | _Flou_       |

The other games keep the app's generic names (_Personnage_, _Zoom_).

A universe opts in with `"locales": ["fr"]`. A missing or broken file costs the translation, not the
game: the universe falls back to its canonical text.

## A colour per universe

`color` in `index.json` is the universe's accent: logo, active tab, buttons, focus ring, header
band, its card on the universe picker and page backdrop all follow it. It lives in `index.json` rather than `config.json` so the
colour is up before the universe has loaded.

Only the **hue** of the hex reaches the page. `src/lib/theme.ts` converts it to OKLCH and rebuilds
`--primary`, `--primary-foreground` and `--ring` at the lightness each theme was designed around.
Chroma is clamped, and `--ring` sits 18° further round the wheel for the logo gradient.

> [!NOTE]
> Pick a hue clear of green, amber and red (the Classic grid's feedback colours). The tests require
> 30° of hue between any two universes.

A skin in `src/universes.css` keys off `:root[data-universe="<id>"]` for the page, and should also
list `[data-skin="<id>"]` (and `.dark [data-skin="<id>"]` for its dark block): that is how its card
on the universe picker wears the universe's palette and display face on a neutral page. The card
draws `UniverseMotif` from `src/components/UniverseArt.tsx` (the page's motif at card size) and the
logo from `public/brand/<id>/logo-256.png` (`logo-128.png` on a 1x screen), both optional: without
them the card keeps a plain glow and the universe's sigil. `scripts/brand/build.sh` generates the
logos from `brand/<id>.png`.

## Portraits

Both universes point `image` at the wikis' own infobox art: the official MediaWiki thumbnail URL
(`…/scale-to-width-down/600` for Narutopedia, `/400` for the One Piece Wiki), **hot-linked** rather
than copied.

> [!WARNING]
> The Fandom CDN refuses scripted downloads (HTTP 403) but serves browsers that send a normal
> `Referer`. If it ever starts refusing other sites too, every portrait falls back to the
> character's initials and the Blurred and Zoomed games become unplayable. Don't add a
> `no-referrer` policy: requests without a referer are the ones it refuses today.

- Naruto uses the Part II portrait where the infobox has one.
- One Piece art is full-body, so portraits are cropped from the top (`object-top` in
  `CharacterAvatar`, `center top` in the image games).
- Naruto's Blurred game reads `signature-jutsu` instead: the infobox image of one emblematic jutsu per
  character (80 of them), so only those characters can be its answer.
- `assetUrl()` in `src/lib/utils.ts` leaves absolute URLs alone and puts local paths under
  `BASE_URL`, so both kinds work from a sub-path deploy.

### Fallback: generated placeholders

`npm run portraits [dataset]` is a fallback for a universe with no artwork. It draws one SVG per
character into `public/images/<dataset>/` from `hairStyle`, `hairColor`, `eyeColor` and `accent`, plus
an emblem for the field named by `portraits.symbolKey`:

| Emblem     | Looks like                                          | Fits                       |
| ---------- | --------------------------------------------------- | -------------------------- |
| `headband` | A forehead protector plate, hair cut straight above | Naruto, keyed on `village` |
| `flag`     | A jolly roger on a pole beside the character        | One Piece, keyed on `crew` |

The bundled universes don't use it any more. To switch back, point each character's `image` at
`/images/<dataset>/<id>.svg`. A value the generator doesn't know falls back to a plain circle and grey
hair; any `.png`/`.jpg` you drop in that folder is left alone.

## Data accuracy

Every field comes from the Fandom wikis (English for the facts, French for the French words), not
from memory. `scripts/data/sync_<universe>.py` reads them again, shows what changed and applies
what you accept: see [`scripts/data/README.md`](../scripts/data/README.md). The opening comment of
each script lists where each of its fields comes from.

Difficulty is a fame score (AniList favourites, wiki backlinks, article length, language editions):
the best-known characters are Easy, the rest Hard.

### Naruto: [Narutopedia](https://naruto.fandom.com)

| Field                              | Source                                                                                                      |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| gender, status, species, age, rank | infobox; age and rank are the Part II values (Part I when there is no Part II)                              |
| affiliations                       | infobox, kept to villages, Akatsuki, Root and the three summoning lands; anime-only entries dropped         |
| nature types, kekkei genkai        | infobox `nature type`, `Kekkei Genkai` / `Tota` / `Mora`                                                    |
| classifications                    | infobox (Sensor Type, Jinchūriki, Sage, S-rank, Sannin…)                                                    |
| jutsu types                        | every jutsu the wiki lists for the character, cooperation jutsu excluded: Ninjutsu from 3, others from 2    |
| debut, debut arc                   | manga debut chapter → the arc the wiki gives that chapter; the 19 manga arcs, fillers excluded              |
| signature jutsu                    | the picture of one of the character's manga jutsu                                                           |
| quote                              | an English quote and its French counterpart, paired by chapter/page reference                               |

> [!NOTE]
> The data stops at chapter 699: nothing from the epilogue or _Boruto_. A character sealed in the
> _Boruto_ era ("Incapacitated") is alive.

### One Piece: [One Piece Wiki](https://onepiece.fandom.com)

- Gender and Haki come from the categories, debut saga from the first chapter (a silhouette-only
  first appearance is skipped when a real one follows).
- Bounty is in berries (the live one, else the last struck-through one), age is the latest one.
- `crew` is one of the character's groups (the first current one for a new character).
- `title` is one of the official epithets with `…` standing in for the character's own name
  ("… of the Beasts"), in English from the English wiki and in French from the French one.
- `signatureAttack` is one of the character's techniques on the wiki (its official English name when
  the wiki gives the VIZ one); the French text is the romanised name the French wiki uses.
- `hairColor` is one the "Appearance" section names.

A few values are genuinely unknown in canon and are stored as `—` or left out.

### Tower of God: [Tower of God Wiki](https://towerofgod.fandom.com)

- Gender falls back on the _Males_ / _Females_ categories; the debut on the French wiki.
- `rank` is the current one, folded to Regular → Ranker → High Ranker. `family` is the Great
  Family (or Zahard), else `None`.
- `debutArc` places the first appearance (volume + chapter) in the main arcs of the wiki's
  _List of Arcs_.
- Hair and eye colours are folded to a base palette. Colours that are also a character's name
  (White, Grey) stay untranslated, since the value map is shared with the name column.
- `quote` is an English quote that does not say the speaker's own name, with the French wiki's
  quote at the same chapter (or a French translation kept from before).
- Portraits are the wiki's page images: webtoon panels, so some carry speech bubbles.
