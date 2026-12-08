import * as React from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Gamepad2,
  Minus,
  Play,
  Plus,
  Sparkles,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";

import { BrandLogo } from "@/components/BrandLogo";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { SymbolList } from "@/components/SymbolList";
import { Button } from "@/components/ui/button";
import { useDatasetContext, useDatasetIndex } from "@/data/DatasetProvider";
import { useUpdateNotes } from "@/data/updateNotes";
import { difficultyLabel } from "@/i18n/labels";
import { formatValue, hasValue, toList, UNKNOWN } from "@/lib/compare";
import { isDifficulty } from "@/lib/difficulty";
import { characterName } from "@/lib/search";
import type {
  AttributeDef,
  AttributeValue,
  Character,
  Dataset,
} from "@/lib/types";
import {
  charactersFor,
  gameplayFor,
  hasSeenGameplay,
  imageFor,
  isUpdatesPath,
  markUpdateSeen,
  pickText,
  shouldShowUpdate,
  updatesPath,
  type CharacterChanges,
  type FieldChange,
  type GameplayNote,
  type UpdateNotes,
} from "@/lib/updates";
import { isWelcomePath } from "@/lib/welcome";
import { assetUrl, cn } from "@/lib/utils";

/** Characters listed before the rest fold under a button. */
const SHOWN_CHANGED = 8;
const SHOWN_ADDED = 24;

/**
 * Lays the update notes over a universe's pages once, for a returning player,
 * after an update; and whenever the address is `/<universe>/updates`, which
 * nothing links to.
 */
