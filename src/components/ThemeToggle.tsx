import * as React from "react";
import { useTranslation } from "react-i18next";
import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";

type Theme = "light" | "dark";

/**
 * Mirrored by the inline script in index.html, which runs before first paint.
 * Not the old `vividle:theme`: that one was written on every first visit, so it
 * pinned whatever theme the device had then rather than a choice.
 */
const STORAGE_KEY = "vividle:theme-choice";

// Dark unless the device asks for light: dark is ViviDLE's home look.
const systemQuery = () => window.matchMedia("(prefers-color-scheme: light)");

/** The theme the visitor picked with this button, if they ever did. */
function storedTheme(): Theme | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    /* ignore */
  }
  return null;
}

const systemTheme = (): Theme => (systemQuery().matches ? "light" : "dark");

/**
 * Light or dark. Until the visitor presses it, the button follows the device's
 * own setting — and keeps following it if that changes at sunset. A press is a
 * choice, so only then is it remembered.
 */
export function ThemeToggle({ withLabel = false }: { withLabel?: boolean }) {
  const [chosen, setChosen] = React.useState<Theme | null>(storedTheme);
  const [system, setSystem] = React.useState<Theme>(systemTheme);
  const theme = chosen ?? system;
  const { t } = useTranslation();

  React.useEffect(() => {
    const query = systemQuery();
    const onChange = () => setSystem(query.matches ? "light" : "dark");
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setChosen(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  };

  const label = theme === "dark" ? t("theme.toLight") : t("theme.toDark");
  const icon =
    theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />;

  // In the phone menu: a full-width row that says what it does.
  if (withLabel) {
    return (
      <Button
        variant="ghost"
        className="w-full justify-start"
        onClick={toggle}
      >
        {icon}
        {label}
      </Button>
    );
  }

  return (
    <Button variant="ghost" size="icon" aria-label={label} onClick={toggle}>
      {icon}
    </Button>
  );
}
