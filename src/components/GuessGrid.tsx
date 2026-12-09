import * as React from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, ChevronUp, Minus, X } from "lucide-react";

import { CharacterAvatar } from "@/components/CharacterAvatar";
import { Clamp } from "@/components/Clamp";
import { SymbolList } from "@/components/SymbolList";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDataset } from "@/data/DatasetProvider";
import { formatValue, toList, type CellResult } from "@/lib/compare";
import {
  explainCell,
  summarizeColumn,
  timeline,
  type ColumnSummary,
  type Explanation,
  type Possibility,
} from "@/lib/explain";
import { characterName } from "@/lib/search";
import { SURPRISE_COLUMN } from "@/lib/surprise";
import type {
  AttributeDef,
  AttributeValue,
  Character,
  DatasetConfig,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export interface GuessRow {
  character: Character;
  results: CellResult[];
  note?: string;
  /** The field this row's Surprise cell compares, when the grid has one. */
  surprise?: AttributeDef | null;
}

interface GuessGridProps {
  attributes: AttributeDef[];
  rows: GuessRow[];
  config: DatasetConfig;
  /** Today's answer: the timeline pop-up places it between the guesses. */
  answer: Character;
  /** Hard: a cell's pop-up also adds up what every row says in its column. */
  cumulative?: boolean;
}

const stateClasses: Record<CellResult["state"], string> = {
  correct: "bg-correct text-feedback-foreground",
  partial: "bg-partial text-feedback-foreground",
  wrong: "bg-wrong text-feedback-foreground",
};

interface Selected {
  row: number;
  column: number;
}

function Cell({
  attribute,
  result,
  character,
  config,
  delay,
  onOpen,
}: {
  attribute: AttributeDef;
  result: CellResult;
  character: Character;
  config: DatasetConfig;
  delay: number;
  onOpen?: () => void;
}) {
  const { t } = useTranslation();
  const { localizeValue: localize } = useDataset();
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

  const classes = cn(
    "animate-cell-reveal relative flex size-full items-center justify-center rounded-lg p-1 text-center",
    "text-[10px] leading-tight font-semibold [font-stretch:86%] sm:text-xs",
    onOpen &&
      "focus-visible:ring-ring cursor-pointer transition-[filter] hover:brightness-110 focus-visible:ring-[3px] focus-visible:outline-none",
    stateClasses[result.state],
  );
  const Element = onOpen ? "button" : "div";
  const common = {
    "aria-label": onOpen ? t("explain.open", { cell: label }) : label,
    style: { animationDelay: `${delay}ms` },
    ...(onOpen && { type: "button" as const, onClick: onOpen }),
  };

  if (attribute.type === "symbols") {
    // A lone logo (a weapon, a region, one type) fills the cell; several
    // share it, smaller as they get more.
    const count = toList(character[attribute.key]).length;
    return (
      <Element {...common} title={label} className={classes}>
        <SymbolList
          value={character[attribute.key]}
          attribute={attribute}
          localize={localize}
          className={cn(
            "justify-center gap-0.5",
            // Out of the flow, so the picture never stretches the row.
            count === 1 && "absolute inset-2 flex-nowrap sm:inset-2.5",
          )}
          iconClassName={
            count === 1
              ? "size-full min-h-0 min-w-0"
              : count === 2
                ? "size-6 sm:size-8"
                : "size-5"
          }
        />
      </Element>
    );
  }

  return (
    <Element {...common} className={cn(classes, "flex-col gap-0.5")}>
      {/* A tap opens the pop-up, which shows the whole value anyway. */}
      <Clamp
        lines={3}
        tap={!onOpen}
        className="w-full break-words hyphens-auto"
      >
        {result.display}
      </Clamp>
      {result.hint === "higher" && (
        <ChevronUp className="size-4 shrink-0 opacity-90" />
      )}
      {result.hint === "lower" && (
        <ChevronDown className="size-4 shrink-0 opacity-90" />
      )}
    </Element>
  );
}

export function GuessGrid({
  attributes,
  rows,
  config,
  answer,
  cumulative = false,
}: GuessGridProps) {
  const [selected, setSelected] = React.useState<Selected | null>(null);
  if (rows.length === 0) return null;

  const template = `repeat(${attributes.length}, minmax(0, 1fr))`;

  // The photo and the name speak for themselves; a Surprise cell whose row
  // had no field to draw has nothing to explain.
  const opens = (attribute: AttributeDef, row: GuessRow) =>
    attribute.type !== "image" &&
    attribute.key !== config.nameKey &&
    (attribute.key !== SURPRISE_COLUMN || !!row.surprise);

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
                    onOpen={
                      opens(attribute, row)
                        ? () =>
                            setSelected({ row: rowIndex, column: columnIndex })
                        : undefined
                    }
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <CellDialog
        selected={selected}
        onClose={() => setSelected(null)}
        attributes={attributes}
        rows={rows}
        config={config}
        answer={answer}
        cumulative={cumulative}
      />
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* The pop-up                                                               */
/* ------------------------------------------------------------------------ */

function CellDialog({
  selected,
  onClose,
  attributes,
  rows,
  config,
  answer,
  cumulative,
}: {
  selected: Selected | null;
  onClose: () => void;
  attributes: AttributeDef[];
  rows: GuessRow[];
  config: DatasetConfig;
  answer: Character;
  cumulative: boolean;
}) {
  // Kept while the dialog animates out, so it doesn't empty as it closes.
  const [shown, setShown] = React.useState<Selected | null>(selected);
  if (selected && selected !== shown) setShown(selected);
  const current = selected ?? shown;

  const row = current ? rows[current.row] : undefined;
  const column = current ? attributes[current.column] : undefined;

  return (
    <Dialog open={!!selected} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        {row && column && (
          <CellExplanation
            row={row}
            column={column}
            result={row.results[current!.column]}
            columnIndex={current!.column}
            rows={rows}
            config={config}
            answer={answer}
            cumulative={cumulative}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CellExplanation({
  row,
  column,
  result,
  columnIndex,
  rows,
  config,
  answer,
  cumulative,
}: {
  row: GuessRow;
  column: AttributeDef;
  result: CellResult;
  columnIndex: number;
  rows: GuessRow[];
  config: DatasetConfig;
  answer: Character;
  cumulative: boolean;
}) {
  const { t } = useTranslation();
  const { localizeValue } = useDataset();
  const surprise = column.key === SURPRISE_COLUMN;
  // The Surprise cell is explained with the field it drew, never named.
  const attribute = surprise ? row.surprise! : column;
  const guess = row.character[attribute.key];
  const name = characterName(row.character, config);

  const line = timelineFor(attribute, surprise, rows, answer);

  // Hard: the whole column at once — for a Surprise cell, only the rows that
  // drew the same field.
  const summary =
    cumulative && !line && result.state !== "correct"
      ? summarizeColumn(
          attribute,
          rows
            .filter((r) => !surprise || r.surprise?.key === attribute.key)
            .map((r) => ({
              value: r.character[attribute.key],
              result: r.results[columnIndex],
            })),
        )
      : null;

  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-display text-xl">
          {surprise ? t("play.surprise") : attribute.label}
        </DialogTitle>
        <DialogDescription>
          {line ? t("explain.timelineHelp") : t("explain.guess", { name })}
        </DialogDescription>
      </DialogHeader>

      {line ? (
        <TimelineView line={line} />
      ) : (
        <>
          <div
            className={cn(
              "flex items-center justify-center gap-2 rounded-xl p-4 text-center text-base font-semibold",
              stateClasses[result.state],
            )}
          >
            <ValueView
              value={guess}
              attribute={attribute}
              fallback={result.display}
            />
            {result.hint === "higher" && (
              <ChevronUp className="size-5 shrink-0" />
            )}
            {result.hint === "lower" && (
              <ChevronDown className="size-5 shrink-0" />
            )}
          </div>
          {/* On Hard an orange cell's own list of choices is noise next to
              what all the rows allow together: only the latter is shown. */}
          {!(summary && result.state === "partial") && (
            <section className="flex flex-col gap-2">
              <h3 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                {t("explain.translation")}
              </h3>
              <ExplanationView
                explanation={explainCell(attribute, guess, result)}
                attribute={attribute}
                display={result.display}
                localize={localizeValue}
              />
            </section>
          )}
          {summary && (
            <section className="bg-muted/40 flex flex-col gap-2 rounded-xl border p-3">
              <h3 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                {t("explain.allRows")}
              </h3>
              <SummaryView
                summary={summary}
                attribute={attribute}
                localize={localizeValue}
              />
            </section>
          )}
        </>
      )}
    </>
  );

  function timelineFor(
    field: AttributeDef,
    hidden: boolean,
    all: GuessRow[],
    target: Character,
  ) {
    if (hidden || !field.timeline) return null;
    const line = timeline(
      field,
      all.map((r) => r.character[field.key]),
      target[field.key],
    );
    return line && { ...line, localize: localizeValue };
  }
}

function ValueView({
  value,
  attribute,
  fallback,
}: {
  value: AttributeValue;
  attribute: AttributeDef;
  fallback: string;
}) {
  const { localizeValue } = useDataset();
  if (attribute.type === "symbols" && Array.isArray(value) && value.length) {
    return (
      <SymbolList
        value={value}
        attribute={attribute}
        localize={localizeValue}
        className="justify-center"
        iconClassName="size-8"
      />
    );
  }
  return <span className="[overflow-wrap:anywhere]">{fallback}</span>;
}

function Entry({
  value,
  attribute,
  localize,
}: {
  value: string;
  attribute: AttributeDef;
  localize: (value: string) => string;
}) {
  const label = localize(value);
  const icon =
    attribute.type === "symbols" ? attribute.symbols?.[value] : undefined;
  return (
    <span className="inline-flex items-center gap-1 font-semibold">
      {icon && (
        <SymbolList
          value={[value]}
          attribute={attribute}
          localize={localize}
          iconClassName="size-5"
        />
      )}
      <span>{label}</span>
    </span>
  );
}

function ExplanationView({
  explanation,
  attribute,
  display,
  localize,
}: {
  explanation: Explanation;
  attribute: AttributeDef;
  display: string;
  localize: (value: string) => string;
}) {
  const { t } = useTranslation();
  const text = "text-sm text-pretty";

  switch (explanation.kind) {
    case "correct":
      return (
        <p className={cn(text, "flex items-center gap-2")}>
          <Check className="text-correct size-4 shrink-0" strokeWidth={3} />
          {explanation.empty ? t("explain.correctEmpty") : t("explain.correct")}
        </p>
      );
    case "not":
      return <p className={text}>{t("explain.not", { value: display })}</p>;
    case "otherLadder":
      return (
        <p className={text}>{t("explain.otherLadder", { value: display })}</p>
      );
    case "hasValue":
      return <p className={text}>{t("explain.hasValue")}</p>;
    case "noValue":
      return <p className={text}>{t("explain.noValue")}</p>;
    case "more":
    case "less": {
      const more = explanation.kind === "more";
      const key = explanation.ordinal
        ? more
          ? "explain.ordinalMore"
          : "explain.ordinalLess"
        : more
          ? "explain.numberMore"
          : "explain.numberLess";
      return (
        <p className={cn(text, "flex items-center gap-2")}>
          {explanation.kind === "more" ? (
            <ChevronUp className="size-4 shrink-0" />
          ) : (
            <ChevronDown className="size-4 shrink-0" />
          )}
          {t(key, { value: display })}
        </p>
      );
    }
    case "noneOf":
      return (
        <div className={cn(text, "flex flex-col gap-2")}>
          <p>{t("explain.noneOf", { count: explanation.values.length })}</p>
          <ul className="flex flex-wrap gap-x-3 gap-y-1.5">
            {explanation.values.map((value) => (
              <li key={value} className="flex items-center gap-1">
                <X className="text-wrong size-4 shrink-0" strokeWidth={3} />
                <Entry
                  value={value}
                  attribute={attribute}
                  localize={localize}
                />
              </li>
            ))}
          </ul>
        </div>
      );
    case "oneOf":
      return (
        <div className={cn(text, "flex flex-col gap-2")}>
          <p>{t("explain.oneOf")}</p>
          <ol className="flex flex-col gap-1.5">
            {explanation.options.map((option, index) => (
              <li key={index} className="flex items-center gap-2">
                <span className="text-muted-foreground w-5 shrink-0 text-right tabular-nums">
                  {index + 1}.
                </span>
                <PossibilityView
                  option={option}
                  attribute={attribute}
                  localize={localize}
                />
              </li>
            ))}
          </ol>
          <p className="text-muted-foreground text-xs">
            {t("explain.othersNote")}
          </p>
        </div>
      );
    case "someOf":
      return (
        <div className={cn(text, "flex flex-col gap-2")}>
          <p>{t("explain.someOf", { count: explanation.values.length })}</p>
          <ul className="flex flex-wrap gap-x-3 gap-y-1.5">
            {explanation.values.map((value) => (
              <li key={value}>
                <Entry
                  value={value}
                  attribute={attribute}
                  localize={localize}
                />
              </li>
            ))}
          </ul>
        </div>
      );
  }
}

function SummaryView({
  summary,
  attribute,
  localize,
}: {
  summary: ColumnSummary;
  attribute: AttributeDef;
  localize: (value: string) => string;
}) {
  const { t } = useTranslation();
  const text = "text-sm text-pretty";
  const show = (value: string) =>
    attribute.type === "number"
      ? formatValue(Number(value), attribute, localize)
      : localize(value);
  const list = (values: string[], mark?: "out") => (
    <ul className="flex flex-wrap gap-x-3 gap-y-1.5">
      {values.map((value) => (
        <li key={value} className="flex items-center gap-1">
          {mark === "out" && (
            <X className="text-wrong size-4 shrink-0" strokeWidth={3} />
          )}
          <Entry value={value} attribute={attribute} localize={localize} />
        </li>
      ))}
    </ul>
  );

  switch (summary.kind) {
    case "known":
      return (
        <div className={cn(text, "flex flex-col gap-2")}>
          <p>{t("explain.known")}</p>
          <div className="bg-correct text-feedback-foreground flex items-center justify-center gap-2 rounded-lg p-2.5 font-semibold">
            <Check className="size-4 shrink-0" strokeWidth={3} />
            <ValueView
              value={summary.value}
              attribute={attribute}
              fallback={formatValue(summary.value, attribute, localize)}
            />
          </div>
        </div>
      );
    case "excluded":
      return (
        <div className={cn(text, "flex flex-col gap-2")}>
          {summary.values.length > 0 && (
            <>
              <p>{t("explain.excluded", { count: summary.values.length })}</p>
              {list(summary.values, "out")}
            </>
          )}
          {summary.nonEmpty && <p>{t("explain.hasValue")}</p>}
        </div>
      );
    case "between": {
      const key =
        summary.above != null && summary.below != null
          ? "explain.between"
          : summary.above != null
            ? summary.ordinal
              ? "explain.ordinalMore"
              : "explain.numberMore"
            : summary.ordinal
              ? "explain.ordinalLess"
              : "explain.numberLess";
      return (
        <div className={cn(text, "flex flex-col gap-2")}>
          <p>
            {t(key, {
              value: show(summary.above ?? summary.below ?? ""),
              above: summary.above != null ? show(summary.above) : "",
              below: summary.below != null ? show(summary.below) : "",
            })}
          </p>
          {summary.steps && summary.steps.length > 0 && (
            <>
              <p className="text-muted-foreground text-xs">
                {t("explain.steps", { count: summary.steps.length })}
              </p>
              <ol className="flex flex-col gap-1">
                {summary.steps.map((step) => (
                  <li key={step} className="font-semibold">
                    {localize(step)}
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      );
    }
    case "candidates":
      return (
        <div className={cn(text, "flex flex-col gap-2")}>
          <p>{t("explain.candidates", { count: summary.options.length })}</p>
          <ol className="flex flex-col gap-1.5">
            {summary.options.map((option, index) => (
              <li key={index} className="flex items-center gap-2">
                <span className="text-muted-foreground w-5 shrink-0 text-right tabular-nums">
                  {index + 1}.
                </span>
                <PossibilityView
                  option={option}
                  attribute={attribute}
                  localize={localize}
                />
              </li>
            ))}
          </ol>
          {summary.excluded.length > 0 && (
            <>
              <p className="text-muted-foreground text-xs">
                {t("explain.excluded", { count: summary.excluded.length })}
              </p>
              {list(summary.excluded, "out")}
            </>
          )}
        </div>
      );
    case "summary":
      return (
        <div className={cn(text, "flex flex-col gap-2")}>
          {summary.sure.length > 0 && (
            <>
              <p>{t("explain.sure")}</p>
              {list(summary.sure)}
            </>
          )}
          {summary.maybe.length > 0 && (
            <>
              <p>{t("explain.maybe")}</p>
              {list(summary.maybe)}
            </>
          )}
          {summary.excluded.length > 0 && (
            <>
              <p>{t("explain.excluded", { count: summary.excluded.length })}</p>
              {list(summary.excluded, "out")}
            </>
          )}
        </div>
      );
  }
}

function PossibilityView({
  option,
  attribute,
  localize,
}: {
  option: Possibility;
  attribute: AttributeDef;
  localize: (value: string) => string;
}) {
  const { t } = useTranslation();
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {option.values.map((value, index) => (
        <React.Fragment key={value}>
          {index > 0 && <span className="text-muted-foreground">+</span>}
          <Entry value={value} attribute={attribute} localize={localize} />
        </React.Fragment>
      ))}
      {option.more && (
        <span className="text-muted-foreground" title={t("explain.more")}>
          + …
        </span>
      )}
    </span>
  );
}

/* ------------------------------------------------------------------------ */
/* Timeline                                                                 */
/* ------------------------------------------------------------------------ */

function TimelineView({
  line,
}: {
  line: NonNullable<ReturnType<typeof timeline>> & {
    localize: (value: string) => string;
  };
}) {
  const { t } = useTranslation();
  const points: {
    key: string;
    label?: string;
    tone: "bound" | "gap" | "answer" | "unknown";
  }[] = [
    line.later
      ? { key: "later", label: line.localize(line.later), tone: "bound" }
      : { key: "later", label: "…", tone: "unknown" },
    ...(line.gapLater ? [{ key: "gapLater", tone: "gap" as const }] : []),
    {
      key: "answer",
      label: line.answer ? line.localize(line.answer) : "???",
      tone: "answer",
    },
    ...(line.gapEarlier ? [{ key: "gapEarlier", tone: "gap" as const }] : []),
    line.earlier
      ? { key: "earlier", label: line.localize(line.earlier), tone: "bound" }
      : { key: "earlier", label: "…", tone: "unknown" },
  ];

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase">
        <ChevronUp className="size-3.5" />
        {t("explain.timelineLater")}
      </p>
      <ol className="relative flex flex-col gap-4 py-1 pl-8">
        <span
          aria-hidden
          className="bg-border absolute top-2 bottom-2 left-[0.6875rem] w-0.5 rounded-full"
        />
        {points.map((point) => (
          <li key={point.key} className="relative flex min-h-6 items-center">
            <span
              aria-hidden
              className={cn(
                "absolute top-1/2 -left-8 flex size-6 -translate-y-1/2 items-center justify-center rounded-full border-2",
                point.tone === "bound" && "border-wrong bg-wrong",
                point.tone === "gap" &&
                  "border-muted-foreground/40 bg-background size-4 left-[-1.75rem]",
                point.tone === "unknown" &&
                  "border-muted-foreground/40 bg-background",
                point.tone === "answer" &&
                  (line.answer
                    ? "border-correct bg-correct"
                    : "border-primary bg-background animate-pulse"),
              )}
            >
              {point.tone === "bound" && (
                <Minus
                  className="text-feedback-foreground size-3"
                  strokeWidth={3}
                />
              )}
            </span>
            {point.tone === "gap" ? (
              <span className="sr-only">{t("explain.timelineGap")}</span>
            ) : (
              <span
                className={cn(
                  "text-sm",
                  point.tone === "bound" && "font-semibold",
                  point.tone === "unknown" && "text-muted-foreground",
                  point.tone === "answer" && "font-display text-lg",
                  point.tone === "answer" && !line.answer && "text-primary",
                )}
              >
                {point.label}
              </span>
            )}
          </li>
        ))}
      </ol>
      <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase">
        <ChevronDown className="size-3.5" />
        {t("explain.timelineEarlier")}
      </p>
    </div>
  );
}
