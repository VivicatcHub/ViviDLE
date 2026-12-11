# Internals

How the app decides today's puzzle, gates the difficulty levels and handles languages. For the data
format, see [datasets](datasets.md).

## Mini games

`src/lib/games.ts` reads a universe's `games` into a list of `GameDef` (id, slug, kind, effect,
fit, levels, icon), in tab order: `gameList(config)`. Nothing else knows the ids; every screen
walks that list. The game page renders `ClassicGame`, `ValueGame` or `ImageGame` by `kind`, keyed
by id, so two games of one kind never share state.

- A value game's clue goes through `writeClue()` in `src/lib/clues.ts`: the game, the tour's demo
  and the backstage page all write it there. A new way of writing one (a name in the other
  language, say) is one entry in `CLUE_STYLES`, picked with the game's `clue`; its `accepts()` says
  which other characters the clue cannot tell from the answer.
- A clue style can also narrow its game's pool (`eligible()`: the `translation` clue skips names
  that read the same in every language; it must not depend on the player's language) and restrict
  the search box to the displayed name (`nameOnly`). `gameRoster()` and the tour's demo cast follow
  `eligible()`; `ValueGame` passes `nameOnly` to `CharacterSearch`.
- A picture is drawn by `PictureStage` and `PictureLayer` (`src/components/Picture.tsx`) with
  `pictureStyle()` from `src/lib/picture.ts`, the same in the game, the tour and the backstage. A
  zoom with `anchor: "opaque"` reads the picture's alpha through a 48 px canvas once per picture
  (`useZoomAnchor()`), moves the anchor with `opaqueAnchor()`, and stays hidden until it has.
- A game without a universe name falls back on the app's words for its kind and effect
  (`games.<words>` in the catalogues: `classic`, `value`, `hidden`, `zoomed`, `silhouette`,
  `picture`).

## Routes and storage

Every screen sits under its universe, `/<dataset>/…`, so a link carries its dataset with it and
changing universe is a plain navigation to the same screen one segment over.

