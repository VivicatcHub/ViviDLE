# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Fans of the bundled series (Naruto, One Piece, Tower of God) who land on the site from a shared link or a search, often with no prior context, and play the day's puzzles in a few minutes. They play as much on a phone (commute, break) as on a desktop. Many come back daily for their streak, and some play more than one universe in the same sitting.

## Product Purpose

ViviDLE is a daily character-guessing game in the spirit of narutodle, driven entirely by JSON: one `config.json` + `characters.json` per universe makes a new game. Every universe offers the same four mini games (Classic grid, Value/quote, Blurred portrait, Zoomed portrait), each on three difficulty levels with its own answer, progress and streak. Success is a fan finishing today's puzzles, sharing the emoji result, and coming back tomorrow.

## Positioning

One engine, many universes: the same four mini games, rules, ladder and stats run unchanged across every universe, so learning one universe means already knowing how to play the next. Each universe should feel like it belongs to its own series while staying the same game.

## Operating Context

- A daily ritual: one answer per game × difficulty × universe per day, a countdown to the next, a shareable emoji board.
- The difficulty ladder (Easy → Medium → Hard) unlocks within the day as each level is finished.
- A universe picker (`/universes`) shows every universe with its logo and today's progress. It is the front door for a first visit, and the universe button in the header opens it; picking from there keeps the same screen (`/naruto/game/zoomed` → `/onepiece/game/zoomed`).
- Pages per universe: Game (four mini games), Vivre Card (searchable roster with detail panel), Stats.
- French by default, English one tap away; light and dark themes, both first-class.

## Capabilities and Constraints

- Static React + Vite + Tailwind v4 app, shadcn-style primitives in `src/components/ui/`, no backend; progress in `localStorage`.
- A universe's accent colour lives in `public/data/index.json` (`color`); only its hue reaches the page (`src/lib/theme.ts`), so the app is in the right colour before the universe finishes loading.
- Guess feedback colours (green correct / amber partial / red wrong, with up/down arrows) are game semantics shared by every universe; universe accents must stay clear of them (`test/datasets.test.ts` checks hue distance).
- New universes are added by data alone; anything universe-specific in the UI must degrade gracefully for a universe that ships no extra theming.
- Character names are never translated (they are what search indexes).

## Brand Commitments

- **ViviDLE is the brand.** The name and the "V" mark stay visible in every universe; the universe dresses the page, ViviDLE signs it.
- **Each universe is themed after its own series, but stays the same game.** Layout, navigation, control positions, the feedback colour language and the order of things are shared, so a player moving from one universe to another is never lost. (Set by the owner.)
- Open (inferred, not confirmed by the owner): series theming is evoked through materials, type and motifs rather than official series logos or copied official artwork used as UI decoration. Portraits themselves are content and stay as the data ships them.

## Evidence on Hand

- `public/data/naruto/`: 53 characters, portraits hotlinked from the Naruto fandom wiki, signature-jutsu GIFs, nature-type icons in `assets/` (`fireType.png`, `waterType.png`, `windType.png`, `earthType.png`, `lightningType.png`).
- `public/data/onepiece/`: 50 characters pointing at generated SVG placeholders under `/images/onepiece/` (built by `scripts/generate-portraits.mjs`).
- French translations of each universe in `public/data/<id>/i18n/fr.json`; app copy in `src/i18n/locales/`.
- No real player counts, testimonials or press exist; none may be invented.

## Product Principles

1. Same game everywhere: a rule, control or position learned in one universe holds in every other.
2. The universe is felt, not read: theming carries the series' world without slowing the guess.
3. Feedback is sacred: green, amber, red and the arrows mean the same thing in every universe and theme.
4. Data-driven first: a new universe works with no code, and looks right with a little.
5. The daily ritual is the product: today's puzzle, the streak and the share are always one glance away.

## Accessibility & Inclusion

Feedback must never rely on colour alone (cells carry text, arrows and titles); text keeps WCAG AA contrast in both light and dark themes; motion respects `prefers-reduced-motion`.
