import * as React from "react";

import { loadFoundCharacters, subscribeToProgress } from "@/lib/storage";

export function useFoundCharacters(datasetId: string): Set<number> {
  const [found, setFound] = React.useState(() =>
    loadFoundCharacters(datasetId),
  );

  React.useEffect(() => {
    setFound(loadFoundCharacters(datasetId));
    return subscribeToProgress(() => setFound(loadFoundCharacters(datasetId)));
  }, [datasetId]);

  return found;
}