- A game URL without a difficulty lands on the one you last played.
- `/` goes to the universe you last played. Someone who has never opened one gets the
  [universe picker](#universe-picker) instead.
- Old links without a universe, such as `/game/value`, go to the one you last played, else to
  `default` in `index.json`.
- Progress, stats and streaks live in `localStorage`, per dataset, per game **and per difficulty**.
- `?date=2026-08-01` on any game URL plays that day's puzzle.
- `/<dataset>/welcome` replays the welcome tour; `/welcome` sends it to the preferred universe.
- `/<dataset>/updates` (linked from nowhere) shows the latest update's notes again; see
  [What's new](#whats-new).
- `/<dataset>/backstage` (linked from nowhere, never locked, no tour over it) shows one character at a time: every field, including those outside the config, the clues of each value game, the picture of each picture game at every step (with the zoom anchors), the hints each game gives, the Surprise field of the day, its turns as an answer from 30 days back to 365 ahead (at every level whose pool holds it), and the raw JSON. `?character=<id>` picks one; ← and → browse. It is loaded only when opened.

## Universe picker

`/universes` shows every universe of `index.json` as a card in its own colours: logo, name, cast size,
today's progress. The address is reserved (`RESERVED_SEGMENTS` in `src/lib/universes.ts`, checked
against `index.json` by `test/datasets.test.ts`), along with the old universe-less bookmarks.

- **Ways in.** A first visit to `/`. The universe button in the band (the universe's sigil, its name
  from 640 px up), and "All universes" in the phone's ☰ menu. Neither shows with a single universe.
- **Where a card leads.** From the landing, the universe's front page. Opened from a page, the page
  it came from rides in the history state, and a card leads to the same page in that universe,
  without `?character=` (`/naruto/game/zoomed` → `/onepiece/game/zoomed`); a game that universe
  doesn't have, its front page instead. A "Back to …" link and Escape return to that page.
  `pickerTarget()`.
- **Progress.** Easy first: one dot per game of the universe (read from its `config.json`, so a
  universe with fewer games shows fewer), filled in the accent when won, grey when given up, and
  `over/total`. Hard joins as a second line once Easy is cleared (when the game itself first offers
  Hard) or as soon as a Hard puzzle has been started. A green check sits on the card when every line
  it shows is over. `universeDay()`.
- **Cast size** comes from `counts` in `index.json` rather than the rosters (see
  [datasets](datasets.md#adding-your-own-universe)).
- **New.** Opening a universe adds it to `vividle:visited`. The last universe played, or anything
  stored under `vividle:<dataset>:` (progress, stats, found characters, the tour), counts as a visit
  too, so players from before the picker see no badges. A universe never visited wears "New", on a
  first visit too (every card then). `newUniverses()`.
- Each card is scoped to its universe with `data-skin` (see
  [A colour per universe](datasets.md#a-colour-per-universe)); the accent is a per-card stylesheet
  from `scopedThemeStylesheet()`.

## Welcome tour

The first visit to each universe opens a full-screen tour over the page that was asked for: the
logo and the goal, one step per mini game of the universe, in tab order, with a small looping demo,
then the language switch, the feedback button and (with more than one universe) the universe button.
**Play** closes it and leaves the visitor on that page; on `/<dataset>/welcome`
it goes to the universe's game. A link in the footer replays it.

- Seen once per universe: `vividle:<dataset>:welcomed`. Anyone who already has progress, stats or
  found characters in that universe counts as having seen it, so players from before the tour
  aren't shown it.
- The demos run on two Easy characters picked by `pickDemoCast()` in `src/lib/welcome.ts`, never
  one of today's answers at either level, so the tour can't give a puzzle away.
- The tour sits outside the page's loading gate, so switching language on the last step doesn't
  send the visitor back to step one.
- Arrow keys and a horizontal swipe turn the steps. With reduced motion the demos stand still.

## What's new

`public/data/update.json` holds the notes of the **latest update only**: gameplay first (title,
text, optional picture, optional `universes` to keep a note to some universes), then the characters
added, removed or changed in each universe, with an optional `note` per universe. Each new update
replaces the previous one.

- The header shows the universe's logo, as big as on the welcome tour.
- They open by themselves over the page, once, for a returning player (anyone the welcome tour
  counts as having been there) whose last seen update is not this `id`. A newcomer gets the tour
  instead, and finishing it marks the update read.
- Gameplay is read once for the whole app (`vividle:update-seen`), characters once per universe
  (`vividle:<dataset>:update-seen`). A universe whose characters didn't change stays quiet once
  the gameplay was read elsewhere; where they did, the gameplay is folded under a link.
- `/<dataset>/updates` (linked from nowhere) shows them again at any time. Not over the backstage
  page or the tour.
- No file, or a broken one: no notes, nothing else changes.

Preparing an update:

1. `npm run update-notes` (or `-- --since <commit>` the first time, or to choose the start). It
   diffs every `characters.json` against the commit where the previous notes were published, names
   the update after today (`--id` to choose), and writes the `characters` part. A new id drops the
   previous gameplay notes (unless edited since the last commit) and deletes
   `public/data/updates/<old id>/`. Run again under the same id, it keeps its start commit, the
   gameplay and the notes, and only recomputes the characters. A universe that did not exist at
   the start commit lists no characters: announce it in the gameplay notes instead.
2. Write the gameplay notes in French and English — only what players see, nothing dev-only — and
   a `note` per universe if the changes need a word. Pictures go in `public/data/updates/<id>/`,
   taken in dark mode, one per universe: `"image": { "naruto": "…", "onepiece": "…" }` (a
   universe without its own picture shows none).
3. `npm test` checks the file: both languages, known universes, existing characters and pictures.

## Phone layout

Below 640 px the band keeps the logo and the universe button (its sigil alone); language, feedback
and theme fold into a ☰ menu (`HeaderMenu`), which also lists "All universes". On a touch screen, focusing the character search lifts the field to
just under the band and sizes the suggestion list to the room left above the keyboard
(`visualViewport`), with a spare bottom margin while typing so even a short page can lift.

## Background glow

On a desktop (fine pointer, 1024 px and up, no reduced motion), the motif behind the page lights up
like a neon tube in the universe's colour for 4 s: first after 1–2 min, then every 2–4 min, never
in a background tab (`useNeonPulse()` in `src/components/UniverseArt.tsx`).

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
answer. They are resolved together in tab order (the order of `games` in the config: Character,
Value, Blurred, Zoomed in the bundled universes): the first keeps its deal, and a later game that
lands on a character already taken today steps to the next entry of _its own_ deal, skipping its
answer from the day before as well. Levels usually need nothing of the kind: a character belongs to
one difficulty only, so Easy and Hard never meet. With `hardIncludesEasy` they do, so Hard is
resolved after Easy with the day's Easy answers already taken.

Every game seeds its deal with its own id (`<universe>:<game>:d<level>`), and a value game draws
its field of the day on `<universe>:<game>-attribute`, so a second value game never mirrors the
first and the original four keep the seeds they always had.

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

## Cell pop-ups

A tap on a Classic cell (not the photo or the name) opens a pop-up that puts its colour in words,
for that cell only (`explainCell()` in `src/lib/explain.ts`):

- green: right (or both empty);
- red: "it isn't X", "none of X, Y" for a list, "it's more / less than X" with an arrow, "it isn't
  X, nor anything on the same ladder" for an ordinal with [`ladders`](datasets.md#ladders) whose
  answer is off the guess's ladder (no arrow there);
- orange: every answer still possible, the exact subsets first, then those with more
  (Fire, Wind → Fire · Wind · Fire + … · Wind + … · Fire + Wind + …), up to three guessed values;
  beyond, one sentence: "at least one of these, not exactly all of them".

The Surprise cell is explained with the field it drew, titled "Surprise" so the field stays hidden.

On Hard, the pop-up also adds up the whole column ("From all your rows", `summarizeColumn()`): the
answer if another row found it, every value the red cells rule out, the tightest bounds the arrows
give (with the ordinal steps left, up to 8, counted on the answer's ladder), and the answers all the orange cells still allow
together (listed up to 13, else what is sure, maybe and out). An orange cell then shows only this,
not its own list of choices. A Surprise cell only adds up the rows that drew the same field.

A field flagged `"timeline": true` (the debut arc in every universe) opens a timeline instead:
latest at the top, the closest guess later than the answer, a dot if at least one arc lies between,
`???` (the arc itself once a guess found it), a dot, the closest guess earlier. A side no guess
bounds shows "…". `timeline()` in the same file.

## Vivre Card

The whole cast in one place would give the day's answers away, so the Vivre Card, and the cast stats
at `/<universe>/vivre-card/stats`, open once **all of today's Easy puzzles are over**, won or given up.
They lock again at midnight. Until then the page lists the games left to play, and the nav tab wears
a lock. The Stats tab only holds the player's own numbers.

Each universe gives the page its own name (`vivreCard.name`, with its `gender` for French
agreement, renamed per language in `i18n/<lang>.json`): One Piece's Vivre Card, the Pokédex, the
Bingo Book, the Great Spirit Library. The nav tab, the page title, the result card's link and the
locked page all say it through `cardWords()` (`src/i18n/labels.ts`), which adds the article: "le
Pokédex", "à la Vivre Card", "l'…" before a vowel. The address stays `/<universe>/vivre-card`.

Each card reads the name and its level dots on line one (Hard ones in the universe's colour), and only `vivreCard.subtitle` (the
affiliation, the crew in One Piece) on line two. The cards come 24 at a time, with a "Show more"
button; a new search or filter starts again from the first 24.

## Cut text

Text cut to fit a fixed space (Classic grid cells and headers, cast stats labels) goes through
`<Clamp>`: when it actually overflows, hovering with a mouse or tapping it opens a bubble with the
whole text. In a Classic cell (`tap={false}`) only the hover remains: a tap opens the cell's pop-up,
which shows the whole value. Elsewhere, text wraps rather than being cut. Text inside a button or link is never cut
without its full version a tap away: a Vivre Card tile opens the card, a game tab opens the game.

## Difficulty

Every character carries a `difficulty`, and each level is played as its own game:

| Level | In the UI | Who is in it                                | Naruto | One Piece | Tower of God | Demon Slayer     | Pokémon            | Genshin Impact   | Jujutsu Kaisen   | Bleach |
| ----- | --------- | ------------------------------------------- | ------ | --------- | ------------ | ---------------- | ------------------ | ---------------- | ---------------- | ------ |
| 1     | Easy      | The names every fan knows by heart          | 85     | 75        | 57           | 55               | 151 (Generation I) | 124 (only level) | 50               | 80     |
| 2     | Hard      | Deep cuts: not every fan remembers the name | 85     | 92        | 123          | 83 (+ Easy's 55) | 874, + Easy's 151  | —                | 70 (+ Easy's 50) | 178    |

A difficulty is a **roster**, not a scoring rule: it decides which characters the answer is drawn
from _and_ which ones the search box accepts. Each level keeps its own progress, distribution and
streak, so losing on Hard leaves your Easy streak alone.

Characters without a `difficulty` count as Easy, so an older universe stays playable; its Hard tab
simply says there is no puzzle there.

A universe can change both (`difficulty` in its config, see
[datasets](datasets.md#difficulty-levels)): `levels: [1]` plays Easy alone, with no switch and no
Hard anywhere, and `hardIncludesEasy` lets Hard draw from Easy's characters too. The rules are
`universeLevels()` and `levelRoster()` in `src/lib/difficulty.ts`; the ladder's counts are the
level's pool (`levelCounts()`), the Vivre Card's badges and cast stats each character's own rating.

### The ladder

The Easy / Hard switch only appears once **all** of today's Easy puzzles are over (the same
rule as the Vivre Card). Before that the chain of puzzles after each one is the way forward.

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

A universe whose characters change names with the language (Pokémon) lists them under `names`:
`DatasetProvider` loads the roster through `localizeNames()` (`src/lib/names.ts`), which puts the
player's language's name in `nameKey`, so every screen shows it without knowing; the search box
indexes every language's name (`allNames()`), cached per character. See
[Localised names](datasets.md#localised-names).

## Tests

```bash
npm test
```

Runs on Node's built-in test runner, with no extra dependency (Node strips the TypeScript types
itself):

| File                     | Covers                                                                                                                                 |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `test/daily.test.ts`     | No repeat of yesterday, full roster before a repeat, date helpers                                                                      |
| `test/answers.test.ts`   | No two games of a day share a character, on every bundled universe                                                                     |
| `test/day.test.ts`       | Next game to offer, when a level is cleared, the day's share message                                                                   |
| `test/surprise.test.ts`  | Surprise fields stay hidden from the grid, and keep to their row                                                                       |
| `test/compare.test.ts`   | Green / yellow / red and arrows for every attribute type, accent-free search                                                           |
| `test/i18n.test.ts`      | Same keys, placeholders and plural forms in English and French                                                                         |
| `test/datasets.test.ts`  | Every bundled universe: ids, counts, games, difficulties, ordinals, translations, colours                                              |
| `test/welcome.test.ts`   | Tour shown once per universe, its URL, demo characters never today's answers                                                           |
| `test/explain.test.ts`   | Cell pop-up wording for every colour and arrow, the arc timeline                                                                       |
| `test/updates.test.ts`   | Who sees the update notes and when, the character diff, the shipped notes                                                              |
| `test/games.test.ts`     | Game config defaults and errors, two games of a kind, picture effects, Easy-only and `hardIncludesEasy` (on `test/fixtures/engine.ts`) |
| `test/universes.test.ts` | Picker address, visits and "New", a card's progress, where a pick leads                                                                |
| `test/names.test.ts`     | Localised names, search in every language and `nameOnly`, the `translation` clue and its pool, the `opaque` zoom anchor                |
