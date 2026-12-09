import * as React from "react";
import { useTranslation } from "react-i18next";
import { Check, CornerDownLeft, Search } from "lucide-react";

import { CharacterAvatar } from "@/components/CharacterAvatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDatasetId } from "@/data/DatasetProvider";
import { useFoundCharacters } from "@/hooks/useFoundCharacters";
import { characterName, findCharacter, searchCharacters } from "@/lib/search";
import type { Character, DatasetConfig } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The list never shrinks below this, keyboard or not: about two names. */
const MIN_LIST = 112;

/** A phone or tablet, where typing brings up a keyboard over the page. */
const touchScreen = () =>
  window.matchMedia?.("(pointer: coarse)").matches === true;

interface CharacterSearchProps {
  characters: Character[];
  config: DatasetConfig;
  onGuess: (character: Character) => void;
  disabled?: boolean;
  placeholder?: string;
  /** Match the displayed name only (see `SearchOptions`). */
  nameOnly?: boolean;
}

export function CharacterSearch({
  characters,
  config,
  onGuess,
  disabled,
  placeholder,
  nameOnly = false,
}: CharacterSearchProps) {
  const { t } = useTranslation();
  const datasetId = useDatasetId();
  const found = useFoundCharacters(datasetId);
  const [query, setQuery] = React.useState("");
  const [highlighted, setHighlighted] = React.useState(0);
  const [open, setOpen] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const boxRef = React.useRef<HTMLDivElement>(null);
  // On a phone, the room left for the list between the field and the keyboard.
  const [room, setRoom] = React.useState<number | null>(null);

  const suggestions = React.useMemo(
    () => searchCharacters(characters, config, query, 8, { nameOnly }),
    [characters, config, query, nameOnly],
  );

  React.useEffect(() => setHighlighted(0), [query]);

  // The list is sized to the space the keyboard leaves under the field, and
  // follows it as the keyboard slides in and the page scrolls.
  React.useEffect(() => {
    const viewport = window.visualViewport;
    if (!open || !viewport || !touchScreen()) {
      setRoom(null);
      return;
    }
    const measure = () => {
      const box = boxRef.current?.getBoundingClientRect();
      if (!box) return;
      const visibleBottom = viewport.offsetTop + viewport.height;
      setRoom(Math.max(MIN_LIST, Math.floor(visibleBottom - box.bottom - 16)));
    };
    measure();
    viewport.addEventListener("resize", measure);
    viewport.addEventListener("scroll", measure);
    window.addEventListener("scroll", measure, { passive: true });
    return () => {
      viewport.removeEventListener("resize", measure);
      viewport.removeEventListener("scroll", measure);
      window.removeEventListener("scroll", measure);
    };
  }, [open]);

  /**
   * On a phone, lift the field to the top of the screen, just under the band,
   * so the suggestions have the room between it and the keyboard. The page
   * gets a spare bottom margin while typing, so even a short page can lift.
   */
  const liftField = () => {
    if (!touchScreen()) return;
    document.body.style.paddingBottom = "75vh";
    const lift = () => {
      const field = boxRef.current;
      if (!field) return;
      const band =
        document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
      const top = field.getBoundingClientRect().top - band - 8;
      if (Math.abs(top) > 4) window.scrollBy({ top, behavior: "smooth" });
    };
    lift();
    // Again once the keyboard is up: opening it scrolls the page its own way.
    window.setTimeout(lift, 350);
  };
  const dropField = () => {
    document.body.style.paddingBottom = "";
  };
  React.useEffect(() => dropField, []);

  const submit = (character: Character | undefined) => {
    if (!character) return;
    onGuess(character);
    setQuery("");
    setOpen(false);
    inputRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setHighlighted((index) => Math.min(index + 1, suggestions.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlighted((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      submit(
        suggestions[highlighted] ??
          findCharacter(characters, config, query, { nameOnly }),
      );
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <div ref={boxRef} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            ref={inputRef}
            value={query}
            disabled={disabled}
            placeholder={placeholder ?? t("search.placeholder")}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            aria-label={t("search.aria")}
            aria-expanded={open && suggestions.length > 0}
            aria-autocomplete="list"
            role="combobox"
            className="pl-9"
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={() => {
              setOpen(true);
              liftField();
            }}
            onBlur={() =>
              window.setTimeout(() => {
                setOpen(false);
                dropField();
              }, 120)
            }
            onKeyDown={handleKeyDown}
          />
        </div>
        <Button
          size="lg"
          disabled={disabled || suggestions.length === 0}
          onClick={() => submit(suggestions[highlighted])}
          aria-label={t("search.submit")}
        >
          <CornerDownLeft className="size-4" />
          <span className="hidden sm:inline">{t("search.guess")}</span>
        </Button>
      </div>

      {open && suggestions.length > 0 && !disabled && (
        <ul
          role="listbox"
          className="bg-popover animate-pop-in absolute z-30 mt-2 max-h-72 w-full overflow-y-auto overscroll-contain rounded-lg border p-1 shadow-xl"
          style={room ? { maxHeight: room } : undefined}
        >
          {suggestions.map((character, index) => (
            <li key={character.id}>
              <button
                type="button"
                role="option"
                aria-selected={index === highlighted}
                onMouseEnter={() => setHighlighted(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => submit(character)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm transition-colors",
                  index === highlighted
                    ? "bg-accent text-accent-foreground"
                    : "hover:bg-accent/60",
                )}
              >
                <CharacterAvatar
                  src={character[config.imageKey] as string}
                  name={characterName(character, config)}
                  className="size-9 shrink-0 rounded-full"
                />
                <span className="min-w-0 leading-snug font-medium [overflow-wrap:anywhere]">
                  {characterName(character, config)}
                </span>
                {found.has(character.id) && (
                  <span
                    title={t("common.found")}
                    aria-label={t("common.found")}
                    className="bg-correct text-feedback-foreground ml-auto flex size-5 shrink-0 items-center justify-center rounded-full"
                  >
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
