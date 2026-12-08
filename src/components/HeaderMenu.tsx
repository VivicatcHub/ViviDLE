import * as React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { LayoutGrid, Menu, MessageSquarePlus, X } from "lucide-react";

import { FeedbackDialog } from "@/components/FeedbackButton";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { usePickerState } from "@/components/UniverseButton";
import { Button } from "@/components/ui/button";
import { useDatasetIndex } from "@/data/DatasetProvider";
import { PICKER_PATH } from "@/lib/universes";

/**
 * On a phone the band has room for the logo and the universe button only: the
 * language, feedback and theme buttons fold into one ☰ menu, which also
 * spells out the way to the other universes (the button is a bare sigil there).
 */
export function HeaderMenu({ universe }: { universe?: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(false);
  const [feedback, setFeedback] = React.useState(false);
  const root = React.useRef<HTMLDivElement>(null);
  const panelId = React.useId();
  const { datasets } = useDatasetIndex();
  const pickerState = usePickerState();

  // A tap elsewhere or Escape closes it.
  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("menu.label")}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </Button>

      {open && (
        <div
          id={panelId}
          className="bg-popover text-popover-foreground animate-pop-in absolute top-full right-0 z-50 mt-2 flex w-64 flex-col gap-1 rounded-xl border p-2 shadow-xl"
        >
          {universe && datasets.length > 1 && (
            <Button
              asChild
              variant="ghost"
              className="w-full justify-start"
              onClick={() => setOpen(false)}
            >
              <Link to={PICKER_PATH} state={pickerState}>
                <LayoutGrid className="size-4" />
                {t("nav.allUniverses")}
              </Link>
            </Button>
          )}
          <div className="flex items-center justify-between gap-3 px-3 py-1.5">
            <span className="text-sm font-medium">{t("language.label")}</span>
            <LanguageToggle />
          </div>
          <Button
            variant="ghost"
            className="w-full justify-start"
            onClick={() => {
              setOpen(false);
              setFeedback(true);
            }}
          >
            <MessageSquarePlus className="size-4" />
            {t("feedback.title")}
          </Button>
          <ThemeToggle withLabel />
        </div>
      )}

      {/* Outside the panel: closing the menu must not take the dialog along. */}
      <FeedbackDialog
        universe={universe}
        open={feedback}
        onOpenChange={setFeedback}
      />
    </div>
  );
}
