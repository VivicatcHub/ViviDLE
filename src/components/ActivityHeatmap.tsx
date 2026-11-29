import * as React from "react";
import { useTranslation } from "react-i18next";

import { formatDayNumber, weekdayForDayNumber } from "@/lib/daily";
import type { DayActivity } from "@/lib/stats";
import { cn } from "@/lib/utils";

/** One hue, more-is-darker: the only thing a cell's shade says is "how many". */
const STEPS = [
  "bg-muted/50",
  "bg-primary/25",
  "bg-primary/45",
  "bg-primary/70",
  "bg-primary",
];

/** Twelve puzzles a day are possible (four games × three levels). */
function step(finished: number): number {
  if (finished <= 0) return 0;
  if (finished <= 1) return 1;
  if (finished <= 3) return 2;
  if (finished <= 6) return 3;
  return 4;
}

/** Rows run Sunday → Saturday; only every other one is labelled, for room. */
const WEEKDAY_KEYS = ["", "heatmap.mon", "", "heatmap.wed", "", "heatmap.fri", ""] as const;

interface ActivityHeatmapProps {
  days: Map<number, DayActivity>;
  today: number;
  weeks?: number;
}

/**
 * Every day of the last few months, one cell each, weeks running left to right
 * and weekdays top to bottom — so a habit shows up as a horizontal band and a
 * quiet fortnight as a gap.
 */
export function ActivityHeatmap({
  days,
  today,
  weeks = 26,
}: ActivityHeatmapProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const columns = React.useMemo(() => {
    // The last column is the week today sits in, so today is always on screen.
    const start = today - weekdayForDayNumber(today) - (weeks - 1) * 7;
    return Array.from({ length: weeks }, (_, week) =>
      Array.from({ length: 7 }, (_, weekday) => start + week * 7 + weekday),
    );
  }, [today, weeks]);

  const monthLabel = (column: number): string => {
    const month = (day: number) => formatDayNumber(day, { month: "short" }, locale);
    const current = month(columns[column][0]);
    // Label a column only where the month it starts in changes.
    return column === 0 || current !== month(columns[column - 1][0])
      ? current
      : "";
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="scrollbar-thin -mx-1 overflow-x-auto px-1 pb-1">
        <div className="flex w-fit gap-1">
          <div className="mt-[18px] flex flex-col gap-[3px]">
            {WEEKDAY_KEYS.map((key, index) => (
              <span
                key={index}
                className="text-muted-foreground flex h-3 w-6 items-center text-[9px] leading-none"
              >
                {key && t(key)}
              </span>
            ))}
          </div>

          <div className="flex gap-[3px]">
            {columns.map((column, index) => (
              <div key={index} className="flex flex-col gap-[3px]">
                <span className="text-muted-foreground h-[15px] text-[9px] leading-none whitespace-nowrap">
                  {monthLabel(index)}
                </span>
                {column.map((day) => {
                  // Days after today exist in the grid but are not history yet.
                  if (day > today)
                    return <span key={day} className="size-3" aria-hidden />;
                  const activity = days.get(day);
                  const finished = activity?.finished ?? 0;
                  return (
                    <span
                      key={day}
                      title={t(
                        finished === 0 ? "heatmap.nothing" : "heatmap.played",
                        {
                          date: formatDayNumber(day, undefined, locale),
                          finished,
                          won: activity?.won ?? 0,
                        },
                      )}
                      className={cn(
                        "size-3 rounded-[3px] transition-transform hover:scale-125",
                        STEPS[step(finished)],
                        day === today && "ring-primary/60 ring-2",
                      )}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="text-muted-foreground flex items-center gap-1.5 self-end text-[10px]">
        <span>{t("heatmap.less")}</span>
        {STEPS.map((className) => (
          <span
            key={className}
            className={cn("size-3 rounded-[3px]", className)}
          />
        ))}
        <span>{t("heatmap.more")}</span>
      </div>
    </div>
  );
}
