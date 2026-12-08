import * as React from "react";
import { useTranslation } from "react-i18next";

import { Clamp } from "@/components/Clamp";
import { difficultyLabel } from "@/i18n/labels";
import type { ValueLocalizer } from "@/lib/compare";
import {
  DIFFICULTIES,
  difficultyCounts,
  universeLevels,
} from "@/lib/difficulty";
import { rosterInsights } from "@/lib/stats";
import type { Character, DatasetConfig } from "@/lib/types";
import { cn } from "@/lib/utils";

const LEVEL_SHADES = ["bg-primary/35", "bg-primary/65", "bg-primary"];

interface RosterInsightsProps {
  characters: Character[];
  config: DatasetConfig;
  localizeValue: ValueLocalizer;
}

export function RosterInsights({
  characters,
  config,
  localizeValue,
}: RosterInsightsProps) {
  const { t, i18n } = useTranslation();
  const counts = React.useMemo(
    () => difficultyCounts(characters),
    [characters],
  );
  const insights = React.useMemo(
    () => rosterInsights(characters, config),
    [characters, config],
  );
  const total = characters.length;
  const levels = universeLevels(config);
  const shown = DIFFICULTIES.filter((entry) => levels.includes(entry.level));

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-card flex flex-col gap-3 rounded-xl border p-4 shadow-sm">
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-semibold">{total}</span>
          <span className="text-muted-foreground text-sm">
            {shown.length > 1
              ? t("roster.across", { count: shown.length })
              : t("roster.single")}
          </span>
        </div>

        {/* By each character's own rating — with `hardIncludesEasy` too, so
            the parts add up to the whole cast. One level: nothing to split. */}
        {shown.length > 1 && (
          <>
            <div className="flex h-3 gap-[2px] overflow-hidden">
              {shown.map((level, index) => (
                <span
                  key={level.slug}
                  title={t("roster.levelCount", {
                    label: difficultyLabel(t, level.level),
                    count: counts[level.level],
                  })}
                  className={cn("rounded-[4px]", LEVEL_SHADES[index])}
                  style={{
                    width: `${total > 0 ? (counts[level.level] / total) * 100 : 0}%`,
                  }}
                />
              ))}
            </div>

            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {shown.map((level, index) => (
                <li
                  key={level.slug}
                  className="text-muted-foreground flex items-center gap-1.5 text-xs"
                >
                  <span
                    className={cn(
                      "size-2.5 rounded-[3px]",
                      LEVEL_SHADES[index],
                    )}
                    aria-hidden
                  />
                  {difficultyLabel(t, level.level)}
                  <span className="text-foreground font-medium tabular-nums">
                    {counts[level.level]}
                  </span>
                  <span className="tabular-nums">
                    (
                    {total > 0
                      ? Math.round((counts[level.level] / total) * 100)
                      : 0}
                    %)
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <ul className="grid gap-3 sm:grid-cols-2">
        {insights.map((insight) => {
          const coverage = total > 0 ? insight.filled / total : 0;
          return (
            <li
              key={insight.attribute.key}
              className="bg-card flex flex-col gap-2.5 rounded-xl border p-3.5 shadow-sm"
            >
              <div className="flex items-baseline gap-2">
                <h3 className="text-sm font-semibold">
                  {insight.attribute.icon && (
                    <span className="mr-1" aria-hidden>
                      {insight.attribute.icon}
                    </span>
                  )}
                  {insight.attribute.label}
                </h3>
                <span className="text-muted-foreground ml-auto text-[11px] tabular-nums">
                  {t("roster.distinct", { count: insight.distinct })}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="bg-primary/15 h-1.5 flex-1 overflow-hidden rounded-[4px]">
                  <span
                    className="bg-primary block h-full rounded-[4px]"
                    style={{ width: `${coverage * 100}%` }}
                  />
                </span>
                <span className="text-muted-foreground text-[11px] tabular-nums">
                  {t("roster.filled", { percent: Math.round(coverage * 100) })}
                </span>
              </div>

              {insight.numeric && (
                <p className="text-muted-foreground text-xs tabular-nums">
                  {t("roster.min")}{" "}
                  <span className="text-foreground">{insight.numeric.min}</span>
                  {` · ${t("roster.median")} `}
                  <span className="text-foreground">
                    {insight.numeric.median}
                  </span>
                  {` · ${t("roster.mean")} `}
                  <span className="text-foreground">
                    {/* French wants "12,4", not "12.4". */}
                    {insight.numeric.mean.toLocaleString(i18n.language, {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                  </span>
                  {` · ${t("roster.max")} `}
                  <span className="text-foreground">{insight.numeric.max}</span>
                </p>
              )}

              {insight.top.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {insight.top.slice(0, 4).map((entry) => (
                    <li key={entry.value} className="flex items-center gap-2">
                      <Clamp className="text-muted-foreground w-24 shrink-0 text-xs sm:w-28">
                        {localizeValue(entry.value)}
                      </Clamp>
                      <span className="bg-muted/60 h-2 flex-1 overflow-hidden rounded-[4px]">
                        <span
                          className="bg-primary/45 block h-full rounded-[4px]"
                          style={{
                            width: `${(entry.count / insight.top[0].count) * 100}%`,
                          }}
                        />
                      </span>
                      <span className="text-muted-foreground w-6 shrink-0 text-right text-xs tabular-nums">
                        {entry.count}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
