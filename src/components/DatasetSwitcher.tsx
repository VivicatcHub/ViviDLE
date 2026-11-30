import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";

import { UniverseMark } from "@/components/UniverseArt";
import { useDatasetIndex } from "@/data/DatasetProvider";

/**
 * Switching universes is a navigation: the same screen, one path segment over.
 * `/naruto/game/zoomed` → `/onepiece/game/zoomed`.
 */
export function DatasetSwitcher({ current }: { current: string }) {
  const { datasets } = useDatasetIndex();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();

  if (datasets.length <= 1) return null;

  const swap = (id: string) => {
    const rest = location.pathname.split("/").slice(2).join("/");
    // A character id only means something in the universe it came from.
    const params = new URLSearchParams(location.search);
    params.delete("character");
    const query = params.toString();
    navigate(`/${id}/${rest}${query ? `?${query}` : ""}`);
  };

  return (
    <label className="relative">
      {/* The universe's sigil — its colour is already the whole band. */}
      <UniverseMark
        universe={current}
        className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2"
      />
      <span className="sr-only">{t("nav.universe")}</span>
      <select
        value={current}
        onChange={(event) => swap(event.target.value)}
        className="border-input bg-card focus-visible:ring-ring/50 h-9 w-9 appearance-none rounded-lg border py-0 pl-8 text-sm font-semibold text-transparent focus-visible:ring-[3px] focus-visible:outline-none sm:w-auto sm:pr-3 sm:text-current"
      >
        {datasets.map((dataset) => (
          <option
            key={dataset.id}
            value={dataset.id}
            className="text-foreground bg-card"
          >
            {dataset.name}
          </option>
        ))}
      </select>
    </label>
  );
}
