import * as React from "react";

import { markUpdateSeen, type UpdateNotes } from "@/lib/updates";

let pending: Promise<UpdateNotes | null> | null = null;

/**
 * `public/data/update.json`, fetched once per visit. No file, or a broken one,
 * means no notes: the game goes on without them.
 */
export function fetchUpdateNotes(): Promise<UpdateNotes | null> {
  pending ??= fetch(`${import.meta.env.BASE_URL}data/update.json`, {
    cache: "no-cache",
  })
    .then((response) => (response.ok ? response.json() : null))
    .then((notes: UpdateNotes | null) =>
      notes && typeof notes.id === "string" && Array.isArray(notes.gameplay)
        ? { ...notes, characters: notes.characters ?? {} }
        : null,
    )
    .catch(() => null);
  return pending;
}

/** `undefined` while loading, then the notes or `null`. */
export function useUpdateNotes(): UpdateNotes | null | undefined {
  const [notes, setNotes] = React.useState<UpdateNotes | null | undefined>(
    undefined,
  );
  React.useEffect(() => {
    let cancelled = false;
    fetchUpdateNotes().then((value) => {
      if (!cancelled) setNotes(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return notes;
}

/**
 * A newcomer who just went through the welcome tour knows the game as it is
 * now: today's notes would be news about nothing.
 */
export function markCurrentUpdateSeen(dataset: string): void {
  void fetchUpdateNotes().then((notes) => {
    if (notes) markUpdateSeen(notes, dataset);
  });
}
