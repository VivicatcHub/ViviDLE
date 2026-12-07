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
- `/<dataset>/welcome` replays the welcome tour; `/welcome` sends it to the preferred universe.
- `/<dataset>/backstage` (linked from nowhere, never locked, no tour over it) shows one character at a time: every field, including those outside the config, the Value clue, the picture at each blur and zoom step (with the zoom anchors), the hints each game gives, the Surprise field of the day, its turns as an answer from 30 days back to 365 ahead, and the raw JSON. `?character=<id>` picks one; ← and → browse. It is loaded only when opened.

## Welcome tour

The first visit to each universe opens a full-screen tour over the page that was asked for: the
logo and the goal, one step per mini game with a small looping demo, then the language switch and
the feedback button. **Play** closes it and leaves the visitor on that page; on `/<dataset>/welcome`
it goes to the universe's game. A link in the footer replays it.

- Seen once per universe: `vividle:<dataset>:welcomed`. Anyone who already has progress, stats or
  found characters in that universe counts as having seen it, so players from before the tour
  aren't shown it.
- The demos run on two Easy characters picked by `pickDemoCast()` in `src/lib/welcome.ts`, never
  one of today's answers at either level, so the tour can't give a puzzle away.
- The tour sits outside the page's loading gate, so switching language on the last step doesn't
  send the visitor back to step one.
- Arrow keys and a horizontal swipe turn the steps. With reduced motion the demos stand still.

## Theme

Light or dark follows the device's setting, and keeps following it if that changes, until the
visitor presses the theme button. Only that choice is stored (`vividle:theme-choice`); an inline
script in `index.html` applies it before the first paint. The older `vividle:theme` key is ignored:
it was written on every first visit, so it held the device's setting at that time rather than a
choice.

## The daily puzzle

`src/lib/daily.ts` derives the answer from the day number, so every player sees the same character
on the same day without a server. Characters are dealt as a seeded permutation of the roster (the
characters at the chosen difficulty), one per day, which guarantees:

- today's answer is never yesterday's, including across the seam between two permutations;
- nothing repeats until the entire roster has been used.

Both are covered by `test/daily.test.ts`. Each game _and each difficulty_ seeds its own permutation.

### One character per game per day

Since 6 Dec 2026 (`DISTINCT_FROM` in `src/lib/answers.ts`), the games of a day never share an
answer. They are resolved together in tab order (Character, Value, Blurred, Zoomed): the first keeps
its deal, and a later game that lands on a character already taken today steps to the next entry of
_its own_ deal, skipping its answer from the day before as well. Levels need nothing of the kind: a
character belongs to one difficulty only, so Easy and Hard never meet.

The price is a small dent in "the whole roster before a repeat": a displaced game takes a character
due later in its cycle, who then comes up twice in that cycle. Days before the cutoff keep their
original answers, so no finished puzzle changes under a player.

A day depends on the one before it, so `dailyAnswers()` replays every day from the cutoff, memoised
per roster; ten years of days take about 50 ms. `test/answers.test.ts` checks every bundled universe
over 400 days.

## After a puzzle

Once a puzzle is over, the result card offers the **next game** still open today: the next tab of the
same level, wrapping around, then the first open game of the other level once this one is cleared.
After a fresh win it waits a short beat (`OFFER_DELAY_MS`, 1.2 s, in `src/lib/victory.ts`) so the answer lands first; the confetti keeps falling over it.
A give-up, a reload or reduced motion shows it at once.

When a level is cleared, the card also offers to **share the day** in one message: one line per game
with its guesses and squares, a given-up game as ❌, and the universe's link. Clearing Hard shares all
eight puzzles. Phones get the system share sheet; elsewhere the message is copied. The rules are
`nextGame()` and `clearedLevels()` in `src/lib/day.ts`.

## Hints

Hints unlock after 4, 7 and 10 misses. Each game draws them from its own `games.<id>.hints` first, so
they fit what it shows (the fruit's type, then its eater's crew), then from the universe's `hints`
when the answer leaves some fields empty. A field the game already shows is never a hint.

## Surprise column

The Classic game on Hard adds a **Surprise** column: each row compares one more field, drawn from the
fields the grid does not show (never a picture, the name or the Value game's clue), without naming
it. The draw is seeded by the day and the guessed character, so a row keeps its field on reload. See
`src/lib/surprise.ts`.

## Vivre Card

The whole cast in one place would give the day's answers away, so the Vivre Card, and the cast stats
at `/<universe>/vivre-card/stats`, open once **today's four Easy puzzles are over**, won or given up.
They lock again at midnight. Until then the page lists the games left to play, and the nav tab wears
a lock. The Stats tab only holds the player's own numbers.

## Cut text

Text cut to fit a fixed space (Classic grid cells and headers, cast stats labels) goes through
`<Clamp>`: when it actually overflows, hovering with a mouse or tapping it opens a bubble with the
whole text. Elsewhere, text wraps rather than being cut. Text inside a button or link is never cut
without its full version a tap away: a Vivre Card tile opens the card, a game tab opens the game.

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
`localStorage`. French is the default outright, not "unless your browser prefers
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
| `test/answers.test.ts`   | No two games of a day share a character, on every bundled universe           |
| `test/day.test.ts`       | Next game to offer, when a level is cleared, the day's share message         |
| `test/surprise.test.ts`  | Surprise fields stay hidden from the grid, and keep to their row             |
| `test/compare.test.ts`   | Green / yellow / red and arrows for every attribute type, accent-free search |
| `test/i18n.test.ts`      | Same keys, placeholders and plural forms in English and French               |
| `test/datasets.test.ts`  | Every bundled universe: ids, difficulties, ordinals, translations, colours   |
| `test/welcome.test.ts`   | Tour shown once per universe, its URL, demo characters never today's answers |
