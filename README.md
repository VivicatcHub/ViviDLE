# ViviDLE

[![CI](https://github.com/VivicatcHub/ViviDLE/actions/workflows/ci.yml/badge.svg)](https://github.com/VivicatcHub/ViviDLE/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)
[![License](https://img.shields.io/badge/license-Vivicaty-orange)](LICENSE.md)

A daily character-guessing game in the spirit of [narutodle](https://narutodle.net/), driven entirely
by JSON. There is no backend: drop a `config.json` and a `characters.json` into `public/data/<id>/`
and you have a new game.

Ships with **170 Naruto**, **167 One Piece**, **180 Tower of God**, **138 Demon Slayer**,
**120 Jujutsu Kaisen**, **258 Bleach** and **124 Genshin Impact** characters, checked against the English and French Fandom wikis (and Project
Amber for Genshin), and the **1025 Pokémon** of the National Pokédex from [PokéAPI](https://pokeapi.co),
with their French names. In French by default, English one tap away.

| Naruto                                                        | One Piece                                                          | Tower of God                                                             |
| ------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| ![Classic game, Naruto](docs/screenshots/naruto-classic.webp) | ![Classic game, One Piece](docs/screenshots/onepiece-classic.webp) | ![Classic game, Tower of God](docs/screenshots/towerofgod-classic.webp) |

| Vivre Card                                                 | Mobile                                                                                        |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| ![Vivre Card, One Piece](docs/screenshots/vivre-card.webp) | <img src="docs/screenshots/mobile.webp" alt="Value game on mobile, Tower of God" width="260"> |

| Welcome tour                                                     | Welcome tour on mobile: intro, Character demo, Blurred demo                                                       |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| ![Welcome tour, One Piece](docs/screenshots/welcome.webp)        | ![Welcome tour steps on mobile, Tower of God, Naruto and One Piece](docs/screenshots/welcome-mobile.webp)         |

## Games

| Route                          | Game          | How it plays                                                                   |
| ------------------------------ | ------------- | ------------------------------------------------------------------------------ |
| `/naruto/game/classic/easy`    | Character DLE | A grid of attribute columns; each guess colours in 🟩 / 🟨 / 🟥 with arrows.    |
| `/onepiece/game/value/hard`    | Value DLE     | One field of the answer is revealed (a quote, an epithet, a move). Name them.  |
| `/onepiece/game/blurred/easy`  | Blurred DLE   | A heavily blurred image sharpens with every wrong guess.                       |
| `/naruto/game/zoomed/hard`     | Zoomed DLE    | A deep crop of the portrait zooms out with every wrong guess.                  |
| `/naruto/vivre-card`           | Vivre Card    | Every character, searchable and filterable, with every field.                  |

Each game has two levels, **Easy** and **Hard**, with their own answer and streak. Hard opens once
the day's Easy puzzle is over. Add `?date=2026-08-01` to a game URL to play another day's puzzle.

On the Blurred and Zoomed games, a button shows the picture as it was at the start of the day and
back again. The first visit to each universe opens a short welcome tour; `/naruto/welcome` replays it.

## Quick start

> [!NOTE]
> Requires **Node.js 22.18+** (the tests run TypeScript directly with Node's built-in runner).

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script              | What it does                                                         |
| ------------------- | -------------------------------------------------------------------- |
| `npm run dev`       | Dev server                                                           |
| `npm run build`     | Typecheck + production build into `dist/`                            |
| `npm run preview`   | Serve the production build                                           |
| `npm test`          | Daily rotation, comparison rules, translations and both datasets     |
| `npm run typecheck` | `tsc --noEmit`                                                       |
| `npm run portraits` | Generate placeholder SVG portraits (fallback, see [datasets][ports]) |

Stack: React + Vite + TypeScript, Tailwind v4, shadcn-style components (`src/components/ui/`),
i18next.

## Adding your own universe

1. Create `public/data/<your-id>/config.json` (attributes and games) and `characters.json`.
2. Optionally add `i18n/fr.json` for the French labels and values.
3. Register it with a name and an accent colour in `public/data/index.json`.
4. Run `npm test`: it checks the new universe too.

Everything about the format (attribute types, scoring, translations, colours, portraits) is in
[docs/datasets.md](docs/datasets.md).

## Deploying

`npm run build` emits a static `dist/`. The repo is set up for **Vercel**: `vercel.json` builds with
Vite and rewrites app routes to `index.html`.

> [!WARNING]
> The app uses client-side routing. On another host, rewrite unknown paths to `index.html`
> (Netlify `_redirects`, `try_files` on nginx). To serve from a subdirectory, set `base` in
> `vite.config.ts`: `BASE_URL` is already threaded through the router and the image paths.

> [!CAUTION]
> Portraits are **hot-linked** from the Fandom wikis, not stored in the repo. See
> [Portraits][ports] for what that implies.

## Documentation

| Doc                                            | About                                                    |
| ---------------------------------------------- | -------------------------------------------------------- |
| [docs/datasets.md](docs/datasets.md)           | Data format, translations, colours, portraits, sources   |
| [docs/internals.md](docs/internals.md)         | Daily puzzle, difficulty ladder, languages, tests        |
| [scripts/data/](scripts/data/README.md)        | The Python pipeline that rebuilds the data from the wikis and PokéAPI |
| [DESIGN.md](DESIGN.md)                         | Design system                                            |
| [CONTRIBUTING.md](CONTRIBUTING.md)             | How to contribute                                        |

## Author

Made by **Vivicaty** ([@VivicatcHub](https://github.com/VivicatcHub)).

Code and data under the [Vivicaty license](LICENSE.md): free to reuse, including commercially, as
long as you credit "Vivicaty". Naruto, One Piece, Tower of God, Demon Slayer, Pokémon, Genshin
Impact, Jujutsu Kaisen and Bleach belong to their respective owners.

[ports]: docs/datasets.md#portraits