export function UpdatesGate({
  datasetId,
  children,
}: {
  datasetId: string;
  children: React.ReactNode;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { dataset } = useDatasetContext();
  const notes = useUpdateNotes();
  const replay = isUpdatesPath(pathname);

  // Decided once per universe and update, when the notes come in: closing
  // them, or the welcome tour marking them read, must not flip it mid-visit.
  const [decision, setDecision] = React.useState<{
    key: string;
    show: boolean;
  } | null>(null);
  const key = notes ? `${datasetId}:${notes.id}` : null;
  if (key && decision?.key !== key) {
    setDecision({ key, show: shouldShowUpdate(notes ?? null, datasetId) });
  }
  const [closed, setClosed] = React.useState<string | null>(null);

  // Keep the last loaded universe on screen while a language switch reloads it.
  const [kept, setKept] = React.useState<{
    id: string;
    dataset: Dataset;
  } | null>(null);
  if (dataset && dataset !== kept?.dataset) setKept({ id: datasetId, dataset });
  const current = kept?.id === datasetId ? kept.dataset : dataset;

  // A tool page and the tour are not the place for news.
  const elsewhere =
    /^\/[^/]+\/backstage\/?$/.test(pathname) || isWelcomePath(pathname);
  const automatic = !!decision?.show && closed !== key && !elsewhere;
  const shown = (replay || automatic) && notes !== undefined && current;

  const close = () => {
    if (notes) markUpdateSeen(notes, datasetId);
    setClosed(key);
    if (replay) navigate(`/${datasetId}/game`);
  };

  return (
    <>
      {children}
      {shown && (
        <UpdatesOverlay
          key={datasetId}
          datasetId={datasetId}
          dataset={current}
          notes={notes}
          // Gameplay read in another universe folds away — not on demand.
          gameplayRead={!replay && !!notes && hasSeenGameplay(notes)}
          onClose={close}
        />
      )}
    </>
  );
}

function UpdatesOverlay({
  datasetId,
  dataset,
  notes,
  gameplayRead,
  onClose,
}: {
  datasetId: string;
  dataset: Dataset;
  notes: UpdateNotes | null;
  gameplayRead: boolean;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const titleId = React.useId();
  const panel = React.useRef<HTMLDivElement>(null);
  const language = i18n.resolvedLanguage ?? i18n.language;

  // The page under the notes stays put.
  React.useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    panel.current?.focus({ preventScroll: true });
    return () => {
      root.style.overflow = previous;
    };
  }, []);

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const gameplay = notes ? gameplayFor(notes, datasetId) : [];
  const characters = notes ? charactersFor(notes, datasetId) : null;
  const date = notes?.date
    ? new Intl.DateTimeFormat(language, { dateStyle: "long" }).format(
        new Date(`${notes.date}T12:00:00`),
      )
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="bg-background fixed inset-0 z-[60] flex flex-col"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute top-0 left-1/2 size-[min(44rem,140vw)] -translate-x-1/2 -translate-y-1/3 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--primary)_24%,transparent),transparent)]"
      />

      <div
        className="relative mx-auto flex w-full max-w-2xl items-center gap-3 px-4"
        style={{ paddingTop: "max(1rem, env(safe-area-inset-top))" }}
      >
        <BrandLogo universe={datasetId} className="size-8" />
        <span className="text-muted-foreground text-xs font-medium">
          {dataset.config.name}
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto"
          onClick={onClose}
          aria-label={t("updates.close")}
        >
          <X className="size-4" />
        </Button>
      </div>

      <div
        ref={panel}
        tabIndex={-1}
        className="relative flex-1 overflow-y-auto outline-none"
      >
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-10 px-5 py-8">
          <header className="animate-welcome-step flex flex-col items-center gap-3 text-center">
            {/* The universe's own logo, as big as on the welcome tour. */}
            <BrandLogo
              universe={datasetId}
              size="lg"
              className="animate-welcome-logo size-40 rounded-3xl text-7xl [filter:drop-shadow(0_0_28px_color-mix(in_oklab,var(--ring)_60%,transparent))] sm:size-56 sm:text-8xl"
            />
            <p className="text-muted-foreground text-sm font-medium tracking-wide uppercase">
              {date ? t("updates.kicker", { date }) : t("updates.kickerNoDate")}
            </p>
            <h1
              id={titleId}
              className="font-display from-primary to-ring bg-gradient-to-b bg-clip-text text-4xl leading-none text-transparent sm:text-5xl"
            >
              {t("updates.title")}
            </h1>
            {notes?.intro && (
              <p className="max-w-md text-base text-balance">
                {pickText(notes.intro, language)}
              </p>
            )}
          </header>

          {!notes && (
            <p className="text-muted-foreground text-center">
              {t("updates.nothing")}
            </p>
          )}

          {gameplay.length > 0 && (
            <GameplaySection
              notes={gameplay}
              datasetId={datasetId}
              language={language}
              folded={gameplayRead}
            />
          )}

          {notes && (
            <CharactersSection
              changes={characters}
              dataset={dataset}
              language={language}
            />
          )}

          {notes && (
            <OtherUniverses
              notes={notes}
              current={datasetId}
              // Leaving for another universe's notes counts as reading these.
              onLeave={() => markUpdateSeen(notes, datasetId)}
            />
          )}
        </div>
      </div>

      <div
        className="relative mx-auto flex w-full max-w-2xl justify-center px-4 pt-2"
        style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
      >
        <Button size="lg" onClick={onClose}>
          <Play className="size-4 fill-current" />
          {t("updates.play")}
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Gameplay                                                                 */
/* ------------------------------------------------------------------------ */

function SectionTitle({
  icon: Icon,
  children,
}: {
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <h2 className="font-display flex items-center gap-2.5 text-2xl">
      <span className="bg-primary/15 text-primary flex size-9 items-center justify-center rounded-lg">
        <Icon className="size-5" />
      </span>
      {children}
    </h2>
  );
}

