import * as React from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Languages,
  LayoutGrid,
  MessageSquarePlus,
  Play,
  Sparkles,
  X,
} from "lucide-react";

import { BrandLogo } from "@/components/BrandLogo";
import { GameIcon } from "@/components/GameIcon";
import { PictureLayer, PictureStage } from "@/components/Picture";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { SymbolList } from "@/components/SymbolList";
import { LanguageToggle } from "@/components/LanguageToggle";
import { UniverseMark } from "@/components/UniverseArt";
import { Button } from "@/components/ui/button";
import { useDatasetContext, useDatasetIndex } from "@/data/DatasetProvider";
import { markCurrentUpdateSeen } from "@/data/updateNotes";
import { usePuzzleDay } from "@/hooks/useDailyGame";
import {
  cardWords,
  countWord,
  gameDescription,
  gameTitle,
  gameTour,
} from "@/i18n/labels";
import { dailyAnswers, gameImageKey } from "@/lib/answers";
import { compareCharacter, UNKNOWN } from "@/lib/compare";
import { hasLevelChoice, universeLevels } from "@/lib/difficulty";
import { gameList, type GameDef } from "@/lib/games";
import { writeClue } from "@/lib/clues";
import { characterName } from "@/lib/search";
import type { Character, Dataset } from "@/lib/types";
import { assetUrl, cn } from "@/lib/utils";
import {
  hasSeenWelcome,
  isWelcomePath,
  markWelcomeSeen,
  pickDemoCast,
  welcomePath,
  type DemoCast,
} from "@/lib/welcome";

const reducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/**
 * Lays the tour over a universe's pages on the visitor's first visit there,
 * and whenever the address is `/<universe>/welcome`.
 *
 * It sits outside the page's own loading gate so a language switch — which
 * reloads the universe's text — doesn't throw the visitor back to step one:
 * the tour keeps the last loaded universe on screen until the new one is in.
 */
