import * as React from "react";
import { useTranslation } from "react-i18next";
import { Eye, Lock } from "lucide-react";

import { SymbolList } from "@/components/SymbolList";
import { useDataset } from "@/data/DatasetProvider";
import type { Hint } from "@/lib/hints";
import { assetUrl, cn } from "@/lib/utils";

interface HintPanelProps {
  hints: Hint[];
  /** Wrong guesses so far — what unlocks each hint. */
  wrong: number;
}

/**
 * A picture field as a hint (an attack's icon): drawn small on a dark tile in
 * either theme, since game icons are often white line art.
 */
export function HintPicture({
  hint,
  className,
}: {
  hint: Hint;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex size-11 items-center justify-center rounded-lg bg-neutral-900 p-1 ring-1 ring-white/10",
        className,
      )}
    >
      <img
        src={assetUrl(String(hint.raw))}
        alt={hint.attribute.label}
        draggable={false}
        className="size-full object-contain"
      />
    </span>
  );
}

/**
 * Up to three hints that unlock as wrong guesses pile up. An unlocked hint
 * stays face down until tapped, so a player who wants the challenge keeps it.
 * Remount it (via `key`) when the puzzle changes.
 */
export function HintPanel({ hints, wrong }: HintPanelProps) {
  const { t } = useTranslation();
  const { localizeValue } = useDataset();
  const [shown, setShown] = React.useState<Set<string>>(() => new Set());

  if (hints.length === 0 || wrong === 0) return null;

  return (
    <ul
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${hints.length}, minmax(0, 1fr))` }}
      aria-label={t("hints.aria")}
    >
      {hints.map((hint) => {
        const key = hint.attribute.key;
        const open = wrong >= hint.unlocksAt;
        const revealed = open && shown.has(key);
        const left = hint.unlocksAt - wrong;
        return (
          <li key={key}>
            <button
              type="button"
              disabled={!open || revealed}
              onClick={() => setShown((current) => new Set(current).add(key))}
              className={cn(
                "flex h-full min-h-16 w-full flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center transition-colors",
                "focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none",
                revealed
                  ? "bg-card border-primary/50"
                  : open
                    ? "bg-primary/10 border-primary/40 hover:bg-primary/20 cursor-pointer"
                    : "bg-muted/50 text-muted-foreground border-dashed",
              )}
            >
              <span className="text-muted-foreground text-[11px] leading-tight font-semibold tracking-wide uppercase">
                {hint.attribute.label}
              </span>
              {revealed ? (
                hint.attribute.type === "image" ? (
                  <HintPicture hint={hint} />
                ) : hint.attribute.type === "symbols" ? (
                  <SymbolList
                    value={hint.raw}
                    attribute={hint.attribute}
                    localize={localizeValue}
                    className="justify-center gap-1"
                    iconClassName="size-6"
                  />
                ) : (
                  <span className="text-sm leading-tight font-semibold text-balance break-words">
                    {hint.value}
                  </span>
                )
              ) : open ? (
                <span className="text-primary inline-flex items-center gap-1 text-xs font-medium">
                  <Eye className="size-3.5" />
                  {t("hints.reveal")}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs tabular-nums">
                  <Lock className="size-3" />
                  {t("hints.in", { count: left })}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
