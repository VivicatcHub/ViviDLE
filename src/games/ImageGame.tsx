import * as React from "react";
import { useTranslation } from "react-i18next";
import { Eye, ZoomIn } from "lucide-react";

import { CharacterSearch } from "@/components/CharacterSearch";
import { GameHeader } from "@/components/GameHeader";
import { GuessList } from "@/components/GuessList";
import { HintPanel } from "@/components/HintPanel";
import { ResultPanel } from "@/components/ResultPanel";
import { Button } from "@/components/ui/button";
import { useDataset } from "@/data/DatasetProvider";
import { useDailyGame } from "@/hooks/useDailyGame";
import { difficultyLabel, gameShareLabel } from "@/i18n/labels";
import { hasValue } from "@/lib/compare";
import { dailyPick } from "@/lib/daily";
import { pickHints } from "@/lib/hints";
import { characterName } from "@/lib/search";
import type { Character, Difficulty } from "@/lib/types";
import { assetUrl } from "@/lib/utils";

type ImageMode = "hidden" | "zoomed";

const MAX_BLUR_PX = 26;
const MAX_SCALE = 7;

/** Focus points the zoom can start from, kept away from the very edges. */
const ANCHORS = [
  "30% 30%",
  "50% 28%",
  "70% 32%",
  "35% 55%",
  "50% 45%",
  "65% 58%",
];

interface ImageGameProps {
  mode: ImageMode;
  difficulty: Difficulty;
}

export function ImageGame({ mode, difficulty }: ImageGameProps) {
  const { t: translate } = useTranslation();
  const dataset = useDataset();
  const { config, attributeMap, localizeValue } = dataset;
  const settings = config.games[mode];
  const levels = settings.levels ?? 6;
  const imageKey = settings.imageKey ?? config.imageKey;

  // The picture is the whole puzzle, so a character without one can never be
  // the answer — nor a fair guess.
  const eligible = React.useCallback(
    (character: Character) => hasValue(character[imageKey]),
    [imageKey],
  );

  const game = useDailyGame(mode, difficulty, eligible);
  const solved = game.status !== "playing";

  const hints = React.useMemo(
    () => pickHints(game.answer, config, attributeMap, [], localizeValue),
    [game.answer, config, attributeMap, localizeValue],
  );

  const step = Math.min(game.guesses.length, levels);
  const progress = solved ? 1 : step / levels;

  const anchor = React.useMemo(
    () => dailyPick(`${config.id}:${mode}-anchor`, ANCHORS, game.day),
    [config.id, mode, game.day],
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

  const style: React.CSSProperties =
    mode === "hidden"
      ? {
          filter: `blur(${(MAX_BLUR_PX * (1 - progress)).toFixed(1)}px)`,
          transform: "scale(1.15)",
        }
      : {
          transform: `scale(${(MAX_SCALE - (MAX_SCALE - 1) * progress).toFixed(2)})`,
          transformOrigin: anchor,
        };

  const shareText = React.useMemo(() => {
    const squares = game.guesses
      .map((c) => (c.id === game.answer.id ? "🟩" : "🟥"))
      .join("");
    const header = translate("result.shareHeader", {
      universe: config.name,
      game: gameShareLabel(translate, mode),
      level: difficultyLabel(translate, difficulty),
      day: game.day,
      score: game.guesses.length,
    });
    return `${header}\n${squares}`;
  }, [
    translate,
    config.name,
    mode,
    difficulty,
    game.day,
    game.status,
    game.guesses,
    game.answer.id,
  ]);

  return (
    <div className="flex flex-col gap-5">
      <GameHeader
        icon={
          mode === "hidden" ? (
            <Eye className="size-5" />
          ) : (
            <ZoomIn className="size-5" />
          )
        }
        title={translate(`games.${mode}.title`)}
        description={translate(`games.${mode}.description`)}
      />

      <div className="flex flex-col items-center gap-3">
        <div
          className="bg-muted relative aspect-square w-full max-w-xs overflow-hidden rounded-xl border shadow-lg"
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
              <div
                key={imageUrl}
                className="absolute inset-0 transition-all duration-700 ease-out will-change-transform"
                style={{
                  backgroundImage: `url("${imageUrl}")`,
                  backgroundSize: "cover",
                  backgroundPosition: "center top",
                  opacity: ready ? 1 : 0,
                  ...style,
                }}
              />
            </>
          ) : (
            <div className="text-muted-foreground flex size-full items-center justify-center text-sm">
              {translate("play.noImage")}
            </div>
          )}
          {solved && (
            <p className="animate-pop-in bg-shell text-shell-foreground absolute inset-x-0 bottom-0 p-2 text-center text-sm font-bold">
              {characterName(game.answer, config)}
            </p>
          )}
        </div>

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
          difficulty={difficulty}
          shareText={shareText}
        />
      )}

      <GuessList guesses={game.guesses} answer={game.answer} config={config} />
    </div>
  );
}
