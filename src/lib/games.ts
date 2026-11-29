import type { GameId } from "./types";

export interface GameDef {
  id: GameId;
  slug: string;
}

export const GAMES: readonly GameDef[] = [
  { id: "classic", slug: "classic" },
  { id: "value", slug: "value" },
  { id: "hidden", slug: "blurred" },
  { id: "zoomed", slug: "zoomed" },
] as const;

export const GAME_IDS: readonly GameId[] = GAMES.map((game) => game.id);

export function gameFromSlug(slug: string | undefined): GameDef | null {
  return GAMES.find((game) => game.slug === slug) ?? null;
}

export function gameDef(id: GameId): GameDef {
  return GAMES.find((game) => game.id === id) as GameDef;
}
