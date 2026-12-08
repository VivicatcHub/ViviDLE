import { useTranslation } from "react-i18next";

import { Card, CardContent } from "@/components/ui/card";
import type { Clue } from "@/lib/clues";
import { cn } from "@/lib/utils";

/** “…” around a clue that reads as a quote. */
export const clueText = (clue: Clue) =>
  clue.quoted ? `“${clue.text}”` : clue.text;

/**
 * A value game's clue on its card: what it is above, the clue itself big.
 * The game and the backstage page both draw it here; the words come from
 * `writeClue()` in `lib/clues.ts`.
 */
export function ValueClueCard({
  clue,
  className,
}: {
  clue: Clue;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <Card
      className={cn(
        "from-primary/12 border-primary/25 bg-gradient-to-br to-transparent py-0",
        className,
      )}
    >
      <CardContent className="flex flex-col items-center gap-2 px-5 py-7 text-center">
        <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          {clue.label ?? t("play.clue")}
        </p>
        <p className="font-display text-2xl leading-snug text-balance sm:text-3xl">
          {clueText(clue)}
        </p>
      </CardContent>
    </Card>
  );
}
