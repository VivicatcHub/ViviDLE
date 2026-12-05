/**
 * Creates ViviDLE's feedback Google Form, with its answers sheet.
 *
 * 1. Open https://script.google.com → New project, paste this file, save.
 * 2. Run `createFeedbackForm` and accept the permissions (Forms + Sheets).
 * 3. Open View → Logs (or the execution log) and copy the `VITE_FEEDBACK_URL`
 *    line into Vercel's environment variables, then redeploy.
 *
 * The labels below must stay in sync with `FORM_LABELS` in src/lib/feedback.ts:
 * the app pre-fills the form by sending these exact strings.
 */

const KIND = {
  character: "Proposer un personnage / Suggest a character",
  error: "Signaler une erreur / Report a mistake",
  other: "Autre / Other",
};
const UNIVERSE = { naruto: "Naruto", onepiece: "One Piece", towerofgod: "Tower of God", none: "Autre / Other" };

function createFeedbackForm() {
  const form = FormApp.create("ViviDLE — Retours / Feedback");
  form
    .setDescription(
      "Un personnage manque, une info est fausse, une idée ? / A missing character, wrong data, an idea?",
    )
    .setCollectEmail(false)
    .setProgressBar(false)
    .setConfirmationMessage("Merci ! / Thanks!");

  const kind = form
    .addMultipleChoiceItem()
    .setTitle("Type de retour / Feedback type")
    .setChoiceValues(Object.values(KIND))
    .setRequired(true);

  const universe = form
    .addMultipleChoiceItem()
    .setTitle("Univers / Universe")
    .setChoiceValues(Object.values(UNIVERSE))
    .setRequired(true);

  const character = form
    .addTextItem()
    .setTitle("Personnage / Character")
    .setHelpText("Facultatif / Optional");

  form
    .addParagraphTextItem()
    .setTitle("Votre message / Your message")
    .setHelpText(
      "Pour une erreur : quelle info, et la bonne valeur si vous la connaissez. / For a mistake: which field, and the right value if you know it.",
    )
    .setRequired(true);

  const sheet = SpreadsheetApp.create("ViviDLE — Retours (réponses)");
  form.setDestination(FormApp.DestinationType.SPREADSHEET, sheet.getId());

  // A pre-filled link with markers, turned into the app's URL template.
  const prefilled = form
    .createResponse()
    .withItemResponse(kind.createResponse(KIND.other))
    .withItemResponse(universe.createResponse(UNIVERSE.none))
    .withItemResponse(character.createResponse("__CHARACTER__"))
    .toPrefilledUrl();

  const markers = { [KIND.other]: "{kind}", [UNIVERSE.none]: "{universe}", __CHARACTER__: "{character}" };
  const [base, query] = prefilled.split("?");
  const template =
    base +
    "?" +
    query
      .split("&")
      .map((pair) => {
        const [key, value = ""] = pair.split("=");
        const decoded = decodeURIComponent(value.replace(/\+/g, " "));
        return markers[decoded] ? key + "=" + markers[decoded] : pair;
      })
      .join("&");

  Logger.log("Form (edit):   " + form.getEditUrl());
  Logger.log("Form (public): " + form.getPublishedUrl());
  Logger.log("Answers sheet: " + sheet.getUrl());
  Logger.log("VITE_FEEDBACK_URL=" + template);
}
