/**
 * Where players send feedback.
 *
 * Set `VITE_FEEDBACK_URL` at build time to the Google Form link that
 * `scripts/feedback-form.gs` prints. It may carry `{kind}`, `{universe}` and
 * `{character}` markers, which are filled in so the form opens pre-filled.
 * Without it, the buttons open a pre-filled GitHub issue on the project, using
 * the templates in `.github/ISSUE_TEMPLATE/`.
 */

export type FeedbackKind = "character" | "error" | "other";

export const FEEDBACK_KINDS: FeedbackKind[] = ["character", "error", "other"];

const REPO = "https://github.com/VivicatcHub/ViviDLE";

const TEMPLATES: Record<FeedbackKind, string> = {
  character: "add-character.yml",
  error: "data-error.yml",
  other: "feedback.yml",
};

/** The form's choice labels — keep in sync with scripts/feedback-form.gs. */
const FORM_LABELS = {
  kind: {
    character: "Proposer un personnage / Suggest a character",
    error: "Signaler une erreur / Report a mistake",
    other: "Autre / Other",
  } satisfies Record<FeedbackKind, string>,
  universe: {
    naruto: "Naruto",
    onepiece: "One Piece",
    towerofgod: "Tower of God",
  } as Record<string, string>,
  noUniverse: "Autre / Other",
};

const FORM_URL: string | undefined = import.meta.env?.VITE_FEEDBACK_URL;

export interface FeedbackContext {
  universe?: string;
  /** Character the report is about, by display name. */
  character?: string;
}

export function feedbackUrl(
  kind: FeedbackKind,
  context: FeedbackContext = {},
): string {
  if (FORM_URL) return formUrl(FORM_URL, kind, context);
  const params = new URLSearchParams({ template: TEMPLATES[kind] });
  if (context.universe) params.set("universe", context.universe);
  if (context.character) {
    params.set("character", context.character);
    params.set("title", `[${context.universe ?? "?"}] ${context.character}`);
  }
  return `${REPO}/issues/new?${params}`;
}

/** Fills the template's markers; a marker with nothing to say drops its parameter. */
export function formUrl(
  template: string,
  kind: FeedbackKind,
  context: FeedbackContext,
): string {
  const values: Record<string, string> = {
    kind: FORM_LABELS.kind[kind],
    universe:
      (context.universe && FORM_LABELS.universe[context.universe]) ||
      FORM_LABELS.noUniverse,
    character: context.character ?? "",
  };
  const [base, query = ""] = template.split("?");
  const pairs = query
    .split("&")
    .filter(Boolean)
    .flatMap((pair) => {
      const match = pair.match(/^([^=]+)=\{(\w+)\}$/);
      if (!match) return [pair];
      const value = values[match[2]];
      return value ? [`${match[1]}=${encodeURIComponent(value)}`] : [];
    });
  return pairs.length ? `${base}?${pairs.join("&")}` : base;
}