function GameplaySection({
  notes,
  datasetId,
  language,
  folded,
}: {
  notes: GameplayNote[];
  datasetId: string;
  language: string;
  folded: boolean;
}) {
  const { t } = useTranslation();
  const list = (
    <ol className="flex flex-col gap-4">
      {notes.map((note, index) => (
        <li
          key={index}
          className="bg-card animate-pop-in overflow-hidden rounded-xl border shadow-sm"
          style={{ animationDelay: `${Math.min(index, 6) * 80}ms` }}
        >
          {imageFor(note, datasetId) && (
            <img
              src={assetUrl(imageFor(note, datasetId)!)}
              alt=""
              loading="lazy"
              draggable={false}
              className="bg-muted w-full border-b object-cover"
            />
          )}
          <div className="flex flex-col gap-2 p-4">
            <h3 className="font-semibold">{pickText(note.title, language)}</h3>
            {pickText(note.body, language)
              .split(/\n\s*\n/)
              .map((paragraph, i) => (
                <p
                  key={i}
                  className="text-muted-foreground text-sm text-pretty"
                >
                  {paragraph}
                </p>
              ))}
          </div>
        </li>
      ))}
    </ol>
  );

  return (
    <section className="flex flex-col gap-4">
      <SectionTitle icon={Gamepad2}>{t("updates.gameplay")}</SectionTitle>
      {folded ? (
        <details className="group">
          <summary className="text-muted-foreground hover:text-foreground cursor-pointer text-sm underline underline-offset-2">
            {t("updates.gameplayRead", { count: notes.length })}
          </summary>
          <div className="mt-4">{list}</div>
        </details>
      ) : (
        list
      )}
    </section>
  );
}

/* ------------------------------------------------------------------------ */
/* Characters                                                               */
/* ------------------------------------------------------------------------ */

