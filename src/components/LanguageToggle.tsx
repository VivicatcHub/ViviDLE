import { useTranslation } from "react-i18next";
import { Languages } from "lucide-react";

import { changeLanguage, currentLanguage, LANGUAGES } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * Two languages, so a segmented FR/EN pair rather than a menu: the choice and
 * what it would switch to are both visible at a glance, in one tap.
 *
 * The header is full at 360px — logo, universe, this and the theme button — so
 * the icon is dropped below `sm`. "FR EN" says what it is without one.
 */
export function LanguageToggle() {
  const { t } = useTranslation();
  const active = currentLanguage();

  return (
    <div
      role="group"
      aria-label={t("language.label")}
      className="bg-card flex h-9 shrink-0 items-center rounded-lg border p-0.5"
    >
      <Languages
        className="text-muted-foreground mx-1.5 hidden size-3.5 shrink-0 sm:block"
        aria-hidden
      />
      {LANGUAGES.map((language) => (
        <button
          key={language}
          type="button"
          onClick={() => changeLanguage(language)}
          aria-pressed={language === active}
          title={t(`language.${language}`)}
          className={cn(
            "rounded-md px-1.5 py-1 text-xs font-semibold uppercase transition-colors",
            language === active
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-accent",
          )}
        >
          {language}
        </button>
      ))}
    </div>
  );
}
