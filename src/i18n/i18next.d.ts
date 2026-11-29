import type { resources } from "./index";

/**
 * Types `t("stats.records")` against the English catalogue, so a typo in a key
 * is a build error instead of the key itself showing up on the page.
 */
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: (typeof resources)["en"];
  }
}
