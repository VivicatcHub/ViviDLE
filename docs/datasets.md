# Datasets

A universe is three JSON files in `public/data/<id>/`, plus one line in `public/data/index.json`.
Nothing else in the app knows about Naruto, One Piece, Tower of God or Pokémon (bar the optional skin and logo:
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
> `npm test` validates every universe listed here: unique, unreserved ids and names, `counts`, games
> the engine can read, a difficulty on every character, no empty level, ordinal values inside their
> `order`, and translations that actually translate.

## `config.json`

```jsonc
{
  "id": "naruto",
  "name": "Naruto",
  "nameKey": "name", // character field holding the display name
  "imageKey": "image", // character field holding the portrait URL
  "locales": ["fr"], // languages with a file in i18n/
  // "names": { "en": "nameEn", "fr": "nameFr" }, // optional: see Localised names
  "attributes": [
    { "key": "village", "label": "Village", "type": "text" },
    { "key": "affiliations", "label": "Affiliations", "type": "list" },
    { "key": "age", "label": "Age", "type": "number", "unit": "years" },
    {
      "key": "rank",
      "label": "Rank",
      "type": "ordinal",
      "order": ["Genin", "Chūnin", "Jōnin", "Kage"],
      // "ladders": [["Genin", "Chūnin"], ["Jōnin", "Kage"]], // optional: see Ladders below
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
  "difficulty": { "levels": [1, 2] }, // optional: see Difficulty levels below
  "portraits": {
    "symbolKey": "village", // field the placeholder generator draws a symbol for
    "emblem": "headband", // "headband" (default) or "flag"
  },
  "vivreCard": {
    "name": "Bingo Book", // what the universe calls its file on every character
    "gender": "masculine", // the name's gender, for French agreement ("le Bingo Book")
    "subtitle": "village", // the one field on each card's second line
    "highlight": ["village", "rank"], // shown under the answer on the result card
    "filters": ["village", "rank"], // offered as filter chips
  },
}
```

Attribute types decide how a guess is scored:

| Type      | 🟩 Green                                | 🟨 Yellow                             | 🟥 Red                                      |
| --------- | --------------------------------------- | ------------------------------------- | ------------------------------------------- |
| `text`    | exact match                             | —                                     | anything else                               |
| `list`    | same set                                | overlapping, a value missing or extra | no value in common                          |
| `symbols` | same as `list`, drawn as icons          |                                       |                                             |
| `number`  | equal                                   | —                                     | wrong, **with an arrow** towards the answer |
| `ordinal` | same entry in `order`                   | —                                     | wrong, **with an arrow** towards the answer |
| `image`   | never coloured, just shows the portrait |                                       |                                             |

`value` picks one of its `attributes` per day, so the clue rotates too.

### Ladders

An `ordinal` can split its `order` into `ladders`: rank scales that don't compare with each other.
Two values on the same ladder get an arrow; anything else (another ladder, or a value on none) is
just green or red, and the red cell's pop-up says the answer is neither this value nor anything on
its ladder. The Hard column pop-up counts its steps on the answer's ladder only. `order` still lists
every value (it sorts the Vivre Card filters), and each ladder must follow it.

Demon Slayer's `rank` is the one user: the Corps (Demon Slayer → Tsuguko → Hashira → Oyakata) and
the demons (Demon → Lower Rank Six … One → Upper Rank Six … One → Demon King), with None, Kakushi
and Swordsmith on no ladder. A Hashira is not "below" a Lower Rank, so no arrow claims it is.

### Mini games

`games` lists the universe's mini games **in tab order**. The key is the game's id: the storage keys, the
stats and the daily seeds are built from it, so a game keeps it for good once anyone has
played it. Any number of games works (all universes have four), several of one kind included.

| Field                           | For     | Meaning                                                                                        |
| ------------------------------- | ------- | ---------------------------------------------------------------------------------------------- |
| `kind`                          | all     | `classic` (the grid), `value` (one clue, name its owner) or `image` (a hidden picture)         |
| `slug`                          | all     | the URL segment, `/<universe>/game/<slug>`; defaults to the id                                 |
| `icon`                          | all     | a lucide icon in kebab case (`quote`, `swords`, `paw-print`…), from the list in `GameIcon.tsx` |
| `label`, `description`, `hints` | all     | as above                                                                                       |
| `tour`                          | all     | the welcome tour's sentence under the game's demo; defaults to the app's own for its kind      |
| `attributes`                    | classic | the grid's columns                                                                             |
| `attributes`                    | value   | the fields the clue is drawn from, one per day (each value game on its own seed)               |
| `clue`                          | value   | how the clue is written: `attribute` (default), `quote` or `translation`; see below            |
| `effect`                        | image   | `blur` (default), `zoom`, `silhouette` or `none`                                               |
| `imageKey`                      | image   | the character field holding the picture; defaults to the portrait                              |
| `levels`                        | image   | misses it takes to reveal the picture; 6 by default                                            |
| `fit`                           | image   | `cover` (default: cropped, kept to the top) or `contain` (whole, centred, with a margin)       |
| `anchor`                        | zoom    | `fixed` (default: one of six points of the square) or `opaque` (moved onto the drawing)        |

The four ids every universe started with need none of it: `classic` and `value` are their own
kinds, `hidden` is a `blur` picture at the slug `blurred` and `zoomed` a `zoom` one. Any other id
must say its `kind`. The picture effects:

| Effect       | At the start                        | Each miss                                  | Fits                                                |
| ------------ | ----------------------------------- | ------------------------------------------ | --------------------------------------------------- |
| `blur`       | blurred                             | a little sharper                           | portraits                                           |
| `zoom`       | zoomed right in on one of 6 anchors | pulls the camera back                      | portraits                                           |
| `silhouette` | drawn solid black                   | a step lighter, the picture itself at last | artwork on a transparent background, with `contain` |
| `none`       | the picture as it is                | nothing: only the hints change             | a picture hard enough by itself                     |

A silhouette stands on a pale spotlight in both themes, so the black shape always reads. A zoom on
artwork with a transparent background takes `"anchor": "opaque"`: the picture is read through a
canvas (its host must send CORS headers, as PokéAPI's sprites do) and the day's anchor moves to the
nearest point whose first close-up is at least 70 % drawing, so the player never starts on empty
background. Without CORS the anchor stays where it was.

The clue styles (`src/lib/clues.ts`):

| `clue`        | The card shows                                                     | A right answer                     |
| ------------- | ------------------------------------------------------------------ | ---------------------------------- |
| `attribute`   | the day's field, translated (quoted if the field is `quote`)       | anyone with the same value         |
| `quote`       | the same, always in quotation marks                                | anyone with the same value         |
| `translation` | the answer's name in another of the universe's [`names`](#localised-names) languages, labelled with that language (its English name on the French site, its French name on the English one) | the answer only |

`translation` needs `names`, and `attributes` naming any filled field (the name column does). It
only ever asks about characters whose names differ between languages beyond accents and case
(Pikachu is Pikachu everywhere), the same pool whatever the player's language, and its search box
takes the player's language's name only: no other language, no alias, or typing the clue back would
win.

Two value
games, three picture games (a silhouette among them) and an Easy-only universe look like this:

```jsonc
"games": {
  "classic": { "label": "Pokémon", "attributes": ["image", "name", "type", "generation"] },
  "value": { "label": "Quote", "attributes": ["quote"] },
  "technique": {
    "kind": "value",
    "label": "Technique",
    "description": "Who uses it?",
    "icon": "swords",
    "attributes": ["breathingForm", "bloodDemonArt"],
    "clue": "quote",
  },
  "silhouette": {
    "kind": "image",
    "effect": "silhouette",
    "fit": "contain",
    "imageKey": "artwork",
    "icon": "contrast",
  },
  "constellation": { "kind": "image", "effect": "none", "imageKey": "constellation", "fit": "contain", "icon": "star" },
  "zoomed": { "levels": 6 },
},
"difficulty": { "levels": [1] },
```

A hint key can be built on a value game's clue: `{clue}` stands for the field the game shows today,
so `"hints": ["weapon", "{clue}Icon"]` on a game drawing from `["skill", "burst"]` hints `skillIcon`
on a skill day and `burstIcon` on a burst day (Genshin Impact's Attack game). Other games skip such
a key. A hint whose field is an `image` shows the picture, small, on a dark tile (game icons are
often white line art).

`npm test` runs `gameConfigErrors()` on every universe: a missing `kind`, an unknown effect, two
games on one slug fail it.

### Difficulty levels

`difficulty` is optional. Without it a universe plays Easy and Hard, each from the characters
rated at that level.

- `"levels": [1]`: an **Easy-only** universe. No level switch, no Hard URL (it redirects to Easy),
  no level chips on the stats or the Vivre Card, no difficulty dots, and the tour and the share
  lines say nothing of levels. Every character must then be rated 1.
- `"hardIncludesEasy": true`: Hard draws from Easy's characters as well as its own. Easy is
  unchanged, a character keeps its own badge (an Easy one stays Easy on the Vivre Card, whose
  level filter goes by badge), and Hard never asks about one of the same day's Easy answers.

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
  "games": {
    "value": { "label": "Citation", "description": "Qui a dit ça ?" },
  }, // game names
  "values": { "Male": "Homme", "Land of Waves": "Le Pays des Vagues" }, // and their contents
}
```

- `characters.json` stays canonical. Comparison, ordinal `order`, filter chips and storage keys all
  run on the canonical strings, so switching language never changes whether a guess is green.
- `values` is one flat map: a value means the same thing wherever it appears. Units (`"M berries"`)
  are keyed there too.
- Only list entries that actually differ. Proper nouns (Konohagakure, Akatsuki, East Blue) stay
  out, and the tests reject an entry that translates a value to itself.
- Character **names** are not translated through `values`: they are what the search box indexes.
  French spellings (Itachi Uchiwa, Baggy, Kobby…) are added as `aliases`, unless the universe
  [localises its names](#localised-names).

`games` is hand-written, keyed by game id like the config (`label`, `description`, `tour`): the
data scripts that regenerate `fr.json` carry it over untouched.

| Game    | Naruto   | One Piece | Tower of God | Demon Slayer |
| ------- | -------- | --------- | ------------ | ------------ |
| Value   | Citation | Fruit     | Citation     | Citation     |
| Blurred | Jutsu    | _Flou_    | _Flou_       | —            |

Demon Slayer adds a second value game, `technique` (_Technique_), and plays Zoom instead of Blurred.

Genshin Impact names all four of its games: _Personnage_, _Flou_, _Constellation_ and _Attaque_.

The other games keep the app's generic names, by kind and effect (_Personnage_, _Valeur_, _Flou_,
_Zoom_, _Silhouette_, _Image_).

Jujutsu Kaisen names its blurred game _Jujutsu_ (it blurs a technique, not a portrait), and both
Jujutsu Kaisen and Bleach add a value game `technique` (_Technique_) and play Zoom.

The file on every character can be renamed too: `"vivreCard": {"name": "Grande Bibliothèque
spirituelle", "gender": "feminine"}` in `fr.json` (Genshin Impact, Demon Slayer, Jujutsu Kaisen and
Bleach do). The other universes keep their config's name, Pokédex and Bingo Book being the same in
French.

Pokémon names its four games itself: _Pokémon_, _Silhouette_, _Zoom_ and _Langue inversée_
(_Reverse language_ in English).

A universe opts in with `"locales": ["fr"]`. A missing or broken file costs the translation, not the
game: the universe falls back to its canonical text.

### Localised names

Where characters really change names with the language (Bulbasaur is Bulbizarre in French), the
config lists the field holding each language's name:

```jsonc
"nameKey": "name", // the canonical name, English here
"names": { "en": "nameEn", "fr": "nameFr" },
```

```json
{ "id": 1, "name": "Bulbasaur", "nameFr": "Bulbizarre" },
{ "id": 25, "name": "Pikachu" }
```

- A character without one of those fields is called by its `nameKey` in that language too, so the
  data only spells out the names that differ (`nameEn` is in no character: it is always `name`).
- On load (`localizeNames()` in `src/lib/names.ts`), the player's language's name becomes the
  `nameKey`: the grid, the search box, the result card, the Vivre Card, the share text, the tour and
  the backstage page all show it, with no change of their own. A language missing from `names`
  keeps the canonical name.
- The search box accepts every language's name, plus the `aliases`: an English player typing
  "Bulbizarre" still finds Bulbasaur.
- Ids, storage keys and daily answers never depend on a name: switching language renames the
  characters, it never changes the day's answer.
- A `names` field can't be the `nameKey` itself (it is overwritten on load). `npm test` checks that,
  and that names are unique in every language.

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

Pokémon points `image` at the official artwork PokéAPI lists for each species' default form
(`sprites.other["official-artwork"].front_default`), hot-linked from the
[PokeAPI/sprites](https://github.com/PokeAPI/sprites) repository on `raw.githubusercontent.com`. It
serves any referer, or none, and sends `Access-Control-Allow-Origin: *`, which the zoom game's
`opaque` anchor needs. The pictures are 475 px PNGs of 100–200 kB, loaded lazily.

The wiki universes point `image` at the wikis' own infobox art: the official MediaWiki thumbnail URL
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
- Demon Slayer uses the infobox's "Anime" picture (`/400`), else its only one (manga art for the
  characters the anime has not reached).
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

Every field comes from the Fandom wikis (English for the facts, French for the French words), or
from PokéAPI for Pokémon, not from memory. `scripts/data/sync_<universe>.py` reads them again, shows what changed and applies
what you accept: see [`scripts/data/README.md`](../scripts/data/README.md). The opening comment of
each script lists where each of its fields comes from.

Difficulty is a fame score (AniList favourites, wiki backlinks, article length, language editions):
the best-known characters are Easy, the rest Hard. Pokémon goes by generation instead.

### Naruto: [Narutopedia](https://naruto.fandom.com)

| Field                              | Source                                                                                                   |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------- |
| gender, status, species, age, rank | infobox; age and rank are the Part II values (Part I when there is no Part II)                           |
| affiliations                       | infobox, kept to villages, Akatsuki, Root and the three summoning lands; anime-only entries dropped      |
| nature types, kekkei genkai        | infobox `nature type`, `Kekkei Genkai` / `Tota` / `Mora`                                                 |
| classifications                    | infobox (Sensor Type, Jinchūriki, Sage, S-rank, Sannin…)                                                 |
| jutsu types                        | every jutsu the wiki lists for the character, cooperation jutsu excluded: Ninjutsu from 3, others from 2 |
| debut, debut arc                   | manga debut chapter → the arc the wiki gives that chapter; the 19 manga arcs, fillers excluded           |
| signature jutsu                    | the picture of one of the character's manga jutsu                                                        |
| quote                              | an English quote and its French counterpart, paired by chapter/page reference                            |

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

### Genshin Impact: [Genshin Impact Wiki](https://genshin-impact.fandom.com) and [Project Amber](https://gi.yatta.moe)

A game rather than a manga, so two sources: the Fandom wiki (English, and French for element and
region names) for who is in and the facts, and Project Amber (gi.yatta.moe), a data API read from
the game files in every language, for the talents, the ascension stat, the in-game titles and the
official French names. Each fact the two both give (element, weapon, rarity, body type) is checked
against the other.

| Field                       | Source                                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------------- |
| roster                      | the wiki's _Playable Characters_, released as of the run; Easy only                                     |
| element, weapon, rarity     | infobox; icons are the wiki's `Element <X>.png` and `Icon <Weapon>.png`                                  |
| region                      | infobox `region`, emblem `Emblem <Region>.png`; Nod-Krai is its own region, as on the wiki               |
| body                        | the _<Short/Medium/Tall> <Female/Male> Characters_ category (the in-game model); text, not ordinal       |
| version                     | the _Released in Version …_ category; `order` is 1.0 → 5.8, Luna I → Luna VIII, 7.0 → the latest         |
| ascension, title            | Project Amber, in English and French                                                                    |
| skill, burst (+ icons)      | Project Amber's first Elemental Skill and Elemental Burst; icons are the wiki's `Talent <Name>.png`      |
| image, splash, constellation | the wiki's `<Name> Icon.png`, the infobox's _Wish_ art, the constellation page's star chart            |

- **The Traveler** is two characters, **Aether** and **Lumine** (one wiki page, two redirects).
  Their element is the list of every element they have resonated with in a released version (all
  seven today), so their Element cell is yellow against anyone but themselves. Their talents and
  constellation depend on the element, so they have none: they are never the answer of the
  Constellation or Attack games (a game only asks about characters who have its field).
- **Region "Unknown"** (French _Inconnue_, the wiki's _Nation Unknown_ emblem) is for a character
  whose infobox names no region: Aloy, Skirk, Nicole, and the Traveler.
- The Miliastra Wonderland **Manekin** and **Manekina** are left out: customisable avatars with no
  element, constellation or region.
- Body types read _Short / Medium / Tall_ and _Female / Male_ like the wiki's categories; French
  _Femme (petite)_ etc. from `dictionaries/genshin.fr.json`.
- French character names that differ (_Shogun Raiden_, _Nomade_, _Voyageur_…) are aliases.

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

### Pokémon: [PokéAPI](https://pokeapi.co)

The 1025 species of the National Pokédex (to Scarlet & Violet), each in its default form only: no
regional form, Mega Evolution or Gigantamax. The id is the National Pokédex number.

| Field                | Source                                                                                                   |
| -------------------- | -------------------------------------------------------------------------------------------------------- |
| name, nameFr         | `pokemon-species` names in English and French; `nameFr` only where it differs                            |
| image                | the default `pokemon`'s official artwork                                                                 |
| type1, type2         | the default form's types in slot order; `None` for a single type                                         |
| generation           | the species' generation, in PokéAPI's English ("Generation I"…), French from PokéAPI ("1re Génération")  |
| stage                | depth in the `evolution-chain`: Base, Stage 1, Stage 2, or Doesn't evolve for a chain of one             |
| color                | the Pokédex colour (`pokemon-color`), French from PokéAPI                                                |
| height, weight       | the default form's, from decimetres and hectograms to m and kg                                           |
| category             | the species' flags: Legendary, Mythical, Baby, else Regular (French words of the French games)           |
| captureRate          | the species' capture rate, 3 to 255 (higher is easier); with `category`, what the Surprise column draws  |
| difficulty           | Generation I is Easy; Generations II to IX are Hard, which also draws from Easy (`hardIncludesEasy`)     |
| type icons           | `public/data/pokemon/assets/types/`: PokéAPI's Scarlet & Violet `symbol_icon` of each type               |

- **Babies count as a stage.** The stage follows the evolution chain as the games record it, babies
  included: Pichu is the Base, so Pikachu is Stage 1 and Raichu Stage 2. A branch keeps its depth
  (every Eeveelution is Stage 1). A Pokémon whose chain holds only itself "Doesn't evolve".
- Type, colour and generation words are PokéAPI's own French names. The stages and `None` follow the
  French trading card game (De base, Niveau 1, Niveau 2, N'évolue pas, Aucun).
- A species PokéAPI adds after n° 1025 is reported, not added: raise `SPECIES_COUNT` in the script
  once you have decided to.

### Demon Slayer: [Kimetsu no Yaiba Wiki](https://kimetsu-no-yaiba.fandom.com) and its [French edition](https://kimetsu-no-yaiba.fandom.com/fr)

Named characters of the main manga with a picture: anime-only characters, the spin-offs, the light
novels and Kimetsu Academy are left out. Fame (AniList entries 87216 and 101922) splits them into
Easy and Hard, and Hard also deals Easy's characters (`hardIncludesEasy`): Hard alone would only
have two characters with a technique.

- The two wikis barely link to each other, so French pages are found by their kanji (the infobox's
  `kanji` / `japonais`, or the bold title's ruby text).
- French values: the French page of the value's page, the French infoboxes (gender, race, status),
  the French arc pages (by chapter range), then `scripts/data/dictionaries/demonslayer.fr.json` for
  ranks and colours.
- The French wiki has few quotes: six come from it, the other 64 French quotes are translations
  written for the game, kept in the dictionary.
- Rank names follow the English wiki ("Upper Rank Three"); French is the French wiki's
  "Troisième Lune Supérieure".

### Jujutsu Kaisen: [Jujutsu Kaisen Wiki](https://jujutsu-kaisen.fandom.com) and its [French edition](https://jujutsu-kaisen.fandom.com/fr)

The named characters of the main manga and of _Jujutsu Kaisen 0_ with a picture; those who only
appear in _Jujutsu Kaisen Modulo_, the sequel, are left out. Fame (AniList entries 101517 and
113415) splits them into Easy and Hard, and Hard also deals Easy's characters
(`hardIncludesEasy`), like Demon Slayer: few Hard characters have a technique of their own.

| Field                      | Source                                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| gender, status, height     | infobox                                                                                                      |
| race                       | infobox, current entries, folded to Human, Cursed Spirit, Incarnation, Death Painting, Cursed Corpse         |
| affiliation                | infobox, current entries; the two schools folded to Tokyo / Kyoto Jujutsu High, a person dropped             |
| grade                      | infobox `class`, the latest; one ladder from Grade 4 to Special Grade, None for the ungraded                 |
| debutArc                   | manga debut chapter (`0-n` is _Jujutsu Kaisen 0_, the Cursed Child Arc) in the Story Arcs' chapter ranges   |
| hair, eyes                 | infobox, folded to a base palette, the anime's colour first                                                  |
| technique, domainExpansion | the technique pages (Innate / Inherited Technique, Domain Expansion) that list the character as their user  |
| domain                     | Yes / No: whether the character has a Domain Expansion                                                       |
| techniqueImage             | the anime still (else manga panel) of a technique only this character of the roster uses: domain first      |

- **A technique's users.** A use the page qualifies (Temporarily, Copied, Formerly, via …) does not
  count: Limitless is Gojo's, not Yuta's. Two characters may share one (Eso and Kechizu's Rot
  Technique): the Technique game accepts either.
- **The Jujutsu game** (Blurred) shows `techniqueImage`, so only the characters with one (about 45)
  can be its answer. Animated GIFs are skipped: the blur needs a still.
- French values: the French page of the value's English page (techniques, domains, arcs, groups),
  then `scripts/data/dictionaries/jujutsukaisen.fr.json`. Two by hand in `fr.json`: Malevolent
  Shrine is _Autel Démoniaque (Territoire)_, so it reads apart from Shrine (_Autel Démoniaque_), and
  Noritoshi Kamo the ancestor keeps his English name, the French wiki's being his descendant's.

### Bleach: [Bleach Wiki](https://bleach.fandom.com) and its [French edition](https://bleach.fandom.com/fr)

The named characters of the manga with a picture: the categories for anime, film, novel and
video-game originals and _Burn the Witch_ are left out, and so are the group pages and the pages of
a Zanpakutō spirit (Zangetsu, Katen Kyōkotsu, Zabimaru…), which carry their wielder's infobox. Fame
(AniList entries 30012, 269 and 116674) puts the 80 best-known on Easy; Hard is the other 178.

| Field                                        | Source                                                                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| image                                        | the infobox picture captioned 2001 (the _Thousand-Year Blood War_ anime), else the first                                 |
| gender, height, weight                       | infobox (kg)                                                                                                              |
| race                                         | categories: Human, Shinigami, Hollow, Arrancar, Quincy, Fullbringer, Modified Soul; Soul if none, else Unknown         |
| affiliation                                  | categories, plus Arrancar Army, Xcution, Ichigo's Group and Urahara Shop                                                  |
| division                                     | infobox division (or previous one), else its single division category, else None                                         |
| rank                                         | three ladders: the Gotei 13 (Unseated → Captain-Commander), the Arrancars (Número → Espada), the Wandenreich (Soldat → Emperor) |
| status                                       | Deceased category                                                                                                         |
| debutArc                                     | manga debut chapter in the arcs' chapter ranges (_Turn Back the Pendulum_ is chapters −108 to −97)                        |
| shikai, bankai, resurreccion, fullbring      | infobox, placeholders ("None", "Unknown") dropped                                                                         |
| schrift                                      | the epithet's letter ("A: The Antithesis")                                                                                |

- **One owner per release.** A release name two pages claim (a Zanpakutō handed down, a shared
  power) stays on the longest page only, so the Technique game always has one answer.
- Rank checks Royal Guard before Captain, and "Substitute Emperor" (Haschwalth) is not the Emperor.
- **Weight** is only a hint, but it gives the Surprise column a second hidden field among Hard.
- Fandom cuts infobox JSON at 64 KiB: the client (`common/wiki.py`) salvages the nodes before the
  cut instead of losing the page.
- French values: the French page of the value's page, then `scripts/data/dictionaries/bleach.fr.json`
  for ranks (Vice-capitaine, Officier de rang), divisions (_1re Division_), races and arcs. Four French
  names the wiki offers are refused in `decisions/bleach.json` (Hooleer, Keisuke Sorimachi, Rudbornn
  Chelute, the Soul King keep theirs).
- The Blurred game blurs the portrait.
