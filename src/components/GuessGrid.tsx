import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronUp } from "lucide-react";

import { CharacterAvatar } from "@/components/CharacterAvatar";
import { Clamp } from "@/components/Clamp";
import type { CellResult } from "@/lib/compare";
import { characterName } from "@/lib/search";
import type { AttributeDef, Character, DatasetConfig } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface GuessRow {
  character: Character;
  results: CellResult[];
  note?: string;
}

interface GuessGridProps {
  attributes: AttributeDef[];
  rows: GuessRow[];
  config: DatasetConfig;
}

const stateClasses: Record<CellResult["state"], string> = {
  correct: "bg-correct text-feedback-foreground",
  partial: "bg-partial text-feedback-foreground",
  wrong: "bg-wrong text-feedback-foreground",
};

function Cell({
  attribute,
  result,
  character,
  config,
  delay,
}: {
  attribute: AttributeDef;
  result: CellResult;
  character: Character;
  config: DatasetConfig;
  delay: number;
}) {
  const { t } = useTranslation();
  const key =
    result.hint === "higher"
      ? "play.cellHigher"
      : result.hint === "lower"
        ? "play.cellLower"
        : "play.cell";
  const label = t(key, { attribute: attribute.label, value: result.display });

  if (attribute.type === "image") {
    return (
      <div
        className="animate-cell-reveal bg-card flex size-full items-center justify-center overflow-hidden rounded-lg border"
        style={{ animationDelay: `${delay}ms` }}
        title={characterName(character, config)}
      >
        <CharacterAvatar
          src={character[attribute.key] as string}
          name={characterName(character, config)}
          className="size-full rounded-none"
        />
      </div>
    );
  }

  if (attribute.type === "symbols") {
    const allSymbols = character[attribute.key] as string[];
    return (
      <div
        title={label}
        aria-label={label}
        style={{ animationDelay: `${delay}ms` }}
        className={cn(
          "animate-cell-reveal relative flex size-full flex-wrap items-center justify-center gap-0.5 rounded-lg p-1 text-center",
          "text-[10px] leading-tight font-semibold [font-stretch:86%] sm:text-xs",
          stateClasses[result.state],
        )}
      >
        {allSymbols.length > 0 ? (
          allSymbols.map((symbol) => (
            <img
              src={attribute.symbols ? attribute.symbols[symbol] : "test"}
              alt={symbol}
              loading="lazy"
              draggable={false}
              className="w-5 h-5"
            ></img>
          ))
        ) : (
          <span className="line-clamp-3 w-full break-words hyphens-auto">
            —
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      aria-label={label}
      style={{ animationDelay: `${delay}ms` }}
      className={cn(
        "animate-cell-reveal relative flex size-full flex-col items-center justify-center gap-0.5 rounded-lg p-1 text-center",
        "text-[10px] leading-tight font-semibold [font-stretch:86%] sm:text-xs",
        stateClasses[result.state],
      )}
    >
      <Clamp lines={3} className="w-full break-words hyphens-auto">
        {result.display}
      </Clamp>
      {result.hint === "higher" && (
        <ChevronUp className="size-4 shrink-0 opacity-90" />
      )}
      {result.hint === "lower" && (
        <ChevronDown className="size-4 shrink-0 opacity-90" />
      )}
    </div>
  );
}

export function GuessGrid({ attributes, rows, config }: GuessGridProps) {
  if (rows.length === 0) return null;

  const template = `repeat(${attributes.length}, minmax(0, 1fr))`;

  return (
    <div className="scrollbar-thin -mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      <div className="min-w-[40rem] sm:min-w-full">
        <div
          className="text-muted-foreground mb-1.5 grid items-end gap-1.5 text-[10px] leading-tight font-semibold tracking-wide uppercase [font-stretch:88%] sm:text-xs"
          style={{ gridTemplateColumns: template }}
        >
          {attributes.map((attribute) => (
            <Clamp
              key={attribute.key}
              lines={2}
              className="px-0.5 text-center break-words hyphens-auto"
            >
              {attribute.label}
            </Clamp>
          ))}
        </div>

        <div className="flex flex-col gap-1.5">
          {rows.map((row, rowIndex) => (
            <div
              key={`${row.character.id}-${rowIndex}`}
              className="flex flex-col gap-1"
            >
              {row.note && (
                <span className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase sm:text-xs">
                  {row.note}
                </span>
              )}
              <div
                className="grid h-[4.5rem] gap-1.5 sm:h-20"
                style={{ gridTemplateColumns: template }}
              >
                {attributes.map((attribute, columnIndex) => (
                  <Cell
                    key={attribute.key}
                    attribute={attribute}
                    result={row.results[columnIndex]}
                    character={row.character}
                    config={config}
                    delay={rowIndex === 0 ? columnIndex * 110 : 0}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
