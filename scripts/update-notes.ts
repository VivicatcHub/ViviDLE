/**
 * Writes the character part of `public/data/update.json`, the notes players
 * see after an update, by comparing every universe's characters.json with an
 * earlier commit.
 *
 *   npm run update-notes                    # since the last published notes
 *   npm run update-notes -- --since <ref>   # since any commit, tag or branch
 *   npm run update-notes -- --id 2026-12-20 # name the update (default: today)
 *   npm run update-notes -- --dry-run       # print, write nothing
 *
 * The file holds one update only. A new id starts a new update: the previous
 * notes are dropped, except gameplay text written since the last commit, which
 * is taken to be this update's. Running it again under the same id keeps its
 * starting commit, the gameplay text and the notes per universe, and only
 * recomputes the character changes. A new update also deletes the previous
 * updates' pictures; put this one's in `public/data/updates/<id>/`.
 */

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { diffCharacters, type UpdateNotes } from "../src/lib/updates.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const NOTES = "public/data/update.json";
/** Pictures of the notes, one folder per update: `public/data/updates/<id>/`. */
const PICTURES = "public/data/updates";

const { values: args } = parseArgs({
  options: {
    since: { type: "string" },
    id: { type: "string" },
    "dry-run": { type: "boolean", default: false },
  },
});

const git = (...argv: string[]) => execFileSync("git", argv, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 }).trim();

function gitShow(ref: string, path: string): string | null {
  try {
    return execFileSync("git", ["show", `${ref}:${path}`], {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 1 << 28,
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
}

const readJson = <T>(path: string): T => JSON.parse(readFileSync(`${ROOT}${path}`, "utf8"));

function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const previous: UpdateNotes | null = existsSync(`${ROOT}${NOTES}`) ? readJson<UpdateNotes>(NOTES) : null;
const id = args.id ?? today();
const sameUpdate = previous?.id === id;

// Where the comparison starts.
let base: string;
if (args.since) {
  base = git("rev-parse", "--verify", `${args.since}^{commit}`);
} else if (sameUpdate && previous?.base) {
  base = previous.base;
} else {
  // The last published notes: the previous update went out with that commit.
  const last = git("log", "-1", "--format=%H", "--", NOTES);
  if (!last) {
    console.error(`No earlier ${NOTES} in git history: pass --since <commit> to say where this update starts.`);
    process.exit(1);
  }
  base = last;
}

// Text written since the last commit belongs to the update being prepared.
const editedSinceCommit = (() => {
  if (!previous) return false;
  try {
    execFileSync("git", ["ls-files", "--error-unmatch", NOTES], { cwd: ROOT, stdio: "ignore" });
  } catch {
    return true; // untracked
  }
  try {
    execFileSync("git", ["diff", "--quiet", "HEAD", "--", NOTES], { cwd: ROOT });
    return false;
  } catch {
    return true;
  }
})();
const keepText = sameUpdate || editedSinceCommit;

const index = readJson<{ datasets: { id: string; name: string }[] }>("public/data/index.json");
const characters: UpdateNotes["characters"] = {};

console.log(`Update ${id} — characters since ${git("log", "-1", "--format=%h %ad %s", "--date=short", base)}\n`);

for (const { id: universe, name } of index.datasets) {
  const path = `public/data/${universe}/characters.json`;
  const config = readJson<{ nameKey?: string; imageKey?: string }>(`public/data/${universe}/config.json`);
  const after = readJson<{ id: number }[]>(path);
  const old = gitShow(base, path);
  const before = old ? (JSON.parse(old) as { id: number }[]) : [];

  // A universe new since the base: its whole roster is the news, not a list of
  // a thousand "joined" characters; the gameplay notes announce it.
  const changes = old
    ? diffCharacters(before, after, { nameKey: config.nameKey, imageKey: config.imageKey })
    : { added: [], removed: [], changed: [] };
  const note = keepText ? previous?.characters?.[universe]?.note : undefined;
  if (note) changes.note = note;
  characters[universe] = changes;

  const fields = new Map<string, number>();
  for (const { fields: list } of changes.changed) for (const { key } of list) fields.set(key, (fields.get(key) ?? 0) + 1);
  console.log(
    (old ? "" : "(new universe) ") +
    `${name}: +${changes.added.length} added, −${changes.removed.length} removed, ${changes.changed.length} changed` +
      (fields.size ? ` (${[...fields].map(([key, count]) => `${key} ×${count}`).join(", ")})` : ""),
  );
}

const notes: UpdateNotes = {
  id,
  date: id.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? today(),
  base,
  ...(keepText && previous?.intro ? { intro: previous.intro } : {}),
  gameplay: keepText ? (previous?.gameplay ?? []) : [],
  characters,
};

console.log(
  `\nGameplay: ${notes.gameplay.length} note(s) ${keepText ? "kept" : "— new update, the previous ones are dropped"}.`,
);
if (!notes.gameplay.length) console.log(`Write this update's gameplay notes in ${NOTES} ("gameplay": [{ "title", "body", "image"? }]).`);

if (args["dry-run"]) {
  console.log("\n--dry-run: nothing written.");
} else {
  writeFileSync(`${ROOT}${NOTES}`, `${JSON.stringify(notes, null, 2)}\n`);
  console.log(`\nWrote ${NOTES}.`);
  // Only the latest update is kept: older pictures go with older notes.
  if (existsSync(`${ROOT}${PICTURES}`)) {
    for (const folder of readdirSync(`${ROOT}${PICTURES}`)) {
      if (folder === id) continue;
      rmSync(`${ROOT}${PICTURES}/${folder}`, { recursive: true, force: true });
      console.log(`Deleted ${PICTURES}/${folder}/ (previous update's pictures).`);
    }
  }
}
