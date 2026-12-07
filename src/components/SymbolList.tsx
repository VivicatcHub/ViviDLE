import type { AttributeDef, AttributeValue } from "@/lib/types";
import type { ValueLocalizer } from "@/lib/compare";
import { toList, UNKNOWN } from "@/lib/compare";
import { assetUrl, cn } from "@/lib/utils";

/**
 * A `symbols` field drawn as its logos — Naruto's chakra natures — with the
 * word kept as the tooltip and the alt text. A value without a logo falls back
 * to its word, so a new entry in the data never disappears.
 */
export function SymbolList({
  value,
  attribute,
  localize,
  className,
  iconClassName = "size-7",
}: {
  value: AttributeValue;
  attribute: AttributeDef;
  localize: ValueLocalizer;
  className?: string;
  iconClassName?: string;
}) {
  const entries = toList(value);
  if (entries.length === 0) return <>{UNKNOWN}</>;
  return (
    <span className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {entries.map((entry) => {
        const label = localize(entry);
        const src = attribute.symbols?.[entry];
        return src ? (
          <img
            key={entry}
            src={assetUrl(src)}
            alt={label}
            title={label}
            draggable={false}
            className={cn("object-contain", iconClassName)}
          />
        ) : (
          <span key={entry}>{label}</span>
        );
      })}
    </span>
  );
}
