# Wiki data scripts

One script per universe rebuilds `public/data/<universe>/` from the English and French Fandom
wikis and AniList, then asks, change by change, what to apply.

| Script                | Universe     | Wikis                                                                                                  |
| --------------------- | ------------ | ------------------------------------------------------------------------------------------------------ |
| `sync_naruto.py`      | Naruto       | [Narutopedia](https://naruto.fandom.com) + [FR](https://naruto.fandom.com/fr)                          |
| `sync_onepiece.py`    | One Piece    | [One Piece Wiki](https://onepiece.fandom.com) + [FR](https://onepiece.fandom.com/fr)                   |
| `sync_towerofgod.py`  | Tower of God | [Tower of God Wiki](https://towerofgod.fandom.com) + [FR](https://towerofgod-univers.fandom.com/fr)    |
| `sync_pokemon.py`     | Pokémon      | [PokéAPI](https://pokeapi.co) (no wiki, no AniList: see [below](#pokémon))                             |
| `sync_genshin.py`     | Genshin Impact | [Genshin Impact Wiki](https://genshin-impact.fandom.com) + [FR](https://genshin-impact.fandom.com/fr), [Project Amber](https://gi.yatta.moe) (EN + FR) |
| `sync_demonslayer.py` | Demon Slayer | [Kimetsu Wiki](https://kimetsu-no-yaiba.fandom.com) + [FR](https://kimetsu-no-yaiba.fandom.com/fr)      |
| `sync_jujutsukaisen.py` | Jujutsu Kaisen | [Jujutsu Kaisen Wiki](https://jujutsu-kaisen.fandom.com) + [FR](https://jujutsu-kaisen.fandom.com/fr) |
| `sync_bleach.py`      | Bleach       | [Bleach Wiki](https://bleach.fandom.com) + [FR](https://bleach.fandom.com/fr)                          |

```bash
cd scripts/data
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt

python sync_onepiece.py               # the characters already in the game
python sync_onepiece.py --web         # … reviewed in the browser (colours, pictures, buttons)
python sync_onepiece.py --all         # every manga character that has an image
python sync_onepiece.py --all --limit 30   # … only the 30 best-known new ones
python sync_onepiece.py --dry-run     # show every change, ask nothing, write nothing
python sync_onepiece.py --help        # every option
```

A run takes a few minutes for the game's characters, up to ~40 for `--all` (the wikis are read
again each time, nothing is cached between runs; `--cache` keeps the answers in `.cache/` while
working on a script).

## What a run does

1. Finds the wiki page of every game character (by name, then by alias) and, with `--all`, every
   manga character with an image. Anime-only (filler), movie and novel characters are never proposed.
2. Reads both wikis and AniList, and writes the snapshot `snapshots/<universe>.json`: everything
   found, with its source. Two runs on the same wikis write the same file. Snapshots are not committed.
3. Shows what differs from the game, in this order, one question per field:
   1. arc lists (`order` in `config.json`);
   2. fields of the game's characters (fields no column reads any more are offered for deletion);
   3. new characters (`--all`): yes/no on the character, then one question per field;
   4. characters to remove (no wiki page any more, or out of the criteria);
   5. French values missing from `i18n/fr.json`;
   6. difficulty (last: it depends on who was added or removed).
4. Writes what was accepted, then runs `npm test`. Nothing is ever committed.

At each question:

| Key | Does                                                                          |
| --- | ----------------------------------------------------------------------------- |
| `o` | apply                                                                         |
| `n` | refuse; remembered in `decisions/<universe>.json`, never asked again          |
| `p` | not now; asked again next run                                                 |
| `m` | write another value instead (the proposal is remembered as refused)           |
| `O` | apply every remaining change of this character                                |
| `N` | refuse every remaining change of this character (remembered)                  |
| `q` | stop: what was accepted is written, the rest is asked again next run          |

With `--web` the same review opens in the browser (a local page on http://127.0.0.1:8765, nothing
leaves the machine): old value in red, new in green, pictures shown, a Oui / Non / Plus tard choice per
change (plus « ✎ Autre… » to type your own value), buttons for a whole character or everything shown,
filters by field and by name. Each section is sent with « Valider la section » and the next one is
computed; « Arrêter ici » is the terminal's `q`.

`--yes` applies everything except remembered refusals, without a question: the non-interactive
"accept all" (what built the Genshin Impact roster from an empty `characters.json` with `--all --yes`). `--reset-decisions` forgets them. A refusal
is for that exact value: if the wiki later says something else, the question comes back.

**Another value** (`m`, « ✎ Autre… » in the browser): yes, but with what you write. A list is typed one
item per line (`;` in the terminal), a number may keep its spaces (`1 200`), an ordinal field (arcs,
ranks) offers its allowed values. The value goes through the same check as the wiki's (an arc missing
from `order` is refused and asked again next run). This also works on a change shown as not applicable,
such as a debut arc the game's list lacks: pick an arc that is in it. The wiki's proposal is
remembered as refused (unless you typed that same value), so the next run does not offer it over yours.

> [!WARNING]
> Adding, removing or re-levelling a character changes the daily answer of that level from today
> on (the pick depends on how many characters there are and in what order).

## Rules every universe follows

- **English first.** A field comes from the English wiki; the French wiki fills what the English one
  lacks, and a disagreement is shown under the change.
- **The game keeps a value the wiki also gives.** Kuma's crew stays the Revolutionary Army even though
  his first affiliation is Pacifista; Sugar stays 10 when the wiki says "22 (biologically 10)".
- **Same page, same value.** "Kozuki Family" and "Kouzuki Family", "Drum Kingdom" and "Sakura Kingdom":
  when the wiki redirects one to the other, the game's spelling stays. Likewise a game name that leads to
  the character's page ("Kaido" → "Kaidou") stays, and the wiki's title becomes an alias.
- **A guess only fills a gap.** Values no source states outright (hair colour read in a paragraph, a
  technique the wiki does not call "signature", a quote) are offered for empty fields only.
- **Silence removes nothing.** A field the wiki does not give is left as it is. Aliases are only added.
- **Translations fill gaps.** `i18n/fr.json` was written by hand: a translation is only offered for a
  missing value, except a character's name, which follows its French page. Sources, in order: the
  French wiki itself, the French page of the value's own page, the French infoboxes, the dictionary
  `dictionaries/<universe>.fr.json`, a rule of the universe's script.
- **Difficulty from fame.** A score from AniList favourites (weight 3), wiki backlinks, article length
  and number of language editions (1 each), as percentile ranks; the N best are Easy (`--easy`, by
  default 84 Naruto, 75 One Piece, 57 Tower of God, 55 Demon Slayer, 50 Jujutsu Kaisen, 80 Bleach). These weights put 84 % of the hand-made levels of
  December 2026 back at their level. When Hard outnumbers Easy more than twice, the run suggests a third
  level (the game does not have one yet). An Easy-only universe (`"difficulty": {"levels": [1]}` in
  its config, Genshin Impact) rates everyone Easy.

Each script's opening comment says where each of its fields comes from.

## Files

| Path                             | Committed | Holds                                                   |
| -------------------------------- | --------- | ------------------------------------------------------- |
| `sync_<universe>.py`             | yes       | what is specific to a universe                          |
| `common/`                        | yes       | wiki and AniList clients, scoring, review, game files   |
| `decisions/<universe>.json`      | yes       | refused changes, editable by hand                       |
| `dictionaries/<universe>.fr.json`| yes       | fallback English → French values                        |
| `snapshots/<universe>.json`      | no        | the last run's findings                                 |
| `.cache/`                        | no        | wiki answers kept by `--cache`                          |

## Pokémon

`sync_pokemon.py` reads PokéAPI instead of the wikis, on the same review (`--web`, `--yes`,
`--dry-run`, `--reset-decisions`, `--cache`, refusals in `decisions/pokemon.json`, snapshot in
`snapshots/pokemon.json`). What differs:

- The roster is every species up to n° 1025, so there is no `--all`: a species missing from the game
  is proposed as one change (its whole sheet shown), one PokéAPI no longer lists for removal.
  `--limit N` reads only the first N species, to try the script.
- Difficulty follows the generation (Generation I Easy, the rest Hard), not fame.
- It also downloads a missing type icon into `public/data/pokemon/assets/types/`, and keeps
  `counts` in `index.json` in step with the roster.
- About 2,600 requests (species, default forms, evolution chains, types, colours, generations), one
  every 0.2 s (`--delay`): about 15 minutes the first time. Use `--cache` while working on it.

```bash
python sync_pokemon.py --cache --yes      # rebuild everything, no question
```

## Helpers

- `check_app.py`: opens the running dev server in headless Chromium and reports broken images and
  console errors (`npx playwright install chromium` first).
- `legacy/`: the first, pre-wiki Naruto dataset (`temp.json`) and the old arc-range table
  (`test.py`), kept for reference only.
