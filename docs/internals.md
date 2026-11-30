# Internals

How the app decides today's puzzle, gates the difficulty levels and handles languages. For the data
format, see [datasets](datasets.md).

## Routes and storage

Every screen sits under its universe, `/<dataset>/…`, so a link carries its dataset with it and the
header switcher is a plain navigation to the same screen one segment over.

- A game URL without a difficulty lands on the one you last played.
- A URL without a universe goes to the one you last played, else to `default` in `index.json`, so `/`
  and old links such as `/game/value` still land somewhere sensible.
- Progress, stats and streaks live in `localStorage`, per dataset, per game **and per difficulty**.
- `?date=2026-08-01` on any game URL plays that day's puzzle.

## The daily puzzle

`src/lib/daily.ts` derives the answer from the day number, so every player sees the same character
on the same day without a server. Characters are dealt as a seeded permutation of the roster (the
characters at the chosen difficulty), one per day, which guarantees:

- today's answer is never yesterday's, including across the seam between two permutations;
- nothing repeats until the entire roster has been used.

Both are covered by `test/daily.test.ts`. Each game _and each difficulty_ seeds its own permutation,
so the eight puzzles of a day (four games × two levels) are independent. Two games can still land on
the same character within a level.

## Difficulty

Every character carries a `difficulty`, and each level is played as its own game:

| Level | In the UI | Who is in it                                    | Naruto | One Piece | Tower of God |
| ----- | --------- | ----------------------------------------------- | ------ | --------- | ------------ |
| 1     | Easy      | The names every fan knows by heart              | 85     | 75        | 57           |
| 2     | Hard      | Deep cuts: not every fan remembers the name     | 85     | 92        | 123          |

A difficulty is a **roster**, not a scoring rule: it decides which characters the answer is drawn
from _and_ which ones the search box accepts. Each level keeps its own progress, distribution and
streak, so losing on Hard leaves your Easy streak alone.

Characters without a `difficulty` count as Easy, so an older universe stays playable; its Hard tab
simply says there is no puzzle there.

### The ladder

Hard opens once today's Easy puzzle is **over**, per mini game and only for that day: tomorrow you
start at Easy again. "Over" means finished either way, so giving up still opens Hard. The gate walks
the day's roster from the obvious names to the obscure ones; it doesn't punish a bad guess.

A locked tab is inert, and a URL aimed above the ladder (a bookmark of `/naruto/game/classic/hard`)
is redirected down to the highest level actually open. A level with no characters is never a gate.

`unlockedThrough()` in `src/lib/difficulty.ts` is the rule, and `useUnlockedDifficulty()` feeds it
from `localStorage`. Writes announce themselves through `subscribeToProgress()`, which is what makes
Hard light up the instant you finish Easy.

## Languages

The app is in **French by default**, with English one tap away in the header. The choice is kept in
`localStorage` next to the theme. French is the default outright, not "unless your browser prefers
English", so what a first-time visitor sees doesn't depend on their browser settings.

The app's own words are TypeScript catalogues in `src/i18n/locales/`:

- `en.ts` is `as const`, which types every `t("stats.records")` call and lets `fr.ts` be typed against
  its shape. A key added to one and forgotten in the other is a build error.
- `test/i18n.test.ts` covers what types can't see: both languages interpolate the same `{{values}}`,
  and every plural form the language's `Intl.PluralRules` returns is written down.

A universe's words (column labels and values) are JSON next to its data; see
[Translating a universe](datasets.md#translating-a-universe).

## Tests

```bash
npm test
```

Runs on Node's built-in test runner, with no extra dependency (Node strips the TypeScript types
itself):

| File                     | Covers                                                                       |
| ------------------------ | ---------------------------------------------------------------------------- |
| `test/daily.test.ts`     | No repeat of yesterday, full roster before a repeat, date helpers            |
| `test/compare.test.ts`   | Green / yellow / red and arrows for every attribute type, accent-free search |
| `test/i18n.test.ts`      | Same keys, placeholders and plural forms in English and French               |
| `test/datasets.test.ts`  | Every bundled universe: ids, difficulties, ordinals, translations, colours   |
