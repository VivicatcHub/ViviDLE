---
name: ViviDLE
description: One daily character-guessing game, dressed in each universe's own power system.
colors:
  primary: "oklch(0.62 0.19 45)"
  primary-dark: "oklch(0.7 0.18 48)"
  shell: "oklch(0.76 0.15 48)"
  shell-ink: "oklch(0.2 0.03 265)"
  background: "oklch(0.985 0.002 250)"
  foreground: "oklch(0.21 0.03 265)"
  card: "oklch(1 0 0)"
  muted: "oklch(0.96 0.01 260)"
  muted-foreground: "oklch(0.55 0.02 265)"
  border: "oklch(0.92 0.01 260)"
  background-dark: "oklch(0.19 0.02 265)"
  card-dark: "oklch(0.23 0.02 265)"
  destructive: "oklch(0.58 0.22 27)"
  correct: "oklch(0.62 0.16 150)"
  partial: "oklch(0.75 0.16 85)"
  wrong: "oklch(0.55 0.14 25)"
  correct-dark: "oklch(0.58 0.15 150)"
  partial-dark: "oklch(0.7 0.15 85)"
  wrong-dark: "oklch(0.5 0.14 25)"
  feedback-foreground: "oklch(0.99 0 0)"
  naruto-chakra: "oklch(0.62 0.187 47.6)"
  naruto-chakra-band: "oklch(0.76 0.16 47.6)"
  naruto-seal-ink: "oklch(0.2 0.06 280)"
  naruto-dusk-paper: "oklch(0.966 0.012 286)"
  naruto-indigo-ink: "oklch(0.22 0.055 283)"
  naruto-indigo-night: "oklch(0.172 0.036 282)"
  naruto-night-card: "oklch(0.212 0.042 282)"
  onepiece-grand-line: "oklch(0.62 0.148 237.3)"
  onepiece-grand-line-band: "oklch(0.76 0.148 237.3)"
  onepiece-deep-ink: "oklch(0.2 0.06 252)"
  onepiece-sea-foam: "oklch(0.97 0.013 222)"
  onepiece-navy-ink: "oklch(0.23 0.06 247)"
  onepiece-abyss: "oklch(0.168 0.038 238)"
  onepiece-abyss-card: "oklch(0.208 0.045 238)"
  onepiece-armament: "oklch(0.17 0.016 262)"
typography:
  display:
    fontFamily: "Archivo Variable, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.25
  display-naruto:
    fontFamily: "Potta One, Archivo Variable, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.25
  display-onepiece:
    fontFamily: "Dela Gothic One, Archivo Variable, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.25
  clue:
    fontFamily: "var(--display-face), Archivo Variable, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 400
    lineHeight: 1.375
  section-title:
    fontFamily: "var(--display-face), Archivo Variable, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.25
  universe-name:
    fontFamily: "var(--display-face), Archivo Variable, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1
  wordmark:
    fontFamily: "Archivo Variable, sans-serif"
    fontSize: "1rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Archivo Variable, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.5
  body:
    fontFamily: "Archivo Variable, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  control:
    fontFamily: "Archivo Variable, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.43
  label:
    fontFamily: "Archivo Variable, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1.33
    letterSpacing: "0.025em"
  cell:
    fontFamily: "Archivo Variable, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.25
    fontVariation: "'wdth' 86"
  numeral-hero:
    fontFamily: "Archivo Variable, sans-serif"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "'tnum' 1"
    fontVariation: "'wdth' 110"
  numeral:
    fontFamily: "Archivo Variable, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "'tnum' 1"
rounded:
  bar: "4px"
  sm: "8px"
  md: "10px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  hairline: "4px"
  grid-gutter: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  card: "20px"
  section: "24px"
  container: "56rem"