export function WelcomeGate({
  datasetId,
  children,
}: {
  datasetId: string;
  children: React.ReactNode;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { dataset } = useDatasetContext();
  const replay = isWelcomePath(pathname);
  const [seen, setSeen] = React.useState(() => hasSeenWelcome(datasetId));

  // The same Shell serves every universe: re-check when it changes.
  const [checkedFor, setCheckedFor] = React.useState(datasetId);
  if (checkedFor !== datasetId) {
    setCheckedFor(datasetId);
    setSeen(hasSeenWelcome(datasetId));
  }

  const [kept, setKept] = React.useState<{
    id: string;
    dataset: Dataset;
  } | null>(null);
  if (dataset && dataset !== kept?.dataset) setKept({ id: datasetId, dataset });
  // Only ever this universe's text — a moment ago's language is fine, another
  // universe is not.
  const current = kept?.id === datasetId ? kept.dataset : dataset;
  // The backstage page is a tool, not a visit: no tour over it.
  const backstage = /^\/[^/]+\/(backstage|updates)\/?$/.test(pathname);
  const shown = (replay || (!seen && !backstage)) && current;

  const play = () => {
    markWelcomeSeen(datasetId);
    // The tour shows the game as it is today: no news to catch up on after it.
    if (!replay) markCurrentUpdateSeen(datasetId);
    setSeen(true);
    if (replay) navigate(`/${datasetId}/game`);
  };

  return (
    <>
      {children}
      {shown && (
        <WelcomeTour
          key={datasetId}
          datasetId={datasetId}
          dataset={current}
          onPlay={play}
        />
      )}
    </>
  );
}

function WelcomeTour({
  datasetId,
  dataset,
  onPlay,
}: {
  datasetId: string;
  dataset: Dataset;
  onPlay: () => void;
}) {
  const { t } = useTranslation();
  const [step, setStep] = React.useState(0);
  // The intro, one step per game of the universe, in tab order, then settings.
  const games = gameList(dataset.config);
  const STEP_COUNT = games.length + 2;
  const last = step === STEP_COUNT - 1;
  const panel = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  const day = usePuzzleDay();

  const cast = React.useMemo(() => {
    // Never demo with one of today's answers, at any level.
    const today = new Set<number>();
    for (const level of universeLevels(dataset.config)) {
      const answers = dailyAnswers(
        datasetId,
        dataset.config,
        dataset.characters,
        level,
        day,
      );
      for (const character of Object.values(answers)) today.add(character.id);
    }
    return pickDemoCast(dataset.config, dataset.characters, today);
  }, [datasetId, dataset.config, dataset.characters, day]);

  const go = React.useCallback(
    (next: number) => setStep(Math.max(0, Math.min(STEP_COUNT - 1, next))),
    [STEP_COUNT],
  );

  // The page under the tour stays put.
  React.useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, []);

  // Each step starts at its top, with focus on the tour for the arrow keys.
  React.useEffect(() => {
    panel.current?.scrollTo({ top: 0 });
    panel.current?.focus({ preventScroll: true });
  }, [step]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.target instanceof HTMLInputElement) return;
    if (event.key === "ArrowRight") go(step + 1);
    else if (event.key === "ArrowLeft") go(step - 1);
  };

  // A horizontal swipe turns the page on a phone.
  const touchStart = React.useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (event: React.TouchEvent) => {
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  };
  const onTouchEnd = (event: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      go(step + (dx < 0 ? 1 : -1));
    }
  };

  const game = step > 0 ? games[step - 1] : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="bg-background fixed inset-0 z-[60] flex flex-col"
    >
      {/* The universe's accent pooling behind everything, like the 404 page. */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-0 left-1/2 size-[min(44rem,140vw)] -translate-x-1/2 -translate-y-1/3 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--primary)_24%,transparent),transparent)]"
      />

      <div
        className="relative mx-auto flex w-full max-w-2xl items-center gap-3 px-4"
        style={{ paddingTop: "max(1rem, env(safe-area-inset-top))" }}
      >
        <BrandLogo universe={datasetId} className="size-8" />
        <span className="text-muted-foreground text-xs font-medium tabular-nums">
          {t("welcome.step", { current: step + 1, total: STEP_COUNT })}
        </span>
        {!last && (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            onClick={onPlay}
          >
            {t("welcome.skip")}
            <X className="size-4" />
          </Button>
        )}
      </div>

      <div
        ref={panel}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className="relative flex-1 overflow-y-auto outline-none"
      >
        <div
          key={step}
          className="animate-welcome-step mx-auto flex min-h-full w-full max-w-2xl flex-col items-center justify-center gap-6 px-5 py-8 text-center"
        >
          {step === 0 && (
            <IntroStep
              titleId={titleId}
              dataset={dataset}
              datasetId={datasetId}
            />
          )}
          {game && (
            <GameStep
              titleId={titleId}
              game={game}
              index={step}
              total={games.length}
              dataset={dataset}
              cast={cast}
            />
          )}
          {last && <SettingsStep titleId={titleId} datasetId={datasetId} />}
        </div>
      </div>

      <div
        className="relative mx-auto flex w-full max-w-2xl items-center gap-3 px-4 pt-2"
        style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
      >
        <Button
          variant="ghost"
          onClick={() => go(step - 1)}
          disabled={step === 0}
          className={cn(step === 0 && "invisible")}
        >
          <ArrowLeft className="size-4" />
          {t("welcome.back")}
        </Button>

        <div className="mx-auto flex items-center gap-1.5">
          {Array.from({ length: STEP_COUNT }, (_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => go(index)}
              aria-label={t("welcome.goTo", { step: index + 1 })}
              aria-current={index === step ? "step" : undefined}
              className={cn(
                "h-2 rounded-full transition-all duration-300",
                index === step
                  ? "bg-primary w-6"
                  : "bg-muted-foreground/30 hover:bg-muted-foreground/60 w-2",
              )}
            />
          ))}
        </div>

        {last ? (
          <Button size="lg" onClick={onPlay} className="animate-welcome-glow">
            <Play className="size-4 fill-current" />
            {t("welcome.play")}
          </Button>
        ) : (
          <Button onClick={() => go(step + 1)}>
            {t("welcome.next")}
            <ArrowRight className="size-4" />
          </Button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Steps                                                                    */
/* ------------------------------------------------------------------------ */

function IntroStep({
  titleId,
  dataset,
  datasetId,
}: {
  titleId: string;
  dataset: Dataset;
  datasetId: string;
}) {
  const { t } = useTranslation();
  const universe = dataset.config.name;
  const count = gameList(dataset.config).length;
  const games = countWord(t, count);
  const leveled = hasLevelChoice(dataset.config);
  const card = cardWords(t, dataset.config);
  const pills = [
    t("welcome.pillGames", { count }),
    // "Easy, then Hard" means nothing to a universe with one level.
    ...(leveled ? [t("welcome.pillLevels")] : []),
    t("welcome.pillDaily"),
  ];
  return (
    <>
      <BrandLogo
        universe={datasetId}
        size="lg"
        className="animate-welcome-logo size-40 rounded-3xl text-7xl [filter:drop-shadow(0_0_28px_color-mix(in_oklab,var(--ring)_60%,transparent))] sm:size-56 sm:text-8xl"
      />
      <div className="flex flex-col gap-2">
        <p className="text-muted-foreground text-sm font-medium tracking-wide uppercase">
          {t("welcome.kicker")}
        </p>
        <h1
          id={titleId}
          className="font-display from-primary to-ring bg-gradient-to-b bg-clip-text text-5xl leading-none text-transparent sm:text-6xl"
        >
          ViviDLE
        </h1>
        <p className="font-display text-xl">{universe}</p>
      </div>
      <p className="max-w-md text-base text-balance">
        {t("welcome.intro", { universe, games })}
      </p>
      <ul className="flex flex-wrap justify-center gap-2">
        {pills.map((pill, index) => (
          <li
            key={pill}
            className="animate-pop-in bg-card rounded-full border px-3 py-1 text-sm font-medium shadow-sm"
            style={{ animationDelay: `${300 + index * 120}ms` }}
          >
            {pill}
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground max-w-md text-sm text-balance">
        {leveled
          ? t("welcome.levels", { ...card, games })
          : t("welcome.levelsSingle", { ...card, games })}
      </p>
    </>
  );
}

function GameStep({
  titleId,
  game,
  index,
  total,
  dataset,
  cast,
}: {
  titleId: string;
  game: GameDef;
  index: number;
  total: number;
  dataset: Dataset;
  cast: DemoCast | null;
}) {
  const { t } = useTranslation();
  const { config } = dataset;
  return (
    <>
      <div className="flex flex-col items-center gap-2">
        <span className="bg-primary text-primary-foreground flex size-12 items-center justify-center rounded-2xl shadow-lg">
          <GameIcon name={game.icon} className="size-6" />
        </span>
        <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          {index} / {total}
        </p>
        <h1 id={titleId} className="font-display text-3xl sm:text-4xl">
          {gameTitle(t, game.id, config)}
        </h1>
        <p className="text-muted-foreground text-sm italic">
          {gameDescription(t, game.id, config)}
        </p>
      </div>

      {cast && (
        <div className="flex w-full justify-center">
          {game.kind === "classic" && (
            <ClassicDemo dataset={dataset} cast={cast} />
          )}
          {game.kind === "value" && (
            <ValueDemo dataset={dataset} cast={cast} game={game} />
          )}
          {game.kind === "image" && (
            <PictureDemo dataset={dataset} cast={cast} game={game} />
          )}
        </div>
      )}

      <p className="max-w-md text-base text-balance">
        {gameTour(t, game.id, config)}
      </p>
    </>
  );
}

function SettingsStep({
  titleId,
  datasetId,
}: {
  titleId: string;
  datasetId: string;
}) {
  const { t } = useTranslation();
  const { datasets: universes } = useDatasetIndex();
  const path = welcomePath(datasetId);
  return (
    <>
      <span className="bg-primary text-primary-foreground flex size-12 items-center justify-center rounded-2xl shadow-lg">
        <Sparkles className="size-6" />
      </span>
      <h1 id={titleId} className="font-display text-3xl sm:text-4xl">
        {t("welcome.settingsTitle")}
      </h1>

      <div className="grid w-full max-w-lg gap-3 text-left sm:grid-cols-2">
        <section className="bg-card animate-pop-in flex flex-col gap-3 rounded-xl border p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-semibold">
            <Languages className="text-primary size-4" />
            {t("welcome.languageTitle")}
          </h2>
          <p className="text-muted-foreground text-sm">
            {t("welcome.languageBody")}
          </p>
          <div className="animate-welcome-nudge self-start">
            <LanguageToggle />
          </div>
        </section>

        <section
          className="bg-card animate-pop-in flex flex-col gap-3 rounded-xl border p-4 shadow-sm"
          style={{ animationDelay: "120ms" }}
        >
          <h2 className="flex items-center gap-2 font-semibold">
            <MessageSquarePlus className="text-primary size-4" />
            {t("welcome.feedbackTitle")}
          </h2>
          <p className="text-muted-foreground text-sm">
            {t("welcome.feedbackBody")}
          </p>
          {/* A picture of the real button, ringing like a notification. */}
          <span
            aria-hidden
            className="relative flex size-9 items-center justify-center self-start rounded-md border"
          >
            <span className="animate-welcome-ping border-primary absolute inset-0 rounded-md border-2" />
            <MessageSquarePlus className="size-4" />
          </span>
        </section>

        {universes.length > 1 && (
          <section
            className="bg-card animate-pop-in flex flex-col gap-3 rounded-xl border p-4 shadow-sm sm:col-span-2 sm:flex-row sm:items-center sm:gap-4"
            style={{ animationDelay: "240ms" }}
          >
            <div className="flex flex-1 flex-col gap-3">
              <h2 className="flex items-center gap-2 font-semibold">
                <LayoutGrid className="text-primary size-4" />
                {t("welcome.universesTitle")}
              </h2>
              <p className="text-muted-foreground text-sm">
                {t("welcome.universesBody")}
              </p>
            </div>
            {/* A picture of the real button in the band. */}
            <span
              aria-hidden
              className="flex h-9 shrink-0 items-center gap-2 self-start rounded-lg border px-2.5 text-sm font-semibold sm:self-center"
            >
              <UniverseMark universe={datasetId} className="size-3.5" />
              {universes.find((entry) => entry.id === datasetId)?.name}
              <LayoutGrid className="size-3.5 opacity-70" />
            </span>
          </section>
        )}
      </div>

      <p className="text-muted-foreground max-w-md text-sm text-balance">
        {t("welcome.replay")}{" "}
        <Link
          to={path}
          className="text-foreground font-mono underline underline-offset-2"
        >
          {window.location.host}
          {path}
        </Link>
      </p>
    </>
  );
}

/* ------------------------------------------------------------------------ */
/* Demos                                                                    */
/* ------------------------------------------------------------------------ */

/** Counts 0, 1, 2… every `ms`, wrapping at `phases`; frozen on the last phase under reduced motion. */
function usePhase(phases: number, ms: number): number {
  const [phase, setPhase] = React.useState(() =>
    reducedMotion() ? phases - 1 : 0,
  );
  React.useEffect(() => {
    if (reducedMotion()) return;
    const id = window.setInterval(
      () => setPhase((current) => (current + 1) % phases),
      ms,
    );
    return () => window.clearInterval(id);
  }, [phases, ms]);
  return phase;
}

const CELL_STATE = {
  correct: "bg-correct text-feedback-foreground",
  partial: "bg-partial text-feedback-foreground",
  wrong: "bg-wrong text-feedback-foreground",
} as const;

function ClassicDemo({ dataset, cast }: { dataset: Dataset; cast: DemoCast }) {
  const { config, attributeMap, localizeValue } = dataset;
  // 0: empty grid · 1: the wrong guess flips in · 2–3: the right one too.
  const phase = usePhase(5, 1500);
  const columns = cast.columns
    .map((key) => attributeMap[key])
    .filter((attribute) => !!attribute);
  const rows: Character[] = [cast.guess, cast.answer];
  const template = `repeat(${columns.length + 1}, minmax(0, 1fr))`;

  return (
    <div className="w-full max-w-md" aria-hidden>
      <div
        className="text-muted-foreground mb-1.5 grid gap-1.5 text-[10px] leading-tight font-semibold uppercase sm:text-xs"
        style={{ gridTemplateColumns: template }}
      >
        <span />
        {columns.map((attribute) => (
          <span
            key={attribute.key}
            className="line-clamp-2 break-words hyphens-auto"
          >
            {attribute.label}
          </span>
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        {rows.map((character, rowIndex) => {
          const visible = phase > rowIndex;
          const results = compareCharacter(
            character,
            cast.answer,
            columns,
            localizeValue,
          );
          return (
            <div
              key={`${character.id}-${visible}`}
              className="grid h-16 gap-1.5 sm:h-[4.5rem]"
              style={{ gridTemplateColumns: template }}
            >
              {visible ? (
                <>
                  <div className="animate-cell-reveal bg-card overflow-hidden rounded-lg border">
                    <CharacterAvatar
                      src={character[config.imageKey] as string}
                      name={characterName(character, config)}
                      className="size-full rounded-none"
                    />
                  </div>
                  {results.map((result, columnIndex) => (
                    <div
                      key={columnIndex}
                      className={cn(
                        "animate-cell-reveal flex flex-col items-center justify-center gap-0.5 rounded-lg p-1 text-[10px] leading-tight font-semibold sm:text-xs",
                        CELL_STATE[result.state],
                      )}
                      style={{ animationDelay: `${(columnIndex + 1) * 110}ms` }}
                    >
                      {columns[columnIndex].type === "symbols" &&
                      result.display !== UNKNOWN ? (
                        <SymbolList
                          value={character[columns[columnIndex].key]}
                          attribute={columns[columnIndex]}
                          localize={localizeValue}
                          className="justify-center gap-0.5"
                          iconClassName="size-5"
                        />
                      ) : (
                        <span className="line-clamp-3 break-words">
                          {result.display}
                        </span>
                      )}
                      {result.hint === "higher" && (
                        <ChevronUp className="size-3.5" />
                      )}
                      {result.hint === "lower" && (
                        <ChevronDown className="size-3.5" />
                      )}
                    </div>
                  ))}
                </>
              ) : (
                Array.from({ length: columns.length + 1 }, (_, index) => (
                  <div
                    key={index}
                    className="bg-muted/60 rounded-lg border border-dashed"
                  />
                ))
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ValueDemo({
  dataset,
  cast,
  game,
}: {
  dataset: Dataset;
  cast: DemoCast;
  game: GameDef;
}) {
  const { t, i18n } = useTranslation();
  const { config, attributeMap, localizeValue } = dataset;
  // 0: the clue · 1: a miss · 2–3: the right name.
  const phase = usePhase(5, 1500);
  const key = cast.clueKeys[game.id];
  const attribute = key ? attributeMap[key] : undefined;
  // Written as the game writes it, without the card's quotation marks.
  const written = attribute
    ? writeClue({
        answer: cast.answer,
        config,
        attribute,
        game,
        localize: localizeValue,
        language: i18n.language,
      })
    : null;
  const clue = written?.text ?? "…";

  return (
    <div
      className="flex w-full max-w-md flex-col items-center gap-3"
      aria-hidden
    >
      <div className="bg-card relative w-full rounded-xl border p-5 shadow-sm">
        <GameIcon
          name={game.icon}
          className="text-primary/30 absolute top-2 left-2 size-6"
        />
        <p className="font-display line-clamp-4 text-lg leading-snug text-balance sm:text-xl">
          {clue}
        </p>
        {written?.label && (
          <p className="text-muted-foreground mt-2 text-xs uppercase">
            {written.label}
          </p>
        )}
      </div>
      <div className="flex min-h-9 flex-wrap justify-center gap-2">
        {phase >= 1 && (
          <GuessChip
            key={`miss-${phase >= 1}`}
            character={cast.guess}
            dataset={dataset}
            right={false}
          />
        )}
        {phase >= 2 && (
          <GuessChip
            key={`hit-${phase >= 2}`}
            character={cast.answer}
            dataset={dataset}
            right
          />
        )}
        {phase === 0 && (
          <span className="text-muted-foreground animate-pulse self-center text-sm">
            {t("welcome.mystery")} ?
          </span>
        )}
      </div>
      <span className="sr-only">{characterName(cast.answer, config)}</span>
    </div>
  );
}

function GuessChip({
  character,
  dataset,
  right,
}: {
  character: Character;
  dataset: Dataset;
  right: boolean;
}) {
  const { config } = dataset;
  return (
    <span
      className={cn(
        "animate-pop-in text-feedback-foreground flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm font-semibold",
        right ? "bg-correct" : "bg-wrong",
      )}
    >
      <CharacterAvatar
        src={character[config.imageKey] as string}
        name={characterName(character, config)}
        className="size-7 rounded-full"
      />
      {characterName(character, config)}
      {right ? <Check className="size-4" /> : <X className="size-4" />}
    </span>
  );
}

function PictureDemo({
  dataset,
  cast,
  game,
}: {
  dataset: Dataset;
  cast: DemoCast;
  game: GameDef;
}) {
  const { t } = useTranslation();
  const source = cast.answer[gameImageKey(dataset.config, game.id)] as string;
  const levels = game.levels;
  // A picture shown as it is has no steps to play through.
  const stepped = game.effect !== "none";
  // One wrong guess a beat, a pause on the full picture, then again. Halfway
  // and still for those who asked for no motion.
  const phase = usePhase(levels + 3, 900);
  const step = reducedMotion()
    ? Math.floor(levels / 2)
    : Math.min(phase, levels);
  const progress = stepped ? step / levels : 1;

  return (
    <div
      className="flex w-full max-w-[15rem] flex-col items-center gap-3"
      aria-hidden
    >
      <PictureStage game={game} className="w-full rounded-xl border shadow-lg">
        <PictureLayer
          url={assetUrl(source)}
          game={game}
          progress={progress}
          // A fixed anchor: the demo never hints at today's.
          anchor="50% 30%"
          className="transition-all duration-700 ease-out will-change-transform"
        />
      </PictureStage>
      {/* The reveal bar, as in the game: one segment per wrong guess. */}
      {stepped && (
        <div className="flex w-full items-center gap-1.5">
          {Array.from({ length: levels }, (_, index) => (
            <div
              key={index}
              className={cn(
                "h-1.5 flex-1 rounded-full transition-colors",
                index < step ? "bg-primary" : "bg-muted",
              )}
            />
          ))}
        </div>
      )}
      <span className="sr-only">{t("welcome.mystery")}</span>
    </div>
  );
}

/** The footer's way back into the tour. */
export function ReplayWelcomeLink({ datasetId }: { datasetId: string }) {
  const { t } = useTranslation();
  return (
    <Link
      to={welcomePath(datasetId)}
      className="hover:text-foreground underline underline-offset-2"
    >
      {t("welcome.replayLink")}
    </Link>
  );
}
