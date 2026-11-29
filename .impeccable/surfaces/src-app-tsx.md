---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/pages/GamePage.tsx","src/index.css"]
---

## Scope

Every universe-scoped screen (`/<universe>/game/*`, `/vivre-card`, `/stats`) and the app shell around them. Visitor mode: Operate. Audience: fans landing cold or returning for their daily streak, phone and desktop equally. Task: play today's four mini games and move between universes without relearning anything.

## Constraints

- Shared skeleton is untouchable per universe: layout, navigation, control positions, order, radii, rule weight, spacing rhythm, feedback colours (green / amber / red + arrows).
- A universe without a skin keeps the default palette with its `index.json` accent.
- ViviDLE name and "V" mark visible in every universe.

## Direction contract

THESIS: Each universe is dressed by its power system: what makes a character strong colours and moves the interface. Refuses the category default (series wallpaper behind dimmed parchment panels) and the grey-app-with-one-accent.

OWN-WORLD: Naruto: indigo-night neutrals, Kurama-chakra orange shell band, fūinjutsu spiral seal as watermark and mark, brush display face. One Piece: abyss-blue neutrals, Grand Line blue shell band, devil-fruit curl field, solid heavy gothic display face; armament-black for the Haki coat. Shared: Archivo body, one radius, one 1px rule, tinted neutrals only (closed palette law), identical feedback colours.

STORY: The visitor recognises their series within a glance, finds every control exactly where the other universe put it, plays, and on a win sees their universe's power seal the result.

FIRST VIEWPORT: Sticky shell band in the universe colour (ViviDLE V + universe name in its display face, universe select, FR/EN, theme), page nav beneath it; then the four-game tab bar, the difficulty ladder (open / current / done / locked, drawn the same everywhere), the game title in the display face, the search field as the primary action, the Classic grid. The motif sits behind, never over, content.

FORM: Chakra & Haki, assigned candidate 6 of the grounded list, seed 922668e9. Signature move: the victory seal: Naruto's spiral seal draws itself around the result; One Piece's devil-fruit curl is coated in glossy armament Haki. Raised: one skeleton grammar (annual plates); closed palette law (Ikeda); portrait is the most saturated element (streaming wall); one ladder state vocabulary (transit diagram); size ramp over extra colours (star atlas); grid columns as armature (Crouwel).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- Whether official series logos may ever be used (PRODUCT.md marks it open; this build uses none).