components:
  shell-band:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-ink}"
    padding: "12px 16px"
  shell-nav-active:
    backgroundColor: "{colors.shell-ink}"
    textColor: "{colors.shell}"
    rounded: "{rounded.lg}"
    padding: "8px 20px"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.feedback-foreground}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "8px 16px"
  button-outline:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "8px 16px"
  input-search:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    height: "44px"
    padding: "8px 12px"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.xl}"
    padding: "20px"
  game-tab-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.feedback-foreground}"
    rounded: "{rounded.lg}"
    padding: "8px 12px"
  ladder-step-open:
    backgroundColor: "{colors.card}"
    textColor: "{colors.muted-foreground}"
    rounded: "{rounded.xl}"
    padding: "8px"
  ladder-step-locked:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.muted-foreground}"
    rounded: "{rounded.xl}"
    padding: "8px"
  cell-correct:
    backgroundColor: "{colors.correct}"
    textColor: "{colors.feedback-foreground}"
    typography: "{typography.cell}"
    rounded: "{rounded.lg}"
    height: "80px"
  cell-partial:
    backgroundColor: "{colors.partial}"
    textColor: "{colors.feedback-foreground}"
    typography: "{typography.cell}"
    rounded: "{rounded.lg}"
    height: "80px"
  cell-wrong:
    backgroundColor: "{colors.wrong}"
    textColor: "{colors.feedback-foreground}"
    typography: "{typography.cell}"
    rounded: "{rounded.lg}"
    height: "80px"
  universe-seal:
    size: "136px"
    rounded: "{rounded.full}"
---

# Design System: ViviDLE

## Overview

**Creative North Star: "One Skeleton, Many Skins"**

ViviDLE is one game wearing many series. The skeleton is shared and fixed: Archivo for every working word, one 12px radius family, one 1px rule, a 56rem column, the same header band, the same tab bar, the same difficulty ladder, the same feedback grid in the same places. A universe's skin sits on top of that skeleton. Each series is dressed by its power system: Naruto by chakra and fūinjutsu, One Piece by devil fruits and Haki. The skin colours the band, tints every neutral from its own world, lends a display face, puts a faint motif behind the page and plays the victory seal. Recognising the series takes a glance, and nothing has moved.

The look is dense and calm. Surfaces are opaque, tinted cards with a 1px border and a whisper of shadow. Colour is spent in three places: the accent band at the top, the green/amber/red feedback cells, and the portraits, which stay the most saturated thing on the screen. The motif is drawn at 6-7% ink behind content and never over it. Motion is short and functional (cells flip in, panels pop in). The one exception is the victory seal, which is the system's single signature move.

A universe with no skin still works. It keeps the default slate palette, retinted to the hue of the `color` in its `index.json`, and gets a plain ring for its seal. Skinning is additive: a block in `universes.css` and three art slots in `UniverseArt.tsx`. Every motif and seal is drawn in code; no official series logo or artwork is used as decoration (whether logos may ever appear is still open in PRODUCT.md).

**Key Characteristics:**
- One shared skeleton. Skins retint tokens, swap the display face and lend a motif, nothing more.
- Closed palettes: every neutral in a skin is tinted from that world, with no shared slate grey left behind.
- The header band is the universe's colour, with ViviDLE's "V" and wordmark always on it.
- Feedback colours are the same in every universe.
- Display faces are for headings, the universe name and clue text. Numbers are always Archivo.
- Flat, opaque cards with tonal layering and small ambient shadows. No glass and no decorative blur.

## Colors

Each skin is a closed, tinted palette around one accent hue. The feedback triad sits outside every skin and never changes.

### Primary
- **Accent (per universe)** (`primary`, default `oklch(0.62 0.19 45)` light / `primary-dark` `oklch(0.7 0.18 48)` dark): used for the active game tab, the primary button, focus rings, the current ladder step's border and tint, progress bars, selection, caret and `accent-color`. `src/lib/theme.ts` takes only the hue of the universe's `index.json` `color` and rebuilds it at fixed lightness and chroma. Light: L 0.62, chroma clamped to 0.09–0.19. Dark: L 0.70, chroma up to 0.18. The ring is the same accent with the hue shifted +18°.
- **Kurama Chakra Orange** (`naruto-chakra`): Naruto's accent, derived from `#f97316`.
- **Grand Line Blue** (`onepiece-grand-line`): One Piece's accent, derived from `#0ea5e9`.

