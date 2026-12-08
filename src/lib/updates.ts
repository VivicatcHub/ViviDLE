/**
 * The "what's new" notes: `public/data/update.json` holds the latest update
 * only — gameplay first, then the characters that changed in each universe.
 * Writing a new one replaces the previous one outright.
 */

// Runtime imports inside lib/ carry their extension so `node --test` can load
// them as they are.
import { hasSeenWelcome } from "./welcome.ts";
import type { AttributeValue } from "./types";

const PREFIX = "vividle";

/** Text in each language the app speaks; a plain string is the same in all. */
export type LocalizedText = string | Partial<Record<string, string>>;

export interface GameplayNote {
  title: LocalizedText;
  /** Paragraphs are separated by a blank line. */
  body: LocalizedText;
  /**
   * A picture under `public/`, e.g. `/data/updates/2026-12-08/chain.webp`, or
   * one per universe: `{ "naruto": "…", "onepiece": "…" }`.
   */
  image?: string | Partial<Record<string, string>>;
  /** Only shown in these universes; every universe when absent. */
  universes?: string[];
}

export interface FieldChange {
  key: string;
  before: AttributeValue;
  after: AttributeValue;
}

export interface CharacterChanges {
  /** A word from the author on this universe's changes. */
  note?: LocalizedText;
  /** Ids of the characters that joined the roster. */
  added: number[];
  /** Characters that left: kept by name and picture, the data no longer has them. */
  removed: { id: number; name: string; image?: string }[];
  changed: { id: number; fields: FieldChange[] }[];
}

export interface UpdateNotes {
  /** Changes on every new update; what the visitor's "seen" marks compare against. */
  id: string;
  /** ISO date of the update. */
  date: string;
  /** Git commit the character changes were computed from (for the script). */
  base?: string;
  /** A sentence under the title. */
  intro?: LocalizedText;
  gameplay: GameplayNote[];
  characters: Record<string, CharacterChanges>;
}

/** `/naruto/updates`: the address that shows the notes again. */
export const UPDATES_SEGMENT = "updates";

export function updatesPath(dataset: string): string {
  return `/${dataset}/${UPDATES_SEGMENT}`;
}

export function isUpdatesPath(pathname: string): boolean {
  return new RegExp(`^/[^/]+/${UPDATES_SEGMENT}/?$`).test(pathname);
}

// Gameplay is the same everywhere, so it is seen once for the whole app; the
// characters belong to one universe, so each universe keeps its own mark.
const GAMEPLAY_KEY = `${PREFIX}:update-seen`;
const universeKey = (dataset: string) => `${PREFIX}:${dataset}:update-seen`;

type ReadStorage = Pick<Storage, "getItem" | "key" | "length">;

export function gameplayFor(notes: UpdateNotes, dataset: string): GameplayNote[] {
  return notes.gameplay.filter((note) => !note.universes || note.universes.includes(dataset));
}

export function charactersFor(notes: UpdateNotes, dataset: string): CharacterChanges | null {
  const changes = notes.characters[dataset];
  if (!changes) return null;
  const empty = !changes.note && changes.added.length === 0 && changes.removed.length === 0 && changes.changed.length === 0;
  return empty ? null : changes;
}

/** Has the visitor already been shown the gameplay part of these notes, in any universe? */
export function hasSeenGameplay(notes: UpdateNotes, storage: Pick<Storage, "getItem"> = localStorage): boolean {
  try {
    return storage.getItem(GAMEPLAY_KEY) === notes.id;
  } catch {
    return true;
  }
}

/**
 * Should the notes open by themselves in `dataset`? Only for someone who
 * played there before — a newcomer gets the welcome tour, and the update is
 * news only to those who knew the game without it — who hasn't seen this
 * update there yet, and only if it holds something for this universe they
 * haven't read.
 */
export function shouldShowUpdate(notes: UpdateNotes | null, dataset: string, storage: ReadStorage = localStorage): boolean {
  if (!notes) return false;
  try {
    if (!hasSeenWelcome(dataset, storage)) return false;
    if (storage.getItem(universeKey(dataset)) === notes.id) return false;
  } catch {
    return false;
  }
  if (charactersFor(notes, dataset)) return true;
  return !hasSeenGameplay(notes, storage) && gameplayFor(notes, dataset).length > 0;
}

/** Marks the notes read in `dataset`, gameplay included. */
export function markUpdateSeen(notes: UpdateNotes, dataset: string): void {
  try {
    localStorage.setItem(universeKey(dataset), notes.id);
    localStorage.setItem(GAMEPLAY_KEY, notes.id);
  } catch {
    /* ignore */
  }
}

/** The note's picture for `dataset`: its own, else none. */
export function imageFor(note: GameplayNote, dataset: string): string | undefined {
  if (!note.image) return undefined;
  return typeof note.image === "string" ? note.image : note.image[dataset];
}

/** The text in `language`, else French, else English, else whatever is there. */
export function pickText(text: LocalizedText | undefined, language: string): string {
  if (text == null) return "";
  if (typeof text === "string") return text;
  const base = language.split("-")[0];
  return text[base] ?? text.fr ?? text.en ?? Object.values(text).find(Boolean) ?? "";
}

/* ------------------------------------------------------------------------ */
/* Character diff — used by scripts/update-notes.ts                         */
/* ------------------------------------------------------------------------ */

interface RawCharacter {
  id: number;
  [key: string]: unknown;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** An empty list and a missing field say the same thing: nothing changed. */
const blank = (value: unknown) => value == null || value === "" || (Array.isArray(value) && value.length === 0);

/**
 * Every character added, removed or changed between two rosters, field by
 * field. `ignore` leaves out fields the players never see.
 */
export function diffCharacters(
  before: RawCharacter[],
  after: RawCharacter[],
  { nameKey = "name", imageKey = "image", ignore = [] as string[] } = {},
): CharacterChanges {
  const old = new Map(before.map((c) => [c.id, c]));
  const next = new Map(after.map((c) => [c.id, c]));
  const skipped = new Set(["id", ...ignore]);

  const added = after.filter((c) => !old.has(c.id)).map((c) => c.id);
  const removed = before
    .filter((c) => !next.has(c.id))
    .map((c) => ({
      id: c.id,
      name: String(c[nameKey] ?? c.id),
      ...(typeof c[imageKey] === "string" ? { image: c[imageKey] as string } : {}),
    }));

  const changed: CharacterChanges["changed"] = [];
  for (const character of after) {
    const previous = old.get(character.id);
    if (!previous) continue;
    const keys = [...new Set([...Object.keys(previous), ...Object.keys(character)])].filter((key) => !skipped.has(key));
    const fields: FieldChange[] = [];
    for (const key of keys) {
      const a = previous[key];
      const b = character[key];
      if (same(a, b) || (blank(a) && blank(b))) continue;
      fields.push({ key, before: (a ?? null) as AttributeValue, after: (b ?? null) as AttributeValue });
    }
    if (fields.length) changed.push({ id: character.id, fields });
  }

  return { added, removed, changed };
}