function CharactersSection({
  changes,
  dataset,
  language,
}: {
  changes: CharacterChanges | null;
  dataset: Dataset;
  language: string;
}) {
  const { t } = useTranslation();
  const { config, characters } = dataset;
  const [allChanged, setAllChanged] = React.useState(false);
  const [allAdded, setAllAdded] = React.useState(false);

  const byId = React.useMemo(
    () => new Map(characters.map((c) => [c.id, c])),
    [characters],
  );

  if (!changes) {
    return (
      <section className="flex flex-col gap-4">
        <SectionTitle icon={Users}>
          {t("updates.characters", { universe: config.name })}
        </SectionTitle>
        <p className="text-muted-foreground text-sm">
          {t("updates.noCharacters")}
        </p>
      </section>
    );
  }

  const added = changes.added
    .map((id) => byId.get(id))
    .filter((c): c is Character => !!c);
  const changed = changes.changed
    .map((entry) => ({ character: byId.get(entry.id), fields: entry.fields }))
    .filter(
      (entry): entry is { character: Character; fields: FieldChange[] } =>
        !!entry.character,
    );
  const shownChanged = allChanged ? changed : changed.slice(0, SHOWN_CHANGED);
  const shownAdded = allAdded ? added : added.slice(0, SHOWN_ADDED);

  return (
    <section className="flex flex-col gap-5">
      <SectionTitle icon={Users}>
        {t("updates.characters", { universe: config.name })}
      </SectionTitle>

      {changes.note && (
        <p className="text-sm text-pretty">
          {pickText(changes.note, language)}
        </p>
      )}

      <ul className="flex flex-wrap gap-2">
        {added.length > 0 && (
          <SummaryPill icon={UserPlus}>
            {t("updates.addedCount", { count: added.length })}
          </SummaryPill>
        )}
        {changed.length > 0 && (
          <SummaryPill icon={Sparkles}>
            {t("updates.changedCount", { count: changed.length })}
          </SummaryPill>
        )}
        {changes.removed.length > 0 && (
          <SummaryPill icon={UserMinus}>
            {t("updates.removedCount", { count: changes.removed.length })}
          </SummaryPill>
        )}
      </ul>

      {added.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">{t("updates.added")}</h3>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {shownAdded.map((character) => {
              const name = characterName(character, config);
              return (
                <li
                  key={character.id}
                  className="flex flex-col items-center gap-1"
                >
                  <CharacterAvatar
                    src={character[config.imageKey] as string}
                    name={name}
                    className="aspect-square w-full rounded-lg border"
                  />
                  <span className="line-clamp-2 text-center text-xs font-medium">
                    {name}
                  </span>
                </li>
              );
            })}
          </ul>
          {!allAdded && added.length > SHOWN_ADDED && (
            <MoreButton
              count={added.length - SHOWN_ADDED}
              onClick={() => setAllAdded(true)}
            />
          )}
        </div>
      )}

      {changed.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">{t("updates.changed")}</h3>
          <ul className="flex flex-col gap-3">
            {shownChanged.map(({ character, fields }) => (
              <ChangedCharacter
                key={character.id}
                character={character}
                fields={fields}
                dataset={dataset}
              />
            ))}
          </ul>
          {!allChanged && changed.length > SHOWN_CHANGED && (
            <MoreButton
              count={changed.length - SHOWN_CHANGED}
              onClick={() => setAllChanged(true)}
            />
          )}
        </div>
      )}

      {changes.removed.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">{t("updates.removed")}</h3>
          <ul className="flex flex-wrap gap-2">
            {changes.removed.map((character) => (
              <li
                key={character.id}
                className="bg-card text-muted-foreground flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm line-through"
              >
                <CharacterAvatar
                  src={character.image}
                  name={character.name}
                  className="size-7 rounded-full grayscale"
                />
                {character.name}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function SummaryPill({
  icon: Icon,
  children,
}: {
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <li className="bg-card flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium shadow-sm">
      <Icon className="text-primary size-4" />
      {children}
    </li>
  );
}

function MoreButton({
  count,
  onClick,
}: {
  count: number;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Button
      variant="outline"
      size="sm"
      className="self-start"
      onClick={onClick}
    >
      {t("updates.more", { count })}
    </Button>
  );
}

function ChangedCharacter({
  character,
  fields,
  dataset,
}: {
  character: Character;
  fields: FieldChange[];
  dataset: Dataset;
}) {
  const { config } = dataset;
  const name = characterName(character, config);
  return (
    <li className="bg-card flex gap-3 rounded-xl border p-3 shadow-sm">
      <CharacterAvatar
        src={character[config.imageKey] as string}
        name={name}
        className="size-14 shrink-0 rounded-lg border"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="font-semibold">{name}</p>
        <dl className="flex flex-col gap-2">
          {fields.map((field) => (
            <FieldRow key={field.key} field={field} dataset={dataset} />
          ))}
        </dl>
      </div>
    </li>
  );
}

function FieldRow({
  field,
  dataset,
}: {
  field: FieldChange;
  dataset: Dataset;
}) {
  const { t } = useTranslation();
  const attribute = dataset.attributeMap[field.key];
  const label =
    attribute?.label ??
    (field.key === "difficulty"
      ? t("updates.fields.difficulty")
      : field.key === "aliases"
        ? t("updates.fields.aliases")
        : field.key);

  // A list that gains or loses entries reads best as what came and went.
  const isList =
    attribute?.type !== "image" &&
    (Array.isArray(field.before) || Array.isArray(field.after)) &&
    hasValue(field.before) &&
    hasValue(field.after);

  return (
    <div className="flex flex-col gap-1 text-sm sm:flex-row sm:gap-3">
      <dt className="text-muted-foreground shrink-0 text-xs font-semibold tracking-wide uppercase sm:w-36 sm:pt-0.5">
        {label}
      </dt>
      <dd className="min-w-0 flex-1">
        {isList ? (
          <ListDiff field={field} attribute={attribute} dataset={dataset} />
        ) : (
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground line-through decoration-1">
              <Value
                value={field.before}
                attribute={attribute}
                field={field.key}
                dataset={dataset}
              />
            </span>
            <ArrowRight className="text-primary size-3.5 shrink-0" />
            <span className="font-medium">
              <Value
                value={field.after}
                attribute={attribute}
                field={field.key}
                dataset={dataset}
              />
            </span>
          </span>
        )}
      </dd>
    </div>
  );
}

function ListDiff({
  field,
  attribute,
  dataset,
}: {
  field: FieldChange;
  attribute: AttributeDef | undefined;
  dataset: Dataset;
}) {
  const before = toList(field.before);
  const after = toList(field.after);
  const gone = before.filter((entry) => !after.includes(entry));
  const came = after.filter((entry) => !before.includes(entry));
  const show = (entry: string) =>
    attribute?.type === "symbols" ? (
      <SymbolList
        value={[entry]}
        attribute={attribute}
        localize={dataset.localizeValue}
        iconClassName="size-5"
      />
    ) : (
      dataset.localizeValue(entry)
    );

  // Same entries, new order: say so rather than show nothing.
  if (!gone.length && !came.length) {
    return (
      <span className="font-medium">
        {after.map((entry) => dataset.localizeValue(entry)).join(", ")}
      </span>
    );
  }

  return (
    <ul className="flex flex-col gap-1">
      {came.map((entry) => (
        <li key={`+${entry}`} className="flex items-start gap-1.5">
          <Plus className="text-correct mt-0.5 size-3.5 shrink-0" />
          <span className="font-medium">{show(entry)}</span>
        </li>
      ))}
      {gone.map((entry) => (
        <li key={`-${entry}`} className="flex items-start gap-1.5">
          <Minus className="text-wrong mt-0.5 size-3.5 shrink-0" />
          <span className="text-muted-foreground line-through decoration-1">
            {show(entry)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Value({
  value,
  attribute,
  field,
  dataset,
}: {
  value: AttributeValue;
  attribute: AttributeDef | undefined;
  field: string;
  dataset: Dataset;
}) {
  const { t } = useTranslation();
  if (!hasValue(value)) return <>{UNKNOWN}</>;
  if (field === "difficulty" && isDifficulty(value))
    return <>{difficultyLabel(t, value)}</>;
  if (attribute?.type === "image" && typeof value === "string") {
    return (
      <img
        src={assetUrl(value)}
        alt=""
        loading="lazy"
        draggable={false}
        className="bg-muted inline-block size-20 rounded-md border object-cover object-top"
      />
    );
  }
  if (attribute?.type === "symbols") {
    return (
      <SymbolList
        value={value}
        attribute={attribute}
        localize={dataset.localizeValue}
        className="inline-flex"
        iconClassName="size-5"
      />
    );
  }
  if (attribute)
    return <>{formatValue(value, attribute, dataset.localizeValue)}</>;
  return <>{Array.isArray(value) ? value.join(", ") : String(value)}</>;
}

/* ------------------------------------------------------------------------ */
/* Other universes                                                          */
/* ------------------------------------------------------------------------ */

function OtherUniverses({
  notes,
  current,
  onLeave,
}: {
  notes: UpdateNotes;
  current: string;
  onLeave: () => void;
}) {
  const { t } = useTranslation();
  const { datasets } = useDatasetIndex();
  const others = datasets.filter(
    (entry) => entry.id !== current && charactersFor(notes, entry.id),
  );
  if (!others.length) return null;
  return (
    <section className="flex flex-col gap-2 border-t pt-6">
      <p className="text-muted-foreground text-sm">
        {t("updates.otherUniverses")}
      </p>
      <ul className="flex flex-wrap gap-2">
        {others.map((entry) => {
          const changes = charactersFor(notes, entry.id)!;
          const count =
            changes.added.length +
            changes.removed.length +
            changes.changed.length;
          return (
            <li key={entry.id}>
              <Link
                to={updatesPath(entry.id)}
                onClick={onLeave}
                className={cn(
                  "bg-card hover:bg-accent flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm font-medium shadow-sm transition-colors",
                )}
              >
                <BrandLogo universe={entry.id} className="size-7" />
                {entry.name}
                {count > 0 && (
                  <span className="text-muted-foreground tabular-nums">
                    {t("updates.otherCount", { count })}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