### Secondary
- **Header Band** (`shell`, default `oklch(0.76 0.15 48)`): the sticky top band. It uses the accent hue lifted to L 0.76 in light and L 0.68 in dark, with chroma capped at 0.16, so dark ink reads on it at AA. Per universe it is **Chakra Band** (`naruto-chakra-band`) or **Grand Line Band** (`onepiece-grand-line-band`). The ImageGame reveal caption also wears the band colours.
- **Band Ink** (`shell-ink`; per skin **Seal Ink** `naruto-seal-ink` and **Deep-Sea Ink** `onepiece-deep-ink`): the darkest tone of the skin. It is used for text on the band, for the band's active nav pill (ink fill, band-coloured text) and, in skinned universes, as `--primary-foreground`. This gives the series its two-colour pairing (orange and navy, sky and deep navy) rather than a tint of one hue.

### Tertiary
- **Armament Black** (`onepiece-armament`; deepens to L 0.13 in dark): the Haki coat that fills One Piece's devil fruit on a win. It belongs only to the One Piece seal.

### Neutral
- **Default Slate** (`background`, `foreground`, `card`, `muted`, `muted-foreground`, `border`; dark `background-dark`, `card-dark`): the palette for unskinned universes. These are cool, faintly blue greys.
- **Naruto: Dusk Paper / Indigo Ink / Indigo Night / Night Card** (`naruto-dusk-paper`, `naruto-indigo-ink`, `naruto-indigo-night`, `naruto-night-card`): every neutral is pulled toward hue 282–286 (violet-indigo), with chroma 0.012–0.055.
- **One Piece: Sea Foam / Navy Ink / Abyss / Abyss Card** (`onepiece-sea-foam`, `onepiece-navy-ink`, `onepiece-abyss`, `onepiece-abyss-card`): every neutral is pulled toward hue 222–247 (sea blue).
- Borders in dark skins are translucent tinted light (`oklch(0.82 0.07 286 / 15%)` for Naruto, `oklch(0.84 0.07 226 / 15%)` for One Piece). Inputs use the same tint at 20%.

### Feedback
- **Correct** (`correct` / `correct-dark`), **Partial** (`partial` / `partial-dark`), **Wrong** (`wrong` / `wrong-dark`), always with **Feedback White** text (`feedback-foreground`). They live in `index.css` only. No skin redefines them.

### Named Rules
**The Closed Palette Rule.** A skin tints every neutral from its own world: background, card, popover, secondary, muted, accent, border and input. If a skin leaves one default slate grey behind, it is not finished.

**The Sacred Feedback Rule.** `--correct`, `--partial`, `--wrong` and `--feedback-foreground` are defined once in `index.css` and are identical in every universe. A skin block must never declare them. Universe accents must keep their hue clear of the feedback hues (150, 85, 25); `test/datasets.test.ts` checks this.

**The Hue-Only Accent Rule.** A universe contributes a hue, not a colour. `theme.ts` fixes the lightness and chroma per theme, so any `index.json` colour lands at a legible, consistent strength.

## Typography

**Display Font:** the active skin's `--display-face`: Potta One (Naruto), Dela Gothic One (One Piece), Archivo Variable (default)
**Body Font:** Archivo Variable (with Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif)

**Character:** Archivo is the shared voice of the game in every universe: a sturdy grotesque with a width axis (62–125%), condensed for grid cells and expanded for big numerals. The display face is the one typographic thing a skin lends: Naruto's brush-stroke Potta One and One Piece's heavy, solid Dela Gothic One. All three fonts are self-hosted OFL faces subset to Latin and Latin Extended, which covers the macrons in Chūnin and Jōnin and French accents.

