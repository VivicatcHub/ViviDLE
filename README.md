# ViviDLE

A daily character-guessing game in the spirit of [narutodle](https://narutodle.net/), driven entirely
by JSON. There is no backend: drop a different `config.json` + `characters.json` into
`public/data/<id>/` and you have a different game.

Ships with two datasets: 170 Naruto characters and 167 One Piece characters, checked against the
English and French Fandom wikis (see [Data accuracy](#data-accuracy)).

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script              | What it does                                                                 |
| ------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`       | Dev server                                                                   |
| `npm run build`     | Typecheck + production build into `dist/`                                    |
| `npm run preview`   | Serve the production build                                                   |
| `npm test`          | Unit tests for the daily rotation, the comparison rules and the translations |
| `npm run typecheck` | `tsc --noEmit`                                                               |
| `npm run portraits` | Regenerate the placeholder portraits (see below)                             |

Stack: React + Vite + TypeScript, Tailwind v4, shadcn-style components (`src/components/ui/`),
i18next + react-i18next.

## Routes

Every screen sits under the universe it belongs to — `/<dataset>/…` — so a link carries its dataset
with it and the switcher in the header is a plain navigation to the same screen one segment over.

| Route                         | Page          | How it plays                                                                         |
| ----------------------------- | ------------- | ------------------------------------------------------------------------------------ |
| `/naruto/vivre-card`          | Vivre Card    | Every character, searchable and filterable, with a detail panel of every field.      |
| `/naruto/game/classic/easy`   | Character DLE | A grid of attribute columns; each guess colours in green / yellow / red with arrows. |
| `/onepiece/game/value/medium` | Value DLE     | One field of the answer is revealed (a title, a signature move). Name the character. |
| `/onepiece/game/blurred/hard` | Blurred DLE   | A heavily blurred portrait sharpens with every wrong guess.                          |
| `/onepiece/game/zoomed/easy`  | Zoomed DLE    | A deep crop of the portrait zooms out with every wrong guess.                        |

The last segment is the difficulty (`easy`, `medium`, `hard`); a game URL without one lands on the
difficulty you last played, and one aimed at a level you have not unlocked yet lands on the highest
one you have. The four mini games each have their own answer for the day, per dataset
and per difficulty.

A URL without a universe is redirected to the one you last played (`localStorage`), falling back to
`default` in `index.json`: `/` and older links such as `/game/value` still land somewhere sensible.

Progress, stats and streaks live in `localStorage`, per dataset, per game **and per difficulty**.

Add `?date=2026-08-01` to any game URL to play that day's puzzle — handy for testing.

## Difficulty

Every character carries a `difficulty` of 1, 2 or 3, and each level is played as its own game:

| Level | In the UI | Who is in it                                 | Naruto | One Piece |
| ----- | --------- | -------------------------------------------- | ------ | --------- |
| 1     | Easy      | The names every fan knows by heart           | 20     | 24        |
| 2     | Medium    | Regulars and fan favourites                  | 21     | 16        |
| 3     | Hard      | Deep cuts — not every fan remembers the name | 12     | 10        |

A difficulty is a **roster**, not a scoring rule. It decides which characters the day's answer is
drawn from _and_ which ones the search box will accept, so Easy is a small, fully knowable cast and
Hard is the long tail. Because each level is its own game, each keeps its own progress, its own
distribution and — the point of it — its own streak: losing on Hard leaves your Easy streak alone.

Characters without a `difficulty` count as level 1, so a universe written before this existed stays
playable; its Medium and Hard tabs simply say there is no puzzle there. `test/datasets.test.ts`
holds the bundled universes to a stricter bar: every character rated, and no level left empty.

### The ladder

The three levels are earned, not offered. Medium opens once today's Easy puzzle is **over**, Hard
once Medium is — per mini game, and only for that day: tomorrow you start again at Easy. "Over"
means finished either way, so giving up still opens the next level; the gate is there to walk the
day's roster from the obvious names to the obscure ones, not to punish a bad guess.

A locked tab is inert, and a URL aimed above the ladder — a bookmark of
`/naruto/game/classic/hard` — is redirected back down to the highest level actually open, so the
lock cannot be walked around. A level with no characters is never a gate, since nobody could finish
it.

`unlockedThrough()` in `src/lib/difficulty.ts` is the rule itself, and `useUnlockedDifficulty()`
feeds it from `localStorage`. Writes announce themselves through `subscribeToProgress()`, which is
what makes Medium light up the instant you finish Easy rather than on the next reload.

## Languages

The app is in **French by default**, with English a tap away in the header; the choice is kept in
`localStorage` alongside the theme. French is the default outright rather than "unless your browser
prefers English", so what a first-time visitor sees does not depend on their browser settings.

Two things get translated, and they live apart because they change for different reasons.

**The app's own words** are TypeScript catalogues in `src/i18n/locales/`. `en.ts` is `as const`, which
both types every `t("stats.records")` call and lets `fr.ts` be typed against its shape — a key added
to one and forgotten in the other is a build error, not a stray English string on a French page.
`test/i18n.test.ts` covers what types cannot see: that both languages interpolate the same `{{values}}`,
and that every plural form the language's `Intl.PluralRules` actually returns is written down.

**A universe's words** are JSON, in `public/data/<id>/i18n/<lang>.json`:

```jsonc
{
  "attributes": { "village": "Village", "debutArc": "Arc d'apparition" }, // column labels
  "values": { "Male": "Homme", "Land of Waves": "Le Pays des Vagues" }, // and their contents
}
```

`characters.json` itself stays canonical. The guess comparison, the ordinal `order`, the filter chips'
state and the `localStorage` keys all run on those exact strings, so switching language repaints the
page without ever changing whether a guess is green. `values` is one flat map rather than one per
attribute, because a value means the same thing wherever it appears — Ace's "Fire Fist" is his title
in one column and his signature attack in another. Units (`"M berries"`) are keyed there too.

Entries are only listed where French actually differs: proper nouns (Konohagakure, Akatsuki, Rasengan,
East Blue) read the same in both languages, and the tests reject an entry that translates a value to
itself. Character **names** are never translated — they are what the search box indexes.

A universe opts in by listing the languages it ships:

```json
"locales": ["fr"]
```

Nothing is fetched for a language that isn't listed, and a file that fails to load costs the
translation rather than the game: the universe falls back to its canonical text. So a universe with
no `i18n/` folder at all still works — in English-shaped data with a French interface around it.

## How the daily puzzle works

`src/lib/daily.ts` derives the answer from the day number, so every player sees the same character on
the same day without a server. Characters are dealt as a seeded permutation of the whole roster, one
per day — the roster being the characters at the chosen difficulty — which guarantees two things
(both covered by tests, for each level as well as for the whole cast):

- today's answer is never yesterday's, including across the seam between permutations;
- nothing repeats until the entire roster has been used.

Each game _and each difficulty_ seeds its permutation differently, so the twelve puzzles of a day —
four games × three levels — are independent. Two games can still land on the same character within a
level, and the smaller the level's roster the more often that happens: it is a dozen characters deep
on Hard, so expect it there.

## Adding your own universe

1. Create `public/data/<your-id>/config.json` and `characters.json`.
2. Optionally translate it — `i18n/<lang>.json` plus a `locales` entry in the config (see
   [Languages](#languages)). A universe without one is shown in its canonical text.
3. Register it in `public/data/index.json`:

```json
{
  "default": "naruto",
  "datasets": [
    {
      "id": "naruto",
      "name": "Naruto",
      "color": "#f97316"
    },
    {
      "id": "onepiece",
      "name": "One Piece",
      "color": "#0ea5e9"
    }
  ]
}
```

The `id` is the first segment of every URL for that universe. With more than one entry a switcher
appears in the header; `default` decides where a universe-less URL lands for a first-time visitor.

### A colour per universe

`color` is the universe's accent, and the app wears it: the logo, the active nav tab, the buttons,
the focus ring, the swatch in the switcher and the page backdrop all follow it, so Naruto is orange
and One Piece is Grand Line blue. It lives in `index.json` rather than in `config.json` so the
colour is up before the universe has finished loading, and so the switcher can label every universe
without reading all of them.

Only the **hue** of your hex actually reaches the page. `src/lib/theme.ts` converts it to OKLCH and
rebuilds `--primary`, `--primary-foreground` and `--ring` at the lightness the light and dark themes
were designed around — a near-black hex would otherwise take the text on your buttons with it.
Chroma carries across but is clamped, so a deliberately soft colour stays soft and a grey one is
still given enough colour to read as an accent. `--ring` sits 18° further round the wheel, which is
what keeps the logo's gradient from going flat.

The colour is optional: a universe without one keeps the default palette. Pick a hue clear of the
guess-feedback colours — green, amber and red belong to the Classic grid — and `test/datasets.test.ts`
holds the bundled universes to that, plus 30° of daylight between any two of them.

### `config.json`

```jsonc
{
  "id": "naruto",
  "name": "Naruto",
  "nameKey": "name", // character field holding the display name
  "imageKey": "image", // character field holding the portrait URL
  "locales": ["fr"], // languages with a file in i18n/ (see "Languages")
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
  ],
  "games": {
    "classic": { "attributes": ["image", "village", "rank"] },
    "value": { "attributes": ["title", "signatureJutsu"] },
    "hidden": { "levels": 6 },
    "zoomed": { "levels": 6 },
  },
  "portraits": {
    "symbolKey": "village", // field the placeholder generator draws a symbol for
    "emblem": "headband", // what carries it: "headband" (default) or "flag"
  },
  "vivreCard": {
    "highlight": ["village", "rank"], // shown under each card
    "filters": ["village", "rank"], // offered as filter chips
  },
}
```

Attribute types decide how a guess is scored:

| Type      | Green                                    | Yellow                                 | Red                                         |
| --------- | ---------------------------------------- | -------------------------------------- | ------------------------------------------- |
| `text`    | exact match                              | —                                      | anything else                               |
| `list`    | same set                                 | overlapping — a value missing or extra | no value in common                          |
| `number`  | equal                                    | —                                      | wrong, **with an arrow** towards the answer |
| `ordinal` | same entry in `order`                    | —                                      | wrong, **with an arrow** towards the answer |
| `image`   | never coloured — just shows the portrait |

`value` picks one of its `attributes` per day, so the clue rotates too.

### `characters.json`

An array of objects. `id` is required and must be stable — it is the localStorage key and the
`?character=` link target. `difficulty` is 1, 2 or 3 (see above) and defaults to 1. `aliases` are
extra spellings accepted by the search box. Everything else is whatever your `attributes` reference.

```json
{
  "id": "naruto-uzumaki",
  "name": "Naruto Uzumaki",
  "difficulty": 1,
  "aliases": ["Nine Tails Brat"],
  "image": "/images/naruto/naruto-uzumaki.svg",
  "village": "Konohagakure",
  "rank": "Genin",
  "affiliations": ["Team 7", "Jinchūriki"],
  "age": 12
}
```

Search ignores case and accents, so `Hyuga` finds `Hyūga`.

## Portraits

Both bundled universes point `image` at the wikis' own infobox art: the official MediaWiki thumbnail
URL (`…/scale-to-width-down/600` for Narutopedia, `/400` for the One Piece Wiki), hot-linked rather
than copied — the Fandom CDN refuses scripted downloads, while browsers load it fine. Naruto uses the
Part II portrait where the infobox has one. One Piece infobox art is a full-body render, so portraits
are cropped from the top (`object-top` in `CharacterAvatar`, `center top` in the image games) to keep
the face. Naruto's blurred game reads `signature-jutsu` instead: the infobox image of one emblematic
jutsu per character (80 of them), so only those characters can be its answer.

`assetUrl()` in `src/lib/utils.ts` leaves an absolute URL alone and puts a local path under
`BASE_URL`, so both kinds work from a sub-path deploy.

### Generated placeholders

Before the wiki art, the portraits were **generated placeholders** — `npm run portraits` builds
one SVG per character from their `hairStyle`, `hairColor`, `eyeColor` and `accent` fields, plus a
symbol for the field named by `portraits.symbolKey`, so hair and emblem still make the
blurred/zoomed games playable.

`portraits.emblem` picks what carries that symbol, because a forehead protector only makes sense in
one of these universes:

| Emblem     | Looks like                                          | Used by                    |
| ---------- | --------------------------------------------------- | -------------------------- |
| `headband` | A forehead protector plate, hair cut straight above | Naruto, keyed on `village` |
| `flag`     | A jolly roger on a pole beside the character        | One Piece, keyed on `crew` |

```bash
npm run portraits            # naruto
npm run portraits onepiece   # any other dataset id
```

`scripts/generate-portraits.mjs` holds the symbol per village/crew and the palette per hair colour;
a value it doesn't know falls back to a plain circle and a grey hair colour.

To use real artwork, drop the files into `public/images/<dataset>/` and point each character's
`image` at them. The generator only writes `.svg` files, so any `.png`/`.jpg` you add is left alone,
and a missing image degrades to the character's initials rather than a broken icon.

## Data accuracy

Every field was checked against the Fandom wikis — English for the facts, French for the French
words — rather than written from memory. Each universe still lives in one JSON file, so anything
can be hand-edited.

**Naruto** — [Narutopedia](https://naruto.fandom.com) keeps its infobox data on `Infobox:<name>`
pages and in Semantic MediaWiki, which is where these come from:

| Field                                  | Source                                                                                                                                                               |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| gender, status, species, age, rank     | infobox; age and rank are the Part II values (Part I when there is no Part II)                                                                                       |
| affiliations                           | infobox, kept to villages, Akatsuki, Root and the three summoning lands; anime-only entries dropped                                                                  |
| nature types, kekkei genkai            | infobox `nature type`, `Kekkei Genkai` / `Tota` / `Mora`                                                                                                             |
| classifications                        | infobox (Sensor Type, Jinchūriki, Sage, S-rank, Sannin…)                                                                                                             |
| jutsu types                            | every jutsu the wiki lists for the character (`[[User tech::…]]`), cooperation jutsu excluded: Ninjutsu from 3 jutsu, Taijutsu and Genjutsu from 2                  |
| debut, debut arc                       | infobox manga debut chapter → the arc the wiki gives that chapter; the arc list is the 19 manga arcs, fillers excluded                                              |
| quote                                  | an English quote and its French counterpart, paired by their chapter/page reference (or by hand where one side has none)                                            |

The data stops at chapter 700: nothing from *Boruto* (Naruto, Sasuke and Hinata are alive, Ōnoki is
alive, Temari and Karui are Suna and Kumo, Moegi has no Wood Release).

**One Piece** — the [One Piece Wiki](https://onepiece.fandom.com) infobox and categories: gender and
Haki from the categories, debut saga from the first chapter (a silhouette-only first appearance is
skipped when a real one follows), bounty in millions (the live one, else the last struck-through
one), age after the timeskip, Devil Fruit type, origin. `crew` is the main group the character is
known by. `title` is the official epithet with `…` standing in for the character's own name
("… of the Beasts"), in English from the English wiki and in French from the French one.
`signatureAttack` only lists moves found on one of the two wikis; the French text is the romanised
name the French wiki uses. `hairColor` is not in the infobox and is not wiki-checked.

French names (Itachi Uchiwa, Baggy, Kobby…) are both aliases — the search box accepts them — and
display values in `i18n/fr.json`. A few values are genuinely unknown in canon and are stored as `—`
or left out.

## Deploying

`npm run build` emits a static `dist/`. The app uses client-side routing, so configure your host to
rewrite unknown paths to `index.html` (Netlify `_redirects`, Vercel rewrites, `try_files` on nginx).
To serve from a subdirectory, set `base` in `vite.config.ts` — `BASE_URL` is already threaded through
the router and the image paths.
