/**
 * Where players send feedback.
 *
 * Set `VITE_FEEDBACK_URL` (e.g. a Google Form link) at build time and every
 * feedback button opens it. Without it, they open a pre-filled GitHub issue on
 * the project, using the templates in `.github/ISSUE_TEMPLATE/`.
 */

export type FeedbackKind = "character" | "error" | "other";

export const FEEDBACK_KINDS: FeedbackKind[] = ["character", "error", "other"];

const REPO = "https://github.com/VivicatcHub/ViviDLE";

const TEMPLATES: Record<FeedbackKind, string> = {
  character: "add-character.yml",
  error: "data-error.yml",
  other: "feedback.yml",
};

const FORM_URL: string | undefined = import.meta.env.VITE_FEEDBACK_URL;

export interface FeedbackContext {
  universe?: string;
  /** Character the report is about, by display name. */
  character?: string;
}

export function feedbackUrl(
  kind: FeedbackKind,
  context: FeedbackContext = {},
): string {
  if (FORM_URL) return FORM_URL;
  const params = new URLSearchParams({ template: TEMPLATES[kind] });
  if (context.universe) params.set("universe", context.universe);
  if (context.character) {
    params.set("character", context.character);
    params.set("title", `[${context.universe ?? "?"}] ${context.character}`);
  }
  return `${REPO}/issues/new?${params}`;
}
