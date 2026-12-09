import * as React from "react";
import { useTranslation } from "react-i18next";

import i18n from "@/i18n";
import {
  localizeConfig,
  messagesUrl,
  valueLocalizer,
  type DatasetMessages,
} from "@/i18n/dataset";
import type {
  AttributeDef,
  Character,
  Dataset,
  DatasetConfig,
} from "@/lib/types";
import { localizeNames } from "@/lib/names";
import { loadPreferredDataset, savePreferredDataset } from "@/lib/storage";
import { markVisited } from "@/lib/universes";

export interface DatasetSummary {
  id: string;
  name: string;
  color?: string;
  /**
   * Characters per level, for the universe picker — so it doesn't fetch every
   * roster for a number. `test/datasets.test.ts` keeps it honest.
   */
  counts?: { easy: number; hard: number };
}

interface DatasetIndexValue {
  datasets: DatasetSummary[];
  defaultId: string | null;
  loading: boolean;
  error: string | null;
}

interface DatasetContextValue {
  dataset: Dataset | null;
  datasetId: string;
  loading: boolean;
  error: string | null;
}

const DatasetIndexContext = React.createContext<DatasetIndexValue | null>(null);
const DatasetContext = React.createContext<DatasetContextValue | null>(null);

const BASE = `${import.meta.env.BASE_URL}data`;

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} → HTTP ${response.status}`);
  return (await response.json()) as T;
}

function indexAttributes(
  attributes: AttributeDef[],
): Record<string, AttributeDef> {
  return Object.fromEntries(
    attributes.map((attribute) => [attribute.key, attribute]),
  );
}

export function DatasetIndexProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [datasets, setDatasets] = React.useState<DatasetSummary[]>([]);
  const [defaultId, setDefaultId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetchJson<{ datasets: DatasetSummary[]; default?: string }>(
      `${BASE}/index.json`,
    )
      .then((index) => {
        if (cancelled) return;
        setDatasets(index.datasets);
        setDefaultId(index.default ?? index.datasets[0]?.id ?? null);
        setLoading(false);
      })
      .catch((cause: Error) => {
        if (cancelled) return;
        setError(i18n.t("errors.index", { message: cause.message }));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = React.useMemo<DatasetIndexValue>(
    () => ({ datasets, defaultId, loading, error }),
    [datasets, defaultId, loading, error],
  );

  return (
    <DatasetIndexContext.Provider value={value}>
      {children}
    </DatasetIndexContext.Provider>
  );
}

export function useDatasetIndex(): DatasetIndexValue {
  const context = React.useContext(DatasetIndexContext);
  if (!context)
    throw new Error(
      "useDatasetIndex must be used inside <DatasetIndexProvider>",
    );
  return context;
}

export function useFallbackDatasetId(): string | null {
  const { datasets, defaultId } = useDatasetIndex();
  const preferred = loadPreferredDataset();
  return datasets.some((dataset) => dataset.id === preferred)
    ? preferred
    : defaultId;
}

type LoadState =
  | { id: string; language: string; status: "loading" }
  | { id: string; language: string; status: "ready"; dataset: Dataset }
  | { id: string; language: string; status: "error"; message: string };

export function DatasetProvider({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  const { i18n: instance } = useTranslation();
  const language = instance.language;
  const [state, setState] = React.useState<LoadState>({
    id,
    language,
    status: "loading",
  });

  React.useEffect(() => {
    let cancelled = false;
    setState({ id, language, status: "loading" });

    Promise.all([
      fetchJson<DatasetConfig>(`${BASE}/${id}/config.json`),
      fetchJson<Character[]>(`${BASE}/${id}/characters.json`),
    ])
      .then(async ([config, characters]) => {
        const url = messagesUrl(BASE, config, language);
        const messages = url
          ? await fetchJson<DatasetMessages>(url).catch(() => null)
          : null;
        if (cancelled) return;
        const sorted = [...characters].sort((a, b) => a.id - b.id);
        // Bulbizarre in French, Bulbasaur in English, for a universe with `names`.
        const named = localizeNames(sorted, config, language);
        const localized = localizeConfig(config, messages, language);
        setState({
          id,
          language,
          status: "ready",
          dataset: {
            config: localized,
            characters: named,
            attributeMap: indexAttributes(localized.attributes),
            localizeValue: valueLocalizer(messages),
          },
        });
      })
      .catch((cause: Error) => {
        if (cancelled) return;
        setState({
          id,
          language,
          status: "error",
          message: i18n.t("errors.dataset", { id, message: cause.message }),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [id, language]);

  React.useEffect(() => {
    savePreferredDataset(id);
    // No more "New" on its card in the universe picker.
    markVisited(id);
  }, [id]);

  const value = React.useMemo<DatasetContextValue>(() => {
    const current: LoadState =
      state.id === id && state.language === language
        ? state
        : { id, language, status: "loading" };
    return {
      dataset: current.status === "ready" ? current.dataset : null,
      datasetId: id,
      loading: current.status === "loading",
      error: current.status === "error" ? current.message : null,
    };
  }, [state, id, language]);

  return (
    <DatasetContext.Provider value={value}>{children}</DatasetContext.Provider>
  );
}

export function useDatasetContext(): DatasetContextValue {
  const context = React.useContext(DatasetContext);
  if (!context)
    throw new Error("useDatasetContext must be used inside <DatasetProvider>");
  return context;
}

/** The loaded universe, or `null`: still loading, or outside any universe. Never throws. */
export function useMaybeDataset(): Dataset | null {
  return React.useContext(DatasetContext)?.dataset ?? null;
}

export function useDataset(): Dataset {
  const { dataset } = useDatasetContext();
  if (!dataset)
    throw new Error("useDataset used before the dataset finished loading");
  return dataset;
}

export function useDatasetId(): string {
  return useDatasetContext().datasetId;
}
