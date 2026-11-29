import { useTranslation } from "react-i18next";

import { difficultyLabel, difficultyTooltip } from "@/i18n/labels";
import { DIFFICULTIES } from "@/lib/difficulty";
import type { Difficulty } from "@/lib/types";
import { cn } from "@/lib/utils";

export function DifficultyDots({
  level,
  className,
}: {
  level: Difficulty;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <span
      className={cn("text-[10px] leading-none tracking-[0.2em]", className)}
      title={difficultyTooltip(t, level)}
    >
      <span className="sr-only">{difficultyLabel(t, level)}</span>
      <span aria-hidden>
        {"●".repeat(level)}
        <span className="opacity-25">
          {"●".repeat(DIFFICULTIES.length - level)}
        </span>
      </span>
    </span>
  );
}
