import * as React from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import {
  Braces,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  IdCard,
  Lightbulb,
  Search,
  Wrench,
} from "lucide-react";

import { CharacterAvatar } from "@/components/CharacterAvatar";
import { DifficultyDots } from "@/components/DifficultyDots";
import { GameIcon } from "@/components/GameIcon";
import { HintPicture } from "@/components/HintPanel";
import { PictureLayer, PictureStage } from "@/components/Picture";
import { SymbolList } from "@/components/SymbolList";
import { clueText } from "@/components/ValueClue";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDataset, useDatasetId } from "@/data/DatasetProvider";
import { usePuzzleDay } from "@/hooks/useDailyGame";
import { cardWords, difficultyLabel, gameLabel } from "@/i18n/labels";
import { dailyAnswers, gameImageKey } from "@/lib/answers";
import { formatValue, hasValue, toList, UNKNOWN } from "@/lib/compare";
import { dailyPick, formatDayNumber, isoForDayNumber } from "@/lib/daily";
import { writeClue } from "@/lib/clues";
import {
  characterDifficulty,
  difficultySlug,
  levelRoster,
  universeLevels,
} from "@/lib/difficulty";
import { gameDef, gameIds, gameList, type GameDef } from "@/lib/games";
import { pickHints } from "@/lib/hints";
import { anchorSeed, effectSummary, ZOOM_ANCHORS } from "@/lib/picture";
import { characterName, normalize } from "@/lib/search";
import { surpriseAttribute } from "@/lib/surprise";
import type {
  AttributeDef,
  Character,
  Dataset,
  Difficulty,
  GameId,
} from "@/lib/types";
import { assetUrl, cn } from "@/lib/utils";

/** Days looked back and ahead for a character's turns as an answer. */
const PAST_DAYS = 30;
const FUTURE_DAYS = 365;

/**
 * `/<universe>/backstage`: everything the games hold about one character at a
 * time — every field, the picture at each blur and zoom step, the clues, the
 * hints each game would give and the days it is the answer. Linked from
 * nowhere and never locked: the address is the only way in.
 */
export function BackstagePage() {
  const { t } = useTranslation();
  const dataset = useDataset();
  const datasetId = useDatasetId();
  const { config, characters } = dataset;
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = React.useState("");

  const index = React.useMemo(() => {
    const id = params.get("character");
    const found = characters.findIndex((c) => String(c.id) === id);
    return found === -1 ? 0 : found;
  }, [params, characters]);
  const character = characters[index];

  const select = React.useCallback(
    (next: Character) => {
      const search = new URLSearchParams(params);
      search.set("character", String(next.id));
      setParams(search, { replace: true });
    },
    [params, setParams],
  );

  const step = React.useCallback(
    (delta: number) =>
      select(
        characters[(index + delta + characters.length) % characters.length],
      ),
    [select, characters, index],
  );

  // ← and → walk the roster, unless the visitor is typing.
  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select")) return;
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);

  const matches = React.useMemo(() => {
    const needle = normalize(query);
    if (!needle) return characters;
    return characters.filter(
      (c) =>
        normalize(characterName(c, config)).includes(needle) ||
        String(c.id) === needle ||
        (c.aliases ?? []).some((alias) => normalize(alias).includes(needle)),
    );
  }, [characters, config, query]);

  if (!character) return null;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-start gap-3">
        <div className="bg-primary/15 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
          <Wrench className="size-5" />
        </div>
        <div>
          <h1 className="font-display text-xl leading-tight sm:text-2xl">
            {t("backstage.title")}
          </h1>
          <p className="text-muted-foreground mt-0.5 text-sm">
            {t("backstage.subtitle", { count: characters.length })}
          </p>
        </div>
      </header>

      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <div className="relative">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("backstage.search")}
            className="pl-9"
            aria-label={t("backstage.search")}
          />
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => step(-1)}
            aria-label={t("backstage.previous")}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <span className="text-muted-foreground min-w-20 text-center text-sm tabular-nums">
            {index + 1} / {characters.length}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => step(1)}
            aria-label={t("backstage.next")}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      <ul className="scrollbar-thin bg-card flex max-h-44 flex-col overflow-y-auto rounded-lg border text-sm">
        {matches.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => select(c)}
              aria-current={c.id === character.id}
              className={cn(
                "hover:bg-accent flex w-full items-center gap-2 px-3 py-1.5 text-left",
                c.id === character.id &&
                  "bg-primary text-primary-foreground hover:bg-primary",
              )}
            >
              <span className="w-10 shrink-0 font-mono text-xs opacity-70">
                #{c.id}
              </span>
              <span className="truncate">{characterName(c, config)}</span>
              <DifficultyDots
                level={characterDifficulty(c)}
                className="ml-auto shrink-0 opacity-70"
              />
            </button>
          </li>
        ))}
        {matches.length === 0 && (
          <li className="text-muted-foreground p-3 text-center">{UNKNOWN}</li>
        )}
      </ul>

      <CharacterSheet
        key={character.id}
        character={character}
        dataset={dataset}
        datasetId={datasetId}
      />
    </div>
  );
}

