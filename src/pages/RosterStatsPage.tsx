import { useTranslation } from "react-i18next";
import { ArrowLeft, Library } from "lucide-react";
import { Link } from "react-router-dom";

import { RosterInsights } from "@/components/RosterInsights";
import { Button } from "@/components/ui/button";
import { VivreCardGate } from "@/components/VivreCardGate";
import { useDataset, useDatasetId } from "@/data/DatasetProvider";
import { cardWords } from "@/i18n/labels";

/**
 * What the puzzles draw from — the cast's own numbers, not the player's. It
 * hangs off the Vivre Card, and is locked with it.
 */
export function RosterStatsPage() {
  return (
    <VivreCardGate>
      <RosterStats />
    </VivreCardGate>
  );
}

function RosterStats() {
  const { t } = useTranslation();
  const dataset = useDataset();
  const datasetId = useDatasetId();

  return (
    <div className="flex flex-col gap-6">
      <Button asChild variant="ghost" size="sm" className="self-start">
        <Link to={`/${datasetId}/vivre-card`}>
          <ArrowLeft className="size-4" />
          {t("vivreCard.back", cardWords(t, dataset.config))}
        </Link>
      </Button>

      <header className="flex items-start gap-3">
        <div className="bg-primary/15 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
          <Library className="size-5" />
        </div>
        <div>
          <h1 className="font-display text-xl leading-tight sm:text-2xl">
            {t("stats.roster", { universe: dataset.config.name })}
          </h1>
          <p className="text-muted-foreground mt-0.5 text-sm">
            {t("stats.rosterCaption")}
          </p>
        </div>
      </header>

      <RosterInsights
        characters={dataset.characters}
        config={dataset.config}
        localizeValue={dataset.localizeValue}
      />
    </div>
  );
}