### Hierarchy
- **Display** (400, 1.25rem → 1.5rem at `sm`, line-height 1.25): page and game titles (GameHeader, Stats, Vivre Card) and the "won" line in the result panel.
- **Clue** (400, 1.5rem → 1.875rem, line-height 1.375, balanced): the quoted value in the Value game, set inside curly quotes.
- **Section title** (400, 1rem): Stats section headings, in the display face.
- **Universe name** (400, 13px, 85% opacity): under the ViviDLE wordmark in the band.
- **Wordmark** (Archivo 800, 1rem, tight tracking): "ViviDLE", the same in every universe.
- **Title** (Archivo 600, 1rem): the answer's name, ladder step labels (600, 0.875rem).
- **Body** (Archivo 400, 0.875rem): descriptions (`max-w-prose`), hints and captions at 0.75rem.
- **Control** (Archivo 500, 0.875rem; 0.75rem for game tabs on mobile): buttons, tabs and nav.
- **Label** (Archivo 500, 11px, tracking 0.025em, uppercase): data labels for stat tiles, facts, column headers and row notes. It always labels a value; it never sits as an eyebrow above a heading.
- **Cell** (Archivo 600, 10px → 12px, width 86–88%, line-clamped to 3 lines): feedback-grid cells and their column headers.
- **Numerals** (Archivo 700, tabular, width 110% for heroes; 3rem win rate, 1.5rem tiles, 1.125rem inline stats): all counts, streaks, percentages and the countdown.

### Named Rules
**The Numbers Are Archivo Rule.** Display faces are for headings, the universe name and clue text. They are never used for numbers. Every count, streak, percentage, timer and ladder total is Archivo with tabular figures.

**The Width Axis Rule.** Density is handled with Archivo's width axis, not with smaller sizes. Cells condense (86–88%) and hero numerals widen (110%).

## Layout

Content is a single centred column, max 56rem (`max-w-4xl`), with 16px side padding, used the same in the band, the main area and the footer. The page stacks in this fixed order in every universe: sticky band (brand row, then page nav), game tabs (a 4-column grid), the difficulty ladder (equal columns), the game header, the primary search field, then the grid or the game body. Sections are 24px apart and card interiors use 20px (24px at `sm`). Gaps between controls are 6–12px.

The feedback grid is the armature. Its columns are `repeat(n, minmax(0, 1fr))` with a 6px gutter, rows are 72px (80px at `sm`), and the header row shares the template. Below `sm` the grid keeps a 40rem minimum width and scrolls horizontally inside a thin-scrollbar strip bleeding to the screen edge. It does not reflow.

The single breakpoint is `sm` (40rem). At that width the band nav switches from equal flex to fixed pills, tab icons appear, type steps up one size and the One Piece mobile crest hides.

**The Fixed Positions Rule.** A skin may never change radius, spacing, layout, control positions or the order of things. A player who knows one universe already knows where everything is in the next.

## Elevation & Depth

The system is mostly flat. Depth comes from tonal layering: the page background, an opaque card one step lighter (or darker in light themes), and a muted step below that. Small ambient shadows help. Shadows are soft and diffuse, never hard or offset. Anything behind the content is the motif layer: fixed, `z-index: -1`, pointer-transparent, drawn in `--motif` ink at 6–7%.

### Shadow Vocabulary
- **Resting** (`shadow-sm`): cards, tab bar, ladder steps, buttons and inputs.
- **Band** (`box-shadow: 0 8px 24px -16px oklch(0.15 0.04 270 / 0.55)`): the sticky header band, separating it from scrolling content.
- **Lifted** (`shadow-lg`): the ImageGame portrait frame, and Vivre Card tiles on hover (with a 2px lift).
- **Floating** (`shadow-xl` / `shadow-2xl`): the search suggestions popover and dialogs.