function CharacterSheet({
  character,
  dataset,
  datasetId,
}: {
  character: Character;
  dataset: Dataset;
  datasetId: string;
}) {
  const { t } = useTranslation();
  const { config, localizeValue } = dataset;
  const name = characterName(character, config);
  const level = characterDifficulty(character);
  const games = gameList(config);

  const known = new Set(config.attributes.map((attribute) => attribute.key));
  const extra = Object.keys(character).filter(
    (key) => !known.has(key) && !["id", "difficulty", "aliases"].includes(key),
  );

  return (
    <div className="flex flex-col gap-5">
      <section className="bg-card flex flex-col gap-4 rounded-xl border p-4 shadow-sm sm:flex-row">
        <CharacterAvatar
          src={character[config.imageKey] as string}
          name={name}
          className="aspect-square w-full shrink-0 rounded-lg sm:size-40"
        />
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="font-display text-2xl leading-tight [overflow-wrap:anywhere]">
            {name}
          </h2>
          <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
            <Badge variant="secondary" className="font-mono">
              id {character.id}
            </Badge>
            <span className="flex items-center gap-1.5">
              {difficultyLabel(t, level)}
              <DifficultyDots level={level} />
            </span>
          </div>
          {(character.aliases ?? []).length > 0 && (
            <p className="text-muted-foreground text-sm [overflow-wrap:anywhere]">
              {t("vivreCard.aliases", {
                aliases: (character.aliases ?? []).join(", "),
              })}
            </p>
          )}
          <Link
            to={`/${datasetId}/vivre-card?character=${character.id}`}
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 self-start text-xs underline-offset-4 hover:underline"
          >
            <IdCard className="size-3.5" />
            {t("result.vivreCard", cardWords(t, config))}
          </Link>
        </div>
      </section>

      <Section icon={<IdCard className="size-4" />} title={t("backstage.fields")}>
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {config.attributes.map((attribute) => (
            <Field key={attribute.key} label={attribute.label} code={attribute.key} type={attribute.type}>
              <FieldValue
                character={character}
                attribute={attribute}
                dataset={dataset}
              />
            </Field>
          ))}
        </dl>
        {extra.length > 0 && (
          <>
            <h4 className="text-muted-foreground mt-2 text-xs font-semibold tracking-wide uppercase">
              {t("backstage.extraFields")}
            </h4>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {extra.map((key) => (
                <Field key={key} label={key} code={key}>
                  {formatValue(character[key], { key, label: key, type: "text" }, localizeValue)}
                </Field>
              ))}
            </dl>
          </>
        )}
      </Section>

      {games
        .filter((game) => game.kind === "value")
        .map((game) => (
          <ValueClues key={game.id} game={game} character={character} dataset={dataset} />
        ))}

      {games
        .filter((game) => game.kind === "image")
        .map((game) => (
          <PictureSteps key={game.id} character={character} dataset={dataset} game={game} />
        ))}

      <Section icon={<Lightbulb className="size-4" />} title={t("backstage.hints")}>
        <div className="grid gap-2 sm:grid-cols-2">
          {games.map(({ id: game }) => (
            <GameHints key={game} game={game} character={character} dataset={dataset} />
          ))}
        </div>
      </Section>

      <Appearances character={character} dataset={dataset} datasetId={datasetId} />

      <Section icon={<Braces className="size-4" />} title={t("backstage.raw")}>
        <pre className="bg-muted/40 scrollbar-thin max-h-96 overflow-auto rounded-lg border p-3 text-xs leading-relaxed">
          {JSON.stringify(character, null, 2)}
        </pre>
      </Section>
    </div>
  );
}

