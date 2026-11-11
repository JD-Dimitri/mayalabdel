import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing } from "./routing";
import { translations } from "@/data/translations";

// Réutilise le dictionnaire existant (src/data/translations.js) tel quel —
// pas de restructuration en fichiers de messages par locale.
export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  return {
    locale,
    messages: translations[locale] ?? translations[routing.defaultLocale],
  };
});
