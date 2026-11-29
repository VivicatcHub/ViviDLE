import { useTranslation } from "react-i18next";

import type { Bucket } from "@/lib/stats";
import { cn } from "@/lib/utils";

interface GuessDistributionProps {
  buckets: Bucket[];
  losses: number;
  highlight?: number;
}

export function GuessDistribution({
  buckets,
  losses,
  highlight,
}: GuessDistributionProps) {
  const { t } = useTranslation();
  const peak = Math.max(losses, ...buckets.map((bucket) => bucket.count));

  if (peak === 0) {
    return (
      <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
        {t("stats.distributionEmpty")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      {buckets.map((bucket) => (
        <Row
          key={bucket.guesses}
          label={String(bucket.guesses)}
          title={t("stats.solvedIn", {
            count: bucket.guesses,
            solved: bucket.count,
          })}
          count={bucket.count}
          peak={peak}
          className={
            bucket.guesses === highlight ? "bg-primary" : "bg-primary/45"
          }
        />
      ))}
      {losses > 0 && (
        <Row
          label="✕"
          title={t("stats.givenUpCount", { count: losses })}
          count={losses}
          peak={peak}
          className="bg-wrong/70"
          muted
        />
      )}
    </div>
  );
}

function Row({
  label,
  title,
  count,
  peak,
  className,
  muted,
}: {
  label: string;
  title: string;
  count: number;
  peak: number;
  className: string;
  muted?: boolean;
}) {
  return (
    <div className="group flex items-center gap-2" title={title}>
      <span
        className={cn(
          "w-4 shrink-0 text-right text-xs font-medium tabular-nums",
          muted ? "text-muted-foreground" : "",
        )}
      >
        {label}
      </span>
      <span className="bg-muted/60 h-3 flex-1 overflow-hidden rounded-[4px]">
        <span
          className={cn(
            "block h-full rounded-[4px] transition-[width] duration-500",
            className,
          )}
          style={{
            width: `${Math.max(count > 0 ? 2 : 0, (count / peak) * 100)}%`,
          }}
        />
      </span>
      <span className="text-muted-foreground w-8 shrink-0 text-xs tabular-nums">
        {count > 0 ? count : ""}
      </span>
    </div>
  );
}