function Section({
  icon,
  title,
  aside,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        <span className="text-primary">{icon}</span>
        {title}
        {aside && <span className="ml-auto">{aside}</span>}
      </h3>
      {children}
    </section>
  );
}

function Field({
  label,
  code,
  type,
  children,
}: {
  label: string;
  code: string;
  type?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-muted/40 min-w-0 rounded-lg border p-2.5">
      <dt className="text-muted-foreground flex flex-wrap items-baseline gap-x-2 text-[11px] font-medium tracking-wide uppercase">
        {label}
        <code className="font-mono normal-case opacity-70">
          {code}
          {type && ` · ${type}`}
        </code>
      </dt>
      <dd className="mt-1 text-sm font-medium [overflow-wrap:anywhere]">
        {children}
      </dd>
    </div>
  );
}

function FieldValue({
  character,
  attribute,
  dataset,
}: {
  character: Character;
  attribute: AttributeDef;
  dataset: Dataset;
}) {
  const { localizeValue } = dataset;
  const value = character[attribute.key];

  if (attribute.type === "image") {
    if (!hasValue(value)) return <>{UNKNOWN}</>;
    return (
      <a href={assetUrl(String(value))} target="_blank" rel="noreferrer">
        <img
          src={assetUrl(String(value))}
          alt={attribute.label}
          loading="lazy"
          className="bg-muted max-h-40 rounded-md border object-contain"
        />
      </a>
    );
  }
  if (attribute.type === "symbols") {
    return (
      <span className="flex flex-col gap-1">
        <SymbolList value={value} attribute={attribute} localize={localizeValue} />
        {hasValue(value) && (
          <span className="text-muted-foreground text-xs font-normal">
            {toList(value).map(localizeValue).join(", ")}
          </span>
        )}
      </span>
    );
  }
  if (attribute.type === "list") {
    const entries = toList(value);
    if (entries.length === 0) return <>{UNKNOWN}</>;
    return (
      <span className="flex flex-wrap gap-1">
        {entries.map((entry) => (
          <Badge
            key={entry}
            variant="secondary"
            className="max-w-full font-normal whitespace-normal break-words"
          >
            {localizeValue(entry)}
          </Badge>
        ))}
      </span>
    );
  }
  if (attribute.type === "ordinal" && hasValue(value)) {
    const rank = attribute.order?.indexOf(String(value)) ?? -1;
    return (
      <>
        {formatValue(value, attribute, localizeValue)}
        <span className="text-muted-foreground ml-1.5 text-xs font-normal">
          {rank === -1
            ? "(?)"
            : `(${rank + 1}/${attribute.order?.length ?? 0})`}
        </span>
      </>
    );
  }
  return <>{formatValue(value, attribute, localizeValue)}</>;
}

/**
 * Every clue one value game can draw from this character, one per field of
 * its `attributes`, written as the game writes it (`writeClue()`).
 */
function ValueClues({
  game,
  character,
  dataset,
}: {
  game: GameDef;
  character: Character;
  dataset: Dataset;
}) {
  const { t, i18n } = useTranslation();
  const { config, attributeMap, localizeValue } = dataset;
  return (
    <Section
      icon={<GameIcon name={game.icon} className="size-4" />}
      title={t("backstage.valueClues", { game: gameLabel(t, game.id, config) })}
      aside={
        game.settings.clue && (
          <code className="text-muted-foreground font-mono text-xs font-normal">
            clue: {game.settings.clue}
          </code>
        )
      }
    >
      <div className="flex flex-col gap-2">
        {(game.settings.attributes ?? [])
          .filter((key) => attributeMap[key])
          .map((key) => {
            const attribute = attributeMap[key];
            const entries = toList(character[key]);
            const clue = writeClue({
              answer: character,
              config,
              attribute,
              game,
              localize: localizeValue,
              language: i18n.language,
            });
            return (
              <div key={key} className="from-primary/12 border-primary/25 rounded-lg border bg-gradient-to-br to-transparent p-4">
                <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                  {clue.label ?? attribute.label}
                  <code className="ml-2 font-mono normal-case opacity-70">{key}</code>
                </p>
                {entries.length === 0 ? (
                  <p className="text-muted-foreground mt-1 text-sm">{t("backstage.noClue")}</p>
                ) : (
                  <>
                    <p className="font-display mt-2 text-xl leading-snug text-balance">
                      {clueText(clue)}
                    </p>
                    {entries.length > 1 && (
                      <ol className="text-muted-foreground mt-2 list-decimal pl-5 text-sm">
                        {entries.map((entry) => (
                          <li key={entry}>{localizeValue(entry)}</li>
                        ))}
                      </ol>
                    )}
                  </>
                )}
              </div>
            );
          })}
      </div>
    </Section>
  );
}

