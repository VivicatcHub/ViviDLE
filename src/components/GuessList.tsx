import { Check, X } from "lucide-react";

import { CharacterAvatar } from "@/components/CharacterAvatar";
import { characterName } from "@/lib/search";
import type { Character, DatasetConfig } from "@/lib/types";
import { cn } from "@/lib/utils";

interface GuessListProps {
  guesses: Character[];
  answer: Character;
  config: DatasetConfig;
}

export function GuessList({ guesses, answer, config }: GuessListProps) {
  if (guesses.length === 0) return null;

  return (
    <ul className="flex flex-col gap-1.5">
      {[...guesses].reverse().map((character) => {
        const correct = character.id === answer.id;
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
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              {characterName(character, config)}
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
