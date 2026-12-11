import * as React from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import {
  BarChart3,
  Bug,
  Check,
  ChevronDown,
  IdCard,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";

import { CharacterAvatar } from "@/components/CharacterAvatar";
import { DifficultyDots } from "@/components/DifficultyDots";
import { SymbolList } from "@/components/SymbolList";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { VivreCardGate } from "@/components/VivreCardGate";
import { useDataset, useDatasetId } from "@/data/DatasetProvider";
import { useFoundCharacters } from "@/hooks/useFoundCharacters";
import { cardWords, difficultyBlurb, difficultyLabel } from "@/i18n/labels";
import { formatValue, hasValue, toList, UNKNOWN } from "@/lib/compare";
import {
  characterDifficulty,
  DIFFICULTIES,
  universeLevels,
} from "@/lib/difficulty";
import { feedbackUrl } from "@/lib/feedback";
import { characterName, normalize } from "@/lib/search";
import type { Character, Difficulty } from "@/lib/types";
import { assetUrl, cn } from "@/lib/utils";

const MAX_FILTER_CHIPS = 8;
/** Cards drawn at first, and added by each "Show more". */
const PAGE_SIZE = 24;

/** Locked until today's Easy puzzles are over: see `VivreCardGate`. */
export function VivreCardPage() {
  return (
    <VivreCardGate>
      <VivreCardBrowser />
    </VivreCardGate>
  );
}

function VivreCardBrowser() {
  const { t: translate } = useTranslation();
  const dataset = useDataset();
  const datasetId = useDatasetId();
  const found = useFoundCharacters(datasetId);
  const { config, characters, attributeMap, localizeValue } = dataset;
  const [params, setParams] = useSearchParams();

  const [query, setQuery] = React.useState("");
  const [filters, setFilters] = React.useState<Record<string, string>>({});
  const [level, setLevel] = React.useState<Difficulty | null>(null);
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  // A universe with one level has no level to filter on, nor to badge.
  const levels = universeLevels(config);
  const leveled = levels.length > 1;

  const selected = React.useMemo(() => {
    const id = params.get("character");
    return id
      ? (characters.find((character) => String(character.id) === id) ?? null)
      : null;
  }, [params, characters]);

  const setSelected = (character: Character | null) => {
    const next = new URLSearchParams(params);
    if (character) next.set("character", String(character.id));
    else next.delete("character");
    setParams(next, { replace: true });
  };

  const filterAttributes = React.useMemo(
    () => (config.vivreCard?.filters ?? []).filter((key) => attributeMap[key]),
    [config.vivreCard?.filters, attributeMap],
  );

  const filterOptions = React.useMemo(() => {
    const options: Record<string, string[]> = {};
    for (const key of filterAttributes) {
      const values = new Set<string>();
      for (const character of characters) {
        for (const value of toList(character[key])) {
          if (value !== UNKNOWN) values.add(value);
        }
      }
      // Ranks and arcs read best in the story's order, the rest A→Z.
      const order = attributeMap[key].order;
      const rank = (value: string) => {
        const index = order?.indexOf(value) ?? -1;
        return index === -1 ? Number.POSITIVE_INFINITY : index;
      };
      options[key] = [...values].sort(
        (a, b) =>
          rank(a) - rank(b) || localizeValue(a).localeCompare(localizeValue(b)),
      );
    }
    return options;
  }, [characters, filterAttributes, attributeMap, localizeValue]);

  const visible = React.useMemo(() => {
    const needle = normalize(query);
    return characters.filter((character) => {
      if (
        needle &&
        !normalize(characterName(character, config)).includes(needle)
      )
        return false;
      if (level && characterDifficulty(character) !== level) return false;
      return Object.entries(filters).every(([key, value]) =>
        toList(character[key]).some((entry) => entry === value),
      );
    });
  }, [characters, config, query, filters, level]);

  // A page at a time: a new search or filter starts over from the first.
  const [shown, setShown] = React.useState(PAGE_SIZE);
  const [shownFor, setShownFor] = React.useState(visible);
  if (shownFor !== visible) {
    setShownFor(visible);
    setShown(PAGE_SIZE);
  }
  const page = visible.slice(0, shown);
  const subtitleKey = config.vivreCard?.subtitle;
  const subtitle = subtitleKey ? attributeMap[subtitleKey] : undefined;

  const toggleFilter = (key: string, value: string) =>
    setFilters((current) => {
      const next = { ...current };
      if (next[key] === value) delete next[key];
      else next[key] = value;
      return next;
    });

  const setFilter = (key: string, value: string) =>
    setFilters((current) => {
      const next = { ...current };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });

  const activeFilters = Object.keys(filters).length + (level ? 1 : 0);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-start gap-3">
        <div className="bg-primary/15 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
          <IdCard className="size-5" />
        </div>
        <div>
          <h1 className="font-display text-xl leading-tight sm:text-2xl">
            {cardWords(translate, config).card}
          </h1>
          <p className="text-muted-foreground mt-0.5 text-sm">
            {translate("vivreCard.subtitle")}
          </p>
        </div>
        <Button
          asChild
          variant="outline"
          size="sm"
          className="ml-auto shrink-0"
        >
          <Link to={`/${datasetId}/vivre-card/stats`}>
            <BarChart3 className="size-4" />
            {translate("vivreCard.rosterStats")}
          </Link>
        </Button>
      </header>

      <div className="relative">
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={translate("vivreCard.search", {
            count: characters.length,
          })}
          className="pl-9"
          aria-label={translate("vivreCard.searchAria")}
        />
      </div>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => setFiltersOpen((open) => !open)}
          aria-expanded={filtersOpen}
          aria-controls="vivre-card-filters"
          className="hover:bg-accent/60 -mx-1 flex items-center gap-2 rounded-lg px-1 py-1 text-sm font-medium transition-colors"
        >
          <SlidersHorizontal className="text-muted-foreground size-4" />
          {translate("vivreCard.filters")}
          {activeFilters > 0 && (
            <Badge variant="secondary" className="font-normal">
              {activeFilters}
            </Badge>
          )}
          <ChevronDown
            className={cn(
              "text-muted-foreground size-4 transition-transform",
              filtersOpen && "rotate-180",
            )}
          />
        </button>

        <div
          id="vivre-card-filters"
          className={cn("flex-col gap-3", filtersOpen ? "flex" : "hidden")}
        >
          {/* Difficulty is not an attribute — it is which game roster a character belongs to — so it gets its own row.
              It filters on the character's own badge: with `hardIncludesEasy`, Hard lists the Hard-rated ones. */}
          {leveled && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-muted-foreground w-24 shrink-0 text-xs leading-tight font-medium tracking-wide uppercase">
                {translate("common.level")}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {DIFFICULTIES.filter((entry) =>
                  levels.includes(entry.level),
                ).map((entry) => (
                  <button
                    key={entry.slug}
                    type="button"
                    onClick={() =>
                      setLevel((current) =>
                        current === entry.level ? null : entry.level,
                      )
                    }
                    aria-pressed={level === entry.level}
                    title={difficultyBlurb(translate, entry.level)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                      level === entry.level
                        ? "bg-primary text-primary-foreground border-transparent"
                        : "bg-card hover:bg-accent",
                    )}
                  >
                    {difficultyLabel(translate, entry.level)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {filterAttributes.map((key) => (
            <div key={key} className="flex flex-wrap items-center gap-1.5">
              <span className="text-muted-foreground w-24 shrink-0 text-xs leading-tight font-medium tracking-wide uppercase">
                {attributeMap[key].label}
              </span>
              {/* Logos stay chips however many there are: they are small,
                  and a list would lose them. */}
              {filterOptions[key].length > MAX_FILTER_CHIPS &&
              attributeMap[key].type !== "symbols" ? (
                <div className="relative">
                  <select
                    value={filters[key] ?? ""}
                    onChange={(event) => setFilter(key, event.target.value)}
                    aria-label={attributeMap[key].label}
                    className={cn(
                      "focus-visible:ring-ring/50 appearance-none rounded-full border py-1 pr-7 pl-2.5 text-xs font-medium transition-colors focus-visible:ring-[3px] focus-visible:outline-none",
                      filters[key]
                        ? "bg-primary text-primary-foreground border-transparent"
                        : "bg-card hover:bg-accent",
                    )}
                  >
                    <option value="">{translate("common.all")}</option>
                    {filterOptions[key].map((value) => (
                      <option key={value} value={value}>
                        {localizeValue(value)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 opacity-70" />
                </div>
              ) : (
                <div className="scrollbar-thin flex flex-wrap gap-1.5">
                  {filterOptions[key].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => toggleFilter(key, value)}
                      aria-pressed={filters[key] === value}
                      aria-label={localizeValue(value)}
                      title={localizeValue(value)}
                      className={cn(
                        "rounded-full border text-xs font-medium transition-colors",
                        attributeMap[key].symbols?.[value]
                          ? "p-1"
                          : "px-2.5 py-1",
                        filters[key] === value
                          ? "bg-primary text-primary-foreground border-transparent"
                          : "bg-card hover:bg-accent",
                      )}
                    >
                      {attributeMap[key].symbols?.[value] ? (
                        <img
                          src={assetUrl(attributeMap[key].symbols[value])}
                          alt=""
                          draggable={false}
                          className="size-6 object-contain"
                        />
                      ) : (
                        localizeValue(value)
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <span>{translate("vivreCard.count", { count: visible.length })}</span>
        {(activeFilters > 0 || query) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFilters({});
              setLevel(null);
              setQuery("");
            }}
          >
            <X className="size-3.5" /> {translate("common.clear")}
          </Button>
        )}
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {page.map((character) => (
          <li key={character.id}>
            <button
              type="button"
              onClick={() => setSelected(character)}
              className="bg-card hover:border-primary/60 focus-visible:ring-ring/50 group flex w-full flex-col overflow-hidden rounded-xl border text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg focus-visible:ring-[3px] focus-visible:outline-none"
            >
              <div className="relative">
                <CharacterAvatar
                  src={character[config.imageKey] as string}
                  name={characterName(character, config)}
                  className="aspect-square w-full rounded-none"
                  imgClassName="transition-transform duration-300 group-hover:scale-105"
                />
                {found.has(character.id) && (
                  <span
                    title={translate("common.found")}
                    aria-label={translate("common.found")}
                    className="bg-correct text-feedback-foreground ring-card absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full shadow-md ring-2"
                  >
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                )}
              </div>
              <div className="flex flex-col gap-1 p-2.5">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-sm font-semibold">
                    {characterName(character, config)}
                  </span>
                  {/* The dots, in the universe's colour for the Hard ones. */}
                  {leveled && (
                    <DifficultyDots
                      level={characterDifficulty(character)}
                      className={cn(
                        "ml-auto shrink-0",
                        characterDifficulty(character) === 1
                          ? "text-muted-foreground"
                          : "text-primary",
                      )}
                    />
                  )}
                </span>
                {/* Line two: who they belong with, and nothing else. */}
                <span className="text-muted-foreground truncate text-xs">
                  {subtitle && hasValue(character[subtitle.key])
                    ? formatValue(
                        character[subtitle.key],
                        subtitle,
                        localizeValue,
                      )
                    : UNKNOWN}
                </span>
              </div>
            </button>
          </li>
        ))}
      </ul>

      {shown < visible.length && (
        <Button
          variant="outline"
          className="self-center"
          onClick={() => setShown((count) => count + PAGE_SIZE)}
        >
          <ChevronDown className="size-4" />
          {translate("vivreCard.showMore", {
            count: Math.min(PAGE_SIZE, visible.length - shown),
            left: visible.length - shown,
          })}
        </Button>
      )}

      {visible.length === 0 && (
        <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">
          {translate("vivreCard.empty")}
        </p>
      )}

      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
      >
        <DialogContent>
          {selected && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-4">
                  <CharacterAvatar
                    src={selected[config.imageKey] as string}
                    name={characterName(selected, config)}
                    className="size-20 shrink-0 rounded-lg"
                  />
                  <div className="min-w-0">
                    <DialogTitle className="leading-snug [overflow-wrap:anywhere]">
                      {characterName(selected, config)}
                    </DialogTitle>
                    {Array.isArray(selected.aliases) &&
                      selected.aliases.length > 0 && (
                        <p className="text-muted-foreground mt-1 text-sm [overflow-wrap:anywhere]">
                          {translate("vivreCard.aliases", {
                            aliases: selected.aliases.join(", "),
                          })}
                        </p>
                      )}
                  </div>
                </div>
              </DialogHeader>

              <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {leveled && (
                  <div className="bg-muted/40 rounded-lg border p-2.5">
                    <dt className="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">
                      {translate("common.level")}
                    </dt>
                    <dd className="mt-1 flex items-center gap-2 text-sm font-medium">
                      {difficultyLabel(
                        translate,
                        characterDifficulty(selected),
                      )}
                      <DifficultyDots
                        level={characterDifficulty(selected)}
                        className="text-muted-foreground"
                      />
                    </dd>
                  </div>
                )}
                {config.attributes
                  .filter((attribute) => attribute.type !== "image")
                  .filter((attribute) => attribute.key !== "name")
                  .map((attribute) => (
                    <div
                      key={attribute.key}
                      className="bg-muted/40 rounded-lg border p-2.5"
                    >
                      <dt className="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">
                        {attribute.label}
                      </dt>
                      <dd className="mt-1 text-sm font-medium">
                        {attribute.type === "symbols" ? (
                          <SymbolList
                            value={selected[attribute.key]}
                            attribute={attribute}
                            localize={localizeValue}
                          />
                        ) : attribute.type === "list" ? (
                          <span className="flex flex-wrap gap-1">
                            {toList(selected[attribute.key]).length === 0
                              ? UNKNOWN
                              : toList(selected[attribute.key]).map((value) => (
                                  <Badge
                                    key={value}
                                    variant="secondary"
                                    className="max-w-full font-normal whitespace-normal break-words"
                                  >
                                    {localizeValue(value)}
                                  </Badge>
                                ))}
                          </span>
                        ) : (
                          formatValue(
                            selected[attribute.key],
                            attribute,
                            localizeValue,
                          )
                        )}
                      </dd>
                    </div>
                  ))}
              </dl>

              <a
                href={feedbackUrl("error", {
                  universe: config.id,
                  character: characterName(selected, config),
                })}
                target="_blank"
                rel="noreferrer"
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 justify-self-start text-xs underline-offset-4 hover:underline"
              >
                <Bug className="size-3.5" />
                {translate("feedback.errorOn")}
              </a>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