/**
 * The picture at every step of a picture game, from the day's start to the
 * full reveal — the same styles the game itself uses.
 */
function PictureSteps({
  character,
  dataset,
  game,
}: {
  character: Character;
  dataset: Dataset;
  game: GameDef;
}) {
  const { t } = useTranslation();
  const { config } = dataset;
  const effect = game.effect ?? "none";
  // A picture shown as it is has a single step: itself.
  const levels = effect === "none" ? 0 : game.levels;
  const imageKey = gameImageKey(config, game.id);
  const source = character[imageKey];
  const day = usePuzzleDay();
  const todayAnchor = dailyPick(anchorSeed(config.id, game.id), ZOOM_ANCHORS, day);
  const [anchor, setAnchor] = React.useState(todayAnchor);

  const steps = Array.from({ length: levels + 1 }, (_, step) => step);

  return (
    <Section
      icon={<GameIcon name={game.icon} className="size-4" />}
      title={`${gameLabel(t, game.id, config)} — ${imageKey}`}
      aside={
        <span className="text-muted-foreground font-mono text-xs font-normal">
          {effectSummary(effect)}
          {game.fit === "contain" && " · contain"}
        </span>
      }
    >
      {!hasValue(source) ? (
        <p className="text-muted-foreground rounded-lg border border-dashed p-4 text-center text-sm">
          {t("backstage.noPicture")}
        </p>
      ) : (
        <>
          {effect === "zoom" && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-muted-foreground font-medium">
                {t("backstage.anchor")}
              </span>
              {ZOOM_ANCHORS.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  onClick={() => setAnchor(entry)}
                  aria-pressed={anchor === entry}
                  className={cn(
                    "rounded-full border px-2.5 py-1 font-mono transition-colors",
                    anchor === entry
                      ? "bg-primary text-primary-foreground border-transparent"
                      : "bg-card hover:bg-accent",
                  )}
                >
                  {entry}
                  {entry === todayAnchor && ` · ${t("backstage.today")}`}
                </button>
              ))}
            </div>
          )}
          <ol className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {steps.map((step) => (
              <li key={step} className="flex flex-col gap-1">
                <PictureStage game={game} className="rounded-lg border">
                  <PictureLayer
                    url={assetUrl(String(source))}
                    game={game}
                    progress={levels === 0 ? 1 : step / levels}
                    anchor={anchor}
                  />
                </PictureStage>
                <span className="text-muted-foreground text-center text-[11px] tabular-nums">
                  {step === levels
                    ? t("backstage.revealed")
                    : t("backstage.afterMisses", { count: step })}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </Section>
  );
}

function GameHints({
  game,
  character,
  dataset,
}: {
  game: GameId;
  character: Character;
  dataset: Dataset;
}) {
  const { t } = useTranslation();
  const { config, attributeMap, localizeValue } = dataset;
  const { kind, settings } = gameDef(config, game);
  // A value game also keeps back the field it shows as the clue.
  const exclude =
    kind === "value"
      ? (settings.attributes ?? []).filter((key) => hasValue(character[key]))
      : kind === "classic"
        ? (settings.attributes ?? [])
        : [];
  // A hint built on the clue ("{clue}Icon") follows the first field this character fills.
  const clue = kind === "value" ? exclude[0] : undefined;
  const hints = pickHints(character, config, game, attributeMap, exclude, localizeValue, clue);
  // On Hard, the Surprise column compares one more field on each guessed row.
  const day = usePuzzleDay();
  const surprise = kind === "classic" ? surpriseAttribute(config, character, day) : undefined;

  return (
    <div className="bg-muted/40 rounded-lg border p-2.5">
      <p className="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">
        {gameLabel(t, game, config)}
      </p>
      {hints.length === 0 ? (
        <p className="text-muted-foreground mt-1 text-sm">{t("backstage.noHints")}</p>
      ) : (
        <ol className="mt-1 flex flex-col gap-1 text-sm">
          {hints.map((hint) => (
            <li key={hint.attribute.key} className="flex gap-2">
              <span className="text-muted-foreground w-16 shrink-0 text-xs tabular-nums">
                {t("backstage.unlocksAt", { count: hint.unlocksAt })}
              </span>
              <span>
                <span className="text-muted-foreground">{hint.attribute.label} : </span>
                {hint.attribute.type === "image" ? (
                  <HintPicture hint={hint} className="size-8 align-middle" />
                ) : hint.attribute.type === "symbols" ? (
                  <SymbolList
                    value={hint.raw}
                    attribute={hint.attribute}
                    localize={localizeValue}
                    className="inline-flex align-middle"
                    iconClassName="size-5"
                  />
                ) : (
                  hint.value
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
      {surprise && (
        <p className="text-muted-foreground mt-2 border-t pt-2 text-xs">
          {t("backstage.surprise", { field: surprise.label })}
        </p>
      )}
    </div>
  );
}

/** The days, a month back and a year ahead, this character is an answer. */
function Appearances({
  character,
  dataset,
  datasetId,
}: {
  character: Character;
  dataset: Dataset;
  datasetId: string;
}) {
  const { t, i18n } = useTranslation();
  const { config, characters } = dataset;
  const today = usePuzzleDay();
  // Every level whose pool holds the character: its own, and Hard too for an
  // Easy one when Hard draws from Easy.
  const levels = React.useMemo(
    () =>
      universeLevels(config).filter((level) =>
        levelRoster(config, characters, level).some((c) => c.id === character.id),
      ),
    [config, characters, character.id],
  );

  const turns = React.useMemo(() => {
    const found: { day: number; game: GameId; level: Difficulty }[] = [];
    for (let day = today - PAST_DAYS; day <= today + FUTURE_DAYS; day += 1) {
      for (const level of levels) {
        const answers = dailyAnswers(datasetId, config, characters, level, day);
        for (const game of gameIds(config)) {
          if (answers[game]?.id === character.id) found.push({ day, game, level });
        }
      }
    }
    return found;
  }, [datasetId, config, characters, levels, character.id, today]);
  const severalLevels = levels.length > 1;

  const next = turns.find((turn) => turn.day >= today);

  return (
    <Section
      icon={<CalendarDays className="size-4" />}
      title={t("backstage.appearances", { past: PAST_DAYS, future: FUTURE_DAYS })}
      aside={
        <span className="text-muted-foreground text-xs font-normal">
          {t("backstage.turns", { count: turns.length })}
          {next && ` · ${t("backstage.nextTurn", { count: next.day - today })}`}
        </span>
      }
    >
      {turns.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border border-dashed p-4 text-center text-sm">
          {t("backstage.noTurns")}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {turns.map(({ day, game, level }) => {
            const iso = isoForDayNumber(day);
            const def = gameDef(config, game);
            const anchor =
              def.effect === "zoom"
                ? dailyPick(anchorSeed(config.id, game), ZOOM_ANCHORS, day)
                : null;
            return (
              <li key={`${day}-${game}-${level}`}>
                <Link
                  to={`/${datasetId}/game/${def.slug}/${difficultySlug(level)}?date=${iso}`}
                  className={cn(
                    "hover:bg-accent flex items-center gap-2 rounded-lg border px-2.5 py-1.5",
                    day === today && "border-primary bg-primary/10",
                    day < today && "opacity-60",
                  )}
                >
                  <span className="tabular-nums">
                    {formatDayNumber(day, undefined, i18n.language)}
                  </span>
                  <Badge variant="secondary" className="font-normal">
                    {gameLabel(t, game, config)}
                  </Badge>
                  {severalLevels && (
                    <span className="text-muted-foreground text-xs">
                      {difficultyLabel(t, level)}
                    </span>
                  )}
                  {anchor && (
                    <code className="text-muted-foreground ml-auto font-mono text-[10px]">
                      {anchor}
                    </code>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}
