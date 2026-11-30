# Wiki data scripts

The Python pipeline that builds `public/data/<universe>/characters.json` and `i18n/fr.json` from the
English and French Fandom wikis. Every wiki response is cached in `scripts/data/.cache/` (git-ignored),
so a second run is offline and fast.

```bash
cd scripts/data
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
```

> [!WARNING]
> `*_final.py` and `*_i18n.py` **overwrite** the files in `public/data/`. Commit first, then review the
> diff and the `.cache/*_report.json` they write.

## Naruto (Narutopedia)

| Order | Script                  | Does                                                                 |
| ----- | ----------------------- | -------------------------------------------------------------------- |
| 1     | `naruto_fetch.py`       | Fetches EN + FR infoboxes for every tracked character                |
| 2     | `naruto_build.py`       | Normalises them into the game schema, writes a diff report           |
| 3     | `naruto_quotes.py`      | Pairs EN and FR quotes by chapter/page                               |
| 4     | `naruto_pick_quotes.py` | Picks one quote pair per character                                   |
| 5     | `naruto_jutsu.py`       | Resolves each signature jutsu to its wiki page and image             |
| 6     | `naruto_final.py`       | Writes `public/data/naruto/characters.json`                          |
| 7     | `naruto_i18n.py`        | Writes `public/data/naruto/i18n/fr.json`                             |

## One Piece (One Piece Wiki)

| Order | Script                | Does                                                           |
| ----- | --------------------- | -------------------------------------------------------------- |
| 1     | `op_fetch.py`         | Fetches EN + FR data for every tracked character               |
| 2     | `op_build.py`         | Normalises it into the game schema, writes a diff report       |
| 3     | `op_attacks.py`       | Finds the romanised name of each signature attack              |
| 4     | `op_attacks_check.py` | Checks every attack against the character's EN and FR pages    |
| 5     | `op_final.py`         | Writes `public/data/onepiece/characters.json` + i18n values     |
| 6     | `op_i18n.py`          | Writes `public/data/onepiece/i18n/fr.json`                     |
| 7     | `op_extras.py`        | Adds devil fruit names, status, occupation (+ FR); bounties in berries |

## Tower of God (Tower of God Wiki)

| Order | Script         | Does                                                                          |
| ----- | -------------- | ----------------------------------------------------------------------------- |
| 1     | `tog_fetch.py` | Fetches EN + FR infoboxes of the ~260 most-developed characters (slow: ~40 min) |
| 2     | `tog_build.py` | Writes `public/data/towerofgod/characters.json` + `i18n/fr.json`, and a report |

`tog_quotes_fr.json` holds the French of the quotes the French wiki lacks; `tog_build.py` lists any
new one to translate under `quotes_to_translate` in `.cache/tog_report.json`.

## Helpers

- `wiki.py` — cached MediaWiki API client shared by every script.
- `images.py` — downloads wiki images locally. The Fandom CDN answers scripted downloads with 403,
  which is why the app hot-links them instead.
- `check_app.py` — opens the running dev server in headless Chromium and reports broken images and
  console errors (`npx playwright install chromium` first).
- `legacy/` — the first, pre-wiki Naruto dataset (`temp.json`) and the old arc-range table
  (`test.py`), kept for reference only.
