/**
 * The app speaks French by default and English on request.
 *
 * French is the default outright, not "unless your browser prefers English":
 * this is a French project, and a visitor who wants English is one tap from it
 * in the header. The choice is then remembered in `localStorage`, so it
 * survives a reload the same way the theme and the last universe do.
 */

import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import { en } from "./locales/en";
import { fr } from "./locales/fr";

export const LANGUAGES = ["fr", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = "fr";

const STORAGE_KEY = "vividle:lang";

export const resources = {
  fr: { translation: fr },
  en: { translation: en },
} as const;

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.includes(value as Language);
}

function storedLanguage(): Language | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isLanguage(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function saveLanguage(language: Language): void {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    /* private mode — the choice simply won't outlive the tab */
  }
}

export function initialLanguage(): Language {
  return storedLanguage() ?? DEFAULT_LANGUAGE;
}

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage(),
  fallbackLng: DEFAULT_LANGUAGE,
  supportedLngs: LANGUAGES,
  // React escapes for us; escaping here would turn "L'Île" into an entity.
  interpolation: { escapeValue: false },
  returnNull: false,
});

/**
 * The document itself is part of the UI: screen readers and the browser's own
 * translation prompt both read `<html lang>`, and the tab shows the title.
 */
function applyToDocument(language: string): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = language;
  document.title = i18n.t("app.title");
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute("content", i18n.t("app.description"));
}

applyToDocument(i18n.language);
i18n.on("languageChanged", applyToDocument);

/** Switch language and remember it. */
export function changeLanguage(language: Language): void {
  saveLanguage(language);
  void i18n.changeLanguage(language);
}

/** The active language, always one of `LANGUAGES` — `i18n.language` can be a region tag. */
export function currentLanguage(): Language {
  const base = i18n.language?.split("-")[0]?.toLowerCase();
  return isLanguage(base) ? base : DEFAULT_LANGUAGE;
}

export default i18n;
