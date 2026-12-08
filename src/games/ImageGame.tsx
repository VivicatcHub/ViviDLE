import * as React from "react";
import { useTranslation } from "react-i18next";
import { History, ScanEye } from "lucide-react";

import { CharacterSearch } from "@/components/CharacterSearch";
import { GameHeader } from "@/components/GameHeader";
import { GameIcon } from "@/components/GameIcon";
import { GuessList } from "@/components/GuessList";
import { HintPanel } from "@/components/HintPanel";
import { PictureLayer, PictureStage } from "@/components/Picture";
import { ResultPanel } from "@/components/ResultPanel";
import { Button } from "@/components/ui/button";
import { useDataset } from "@/data/DatasetProvider";
import { useDailyGame } from "@/hooks/useDailyGame";
import { gameDescription, gameShareHeader, gameTitle } from "@/i18n/labels";
import { gameImageKey } from "@/lib/answers";
import { dailyPick } from "@/lib/daily";
import type { GameDef } from "@/lib/games";
import { pickHints } from "@/lib/hints";
import { anchorSeed, ZOOM_ANCHORS } from "@/lib/picture";
import { characterName } from "@/lib/search";
import type { Difficulty, ImageEffect } from "@/lib/types";
import { assetUrl } from "@/lib/utils";

/** The "back to how it started" button, per effect; `none` never changes. */
const SHOW_ORIGINAL = {
  blur: "play.showOriginalBlur",
  zoom: "play.showOriginalZoom",
  silhouette: "play.showOriginalSilhouette",
} as const satisfies Partial<Record<ImageEffect, string>>;

interface ImageGameProps {
  game: GameDef;
  difficulty: Difficulty;
}

export function ImageGame({ game: def, difficulty }: ImageGameProps) {
  const { t: translate } = useTranslation();
  const dataset = useDataset();
  const { config, attributeMap, localizeValue } = dataset;
  const effect = def.effect ?? "none";
  // A picture shown as it is has nothing to reveal step by step.
  const stepped = effect !== "none";
  const levels = def.levels;
  const imageKey = gameImageKey(config, def.id);

  const game = useDailyGame(def.id, difficulty);
  const solved = game.status !== "playing";

  const hints = React.useMemo(
    () =>
      pickHints(game.answer, config, def.id, attributeMap, [], localizeValue),
    [game.answer, config, def.id, attributeMap, localizeValue],
  );

  const step = Math.min(game.guesses.length, levels);
  const revealed = solved || !stepped ? 1 : step / levels;

  // A look back at the image as the day began — fully blurred, zoomed in or
  // black — and back again. A new guess returns to the current reveal.
  const [showOriginal, setShowOriginal] = React.useState(false);
  React.useEffect(() => setShowOriginal(false), [game.guesses.length]);
  const canCompare = stepped && (solved || step > 0);
  const progress = showOriginal && canCompare ? 0 : revealed;

  const anchor = React.useMemo(
    () => dailyPick(anchorSeed(config.id, def.id), ZOOM_ANCHORS, game.day),
    [config.id, def.id, game.day],
  );

  const source = game.answer[imageKey] as string | undefined;
  const imageUrl = source ? assetUrl(source) : undefined;

  const [readyUrl, setReadyUrl] = React.useState<string | null>(null);
  const ready = !!imageUrl && readyUrl === imageUrl;
  React.useEffect(() => {
    if (!imageUrl) return;
    const img = new Image();
    const done = () => setReadyUrl(imageUrl);
    img.onload = done;
    img.onerror = done;
    img.src = imageUrl;
    if (img.complete) done();
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [imageUrl]);

  const shareText = React.useMemo(() => {
    const squares = game.guesses
      .map((c) => (c.id === game.answer.id ? "🟩" : "🟥"))
      .join("");
    const header = gameShareHeader(
      translate,
      config,
      def.id,
      difficulty,
      game.day,
      game.guesses.length,
    );
    return `${header}\n${squares}`;
  }, [
    translate,
    config,
    def.id,
    difficulty,
    game.day,
    game.status,
    game.guesses,
    game.answer.id,
  ]);

  return (
    <div className="flex flex-col gap-5">
      <GameHeader
        icon={<GameIcon name={def.icon} className="size-5" />}
        title={gameTitle(translate, def.id, config)}
        description={gameDescription(translate, def.id, config)}
      />

      <div className="flex flex-col items-center gap-3">
        <PictureStage
          game={def}
          className="w-full max-w-xs rounded-xl border shadow-lg"
          role="img"
          aria-label={
            solved
              ? characterName(game.answer, config)
              : translate("play.mystery")
          }
        >
          {imageUrl ? (
            <>
              {!ready && (
                <div
                  className="bg-muted absolute inset-0 animate-pulse"
                  aria-hidden
                />
              )}
              <PictureLayer
                key={imageUrl}
                url={imageUrl}
                game={def}
                progress={progress}
                anchor={anchor}
                className="transition-all duration-700 ease-out will-change-transform"
                style={{ opacity: ready ? 1 : 0 }}
              />
            </>
          ) : (
            <div className="text-muted-foreground flex size-full items-center justify-center text-sm">
              {translate("play.noImage")}
            </div>
          )}
          {solved && !showOriginal && (
            <p className="animate-pop-in bg-shell text-shell-foreground absolute inset-x-0 bottom-0 p-2 text-center text-sm font-bold">
              {characterName(game.answer, config)}
            </p>
          )}
        </PictureStage>

        {stepped && (
          <div
            className="flex w-full max-w-xs items-center gap-1.5"
            role="img"
            aria-label={
              solved
                ? translate("play.revealed")
                : translate("play.reveal", { step, levels })
            }
          >
            {Array.from({ length: levels }, (_, index) => (
              <div
                key={index}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  index < step || solved ? "bg-primary" : "bg-muted"
                }`}
              />
            ))}
          </div>
        )}

        {effect !== "none" && canCompare && (
          <Button
            variant="outline"
            size="sm"
            aria-pressed={showOriginal}
            onClick={() => setShowOriginal((shown) => !shown)}
          >
            {showOriginal ? (
              <ScanEye className="size-4" />
            ) : (
              <History className="size-4" />
            )}
            {showOriginal
              ? translate("play.showCurrent")
              : translate(SHOW_ORIGINAL[effect])}
          </Button>
        )}
      </div>

      {game.status === "playing" && (
        <HintPanel key={game.answer.id} hints={hints} wrong={game.wrong} />
      )}

      {game.status === "playing" ? (
        <div className="flex flex-col gap-2">
          <CharacterSearch
            characters={game.pool}
            config={config}
            onGuess={game.guess}
          />
          {game.guesses.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="self-start"
              onClick={game.giveUp}
            >
              {translate("play.giveUp")}
            </Button>
          )}
        </div>
      ) : (
        <ResultPanel
          status={game.status}
          answer={game.answer}
          dataset={dataset}
          guessCount={game.guesses.length}
          stats={game.stats}
          game={def.id}
          day={game.day}
          difficulty={difficulty}
          shareText={shareText}
        />
      )}

      <GuessList guesses={game.guesses} answer={game.answer} config={config} />
    </div>
  );
}