### Named Rules
**The Opaque Card Rule.** Cards are opaque. Glass panels and decorative blur are not used. The motif shows around the content and never through it. (The Blurred game's portrait blur is gameplay, not decoration.)

**The Behind-Not-Over Rule.** The motif sits behind content at ≤7% ink and never competes with a portrait.

## Shapes

There is one radius family derived from `--radius` (12px): 8px for small, 10px for buttons, badges and list avatars, 12px for inputs, tabs, nav pills, cells and guess rows, and 16px for cards, the tab bar, ladder steps, dialogs and the portrait frame. Bars and heatmap squares use 3–4px, and dots, progress pips and seal portraits are full circles. Borders are a single 1px rule in `--border`. Dashed borders mean unavailable: locked ladder steps and empty difficulty. Portraits inside cells and seals are clipped edge to edge (`rounded-none` inside a rounded, overflow-hidden parent).

The skins' geometry lives only in their SVG art. Naruto has spirals, concentric rings and the eight trigrams. One Piece has the devil-fruit curl, a coiled spiral with a tapering outer radius.

## Components

### Header Band
The band carries the universe's colour and ViviDLE's layout.
- **Structure:** a brand row (the "V" tile in band ink with band-coloured text at 32px and radius 12px, the "ViviDLE" wordmark over the universe name in the display face), then the universe button, the FR/EN pair and the theme toggle. Below it is the page nav: Vivre Card, Jeu, Stats.
- **Token re-pointing:** the `.shell` scope re-points `--foreground`, `--card`, `--accent`, `--border`, `--input`, `--primary` and `--ring` to mixes of the band and its ink. Ordinary components repaint themselves on the band without any variant. Selection inside the band inverts to ink.
- **Active nav:** an ink pill with band-coloured text and `shadow-sm`. Inactive items are muted ink and pick up an accent wash on hover.
- **Browser chrome:** `useDatasetTheme` syncs `<meta name="theme-color">` to the resolved band colour on every universe and theme change.

### Buttons
- **Shape:** gently rounded (10px; 12px for `lg`), 36px tall (32px for `sm`, 44px for `lg`).
- **Primary:** accent fill with `--primary-foreground` text, which is band ink in skinned universes. Hover is 90% fill and press scales to 0.98.
- **Outline:** card fill with a 1px border. Hover shows the accent wash.
- **Ghost / Link:** ghost has no fill and an accent wash on hover. Link is accent text underlined on hover.
- **Focus:** a 3px ring in `--ring` at 50%.
- **Disabled:** 50% opacity, no pointer events.

### Inputs / Fields
- **Search:** a 44px field with card fill, a 1px `--input` border, radius 12px and 16px text. It is the primary action on every game screen.
- **Focus:** the border turns `--ring` with a 3px ring at 40%.
- **Universe button:** a link in the band (36px, radius 12px, semibold, card fill) holding the universe sigil (`UniverseMark`), the universe's name from `sm` up and a grid glyph. It opens the universe picker.

### Universe Picker Cards
The one page that shows several skins at once. The page itself is unskinned (default palette, plain band); each card carries `data-skin="<id>"`, so the skin's tokens and display face apply inside it, and a per-card accent stylesheet.
- **Grid:** 1 column below 360px, 2 on phones and tablets, 3 from `lg`; 12px gaps (16px at `sm`).
- **Art (16:10):** the card's band colour (`--shell`), a soft white glow behind the logo, the universe's motif (`UniverseMotif`) in band ink at 17% (30% on hover), the logo (`logo-256.png`, up to 7rem) with the band's dark halo. "New" is a band-ink pill top left; a `--correct` disc with a check top right when the day is done.
- **Body:** card fill, the name in the display face, the cast size as an 11–12px tabular line, then one row per level under a 1px rule: label, one 6–8px dot per game (accent = won, muted = given up, ring = to play), `over/total` in tabular Archivo with a check once the level is over.
- **Current universe:** accent border and an accent "Current" label.
- **Motion:** pop-in staggered 50ms per card; hover lifts 2px with `shadow-lg` and scales the logo 5%. All of it off under reduced motion.

### Game Tabs
A 4-column grid inside an opaque card strip (radius 16px, 4px inset). The active tab is an accent fill with `shadow-sm`. Inactive tabs are muted text with an accent wash on hover. Icons appear from `sm` up.

### Difficulty Ladder
Equal columns, each a centred step (radius 16px, 8px padding): a state mark, a label in 600 weight, and an 11px tabular count. It has one state vocabulary, drawn the same in every universe:
- **Open:** card fill, muted text, level pips.
- **Current:** accent border, 15% accent tint, foreground text.
- **Done today:** a check mark (stroke 3) in place of the pips.
- **Locked:** muted fill, dashed border, a lock icon, no shadow, `not-allowed` cursor and a hint naming the level to finish first.

### Feedback Grid
- **Cells:** a solid feedback fill, white text, radius 12px, condensed Archivo and up/down chevrons for numeric hints. Each cell carries a full `title`/`aria-label` sentence, so colour is never the only signal.
- **Image cells:** card fill with a 1px border and an edge-to-edge portrait (initials as fallback).
- **Entrance:** a `cell-reveal` flip (0.45s, ease-out) staggered 110ms per column on the newest row only.

### Guess List (Value / image games)
Rows are radius 12px, filled correct or wrong, with a 40px avatar and the guessed value in a 15%-black inset chip. Rows pop in (0.3s).

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** opaque `--card`. The Value clue card adds a 12% accent gradient over the card fill with a 25% accent border.
- **Shadow Strategy:** resting `shadow-sm` (see Elevation).
- **Border:** 1px `--border`.
- **Internal Padding:** 20px (24px at `sm`). Stat tiles use 12–16px.

### Result Panel
A flat card that pops in. It holds the seal and answer row, the badges for the configured highlight attributes, an inline stat row between two 1px rules (bold tabular numeral, then a muted label scoped to the difficulty), then Share (primary), Vivre Card (outline) and the countdown pushed right.

### Universe Seal (signature)
The answer portrait sits in a 112px emblem (136px at `sm`), with the portrait cropped to a centred circle at 46%. There is one slot, one size and one timing in every universe. Each skin performs it in its own power:
- **Naruto:** fūinjutsu rings and the eight trigrams draw themselves (`seal-draw`, 1.1s, `cubic-bezier(0.16, 1, 0.3, 1)`) and the marks stamp in (`seal-mark`, 0.4s, from scale 0.4), in the accent.
- **One Piece:** the devil fruit's curls draw on and the fruit fills with Armament Black (`seal-fill`, 0.5s). A painted gloss stays, and a single `haki-sheen` sweep crosses it after 0.6s.
- **Unskinned:** a plain ring in `--correct` on a win.
- **Lost:** the frame in muted ink, unanimated.
- **Reduced motion:** all seal animations are removed and the sheen is hidden. The painted end state remains.

### Universe Backdrop (motif)
- **Naruto:** one monumental seal (`min(78vmin, 46rem)`) half off the top-right corner, over a chakra glow pooling top right.
- **One Piece:** curl strips filling both outer margins (the content column stays clear), masked to thin out with depth, under light falling from the surface. Below 40rem the strips give way to one crest off the right edge.
- **Unskinned:** two faint accent radial glows. No motif.

## Do's and Don'ts

### Do:
- **Do** skin a universe by adding a `:root[data-universe="id"]` block (and its `.dark` variant) to `universes.css` that retints every neutral, sets `--display-face`, `--shell-foreground`, `--primary-foreground` and `--motif`, plus its three slots (Mark, Backdrop, Seal) in `UniverseArt.tsx`.
- **Do** let a new universe ship with no CSS. It keeps the default palette in its `index.json` hue and the plain seal.
- **Do** use `font-display` only for headings, the universe name and clue text.
- **Do** set every number in Archivo with tabular figures. Widen hero numerals to 110% and condense cells to 86–88%.
- **Do** keep cards opaque with a 1px border and `shadow-sm`.
- **Do** theme the small things: selection at 32% accent, caret and `accent-color` in the accent, scrollbars from `--foreground` at 22%.
- **Do** give every animation a `prefers-reduced-motion` exit that leaves the final state visible.

### Don't:
- **Don't** change radius, spacing, layout, control positions or the order of things in a skin.
- **Don't** declare `--correct`, `--partial`, `--wrong` or `--feedback-foreground` in a skin, or pick an accent hue near them.
- **Don't** set numbers, counts or timers in Potta One, Dela Gothic One or any display face.
- **Don't** use decorative blur, glass or translucent cards. The motif goes behind content, never over it or through it.
- **Don't** leave a default slate neutral inside a skin.
- **Don't** hide ViviDLE: the "V" tile and wordmark stay on the band in every universe.
