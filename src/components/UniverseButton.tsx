import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { LayoutGrid } from "lucide-react";

import { UniverseMark } from "@/components/UniverseArt";
import { useDatasetIndex } from "@/data/DatasetProvider";
import { PICKER_PATH } from "@/lib/universes";

/** What the picker is told about where it was opened from. */
export interface PickerState {
  /** The page it was opened over, path and query: a pick lands on the same one. */
  from: string;
}

/** The history state that opens the picker over the current page. */
export function usePickerState(): PickerState {
  const location = useLocation();
  return { from: location.pathname + location.search };
}

/**
 * The universe in the band: its sigil (and its name from `sm` up), opening
 * the universe picker. The page it was opened on rides along in the history
 * state, so a pick lands on the same screen one segment over.
 */
export function UniverseButton({ current }: { current: string }) {
  const { datasets } = useDatasetIndex();
  const state = usePickerState();
  const { t } = useTranslation();

  if (datasets.length <= 1) return null;
  const name = datasets.find((entry) => entry.id === current)?.name ?? current;
  const label = t("nav.universe", { universe: name });

  return (
    <Link
      to={PICKER_PATH}
      state={state}
      aria-label={label}
      title={label}
      className="border-input bg-card hover:bg-accent focus-visible:ring-ring/50 flex h-9 shrink-0 items-center gap-2 rounded-lg border px-2.5 text-sm font-semibold transition-colors focus-visible:ring-[3px] focus-visible:outline-none"
    >
      {/* The universe's sigil — its colour is already the whole band. */}
      <UniverseMark universe={current} className="size-3.5 shrink-0" />
      <span className="hidden max-w-36 truncate sm:inline">{name}</span>
      <LayoutGrid className="size-3.5 shrink-0 opacity-70" aria-hidden />
    </Link>
  );
}
