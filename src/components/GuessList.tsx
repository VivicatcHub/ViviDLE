import type * as React from "react";
import { Check, X } from "lucide-react";

import { CharacterAvatar } from "@/components/CharacterAvatar";
import { characterName } from "@/lib/search";
import type { Character, DatasetConfig } from "@/lib/types";
import { cn } from "@/lib/utils";

interface GuessListProps {
  guesses: Character[];
  answer: Character;
  config: DatasetConfig;
  /**
   * Optional per-guess annotation shown between the name and the result icon.
   * The Value game uses it to reveal each guess's own value for the clued
   * attribute, so the player can see how close they were.
   */
  valueFor?: (character: Character) => React.ReactNode;
}

export function GuessList({ guesses, answer, config, valueFor }: GuessListProps) {
  if (guesses.length === 0) return null;

  return (
    <ul className="flex flex-col gap-1.5">
      {[...guesses].reverse().map((character) => {
        const correct = character.id === answer.id;
        const value = valueFor?.(character);
        return (
          <li
            key={character.id}
            className={cn(
              "animate-pop-in flex items-center gap-3 rounded-lg p-2 pr-3 text-sm font-medium",
              correct
                ? "bg-correct text-feedback-foreground"
                : "bg-wrong text-feedback-foreground",
            )}
          >
            <CharacterAvatar
              src={character[config.imageKey] as string}
              name={characterName(character, config)}
              className="size-10 shrink-0 rounded-md"
            />
            <span className="flex min-w-0 flex-1 flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-3">
              <span className="max-w-full truncate">
                {characterName(character, config)}
              </span>
              {value != null && value !== "" && (
                <span
                  title={typeof value === "string" ? value : undefined}
                  className="line-clamp-2 min-w-0 rounded-md bg-black/15 px-2 py-0.5 text-xs font-semibold tabular-nums sm:ml-auto sm:max-w-[60%] sm:text-right"
                >
                  {value}
                </span>
              )}
            </span>
            {correct ? (
              <Check className="size-4 shrink-0" />
            ) : (
              <X className="size-4 shrink-0 opacity-80" />
            )}
          </li>
        );
      })}
    </ul>
  );
}
