"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";

const LanguageContext = createContext(null);

export const languages = [
  { code: "fr", label: "Français", flag: "/images/flags/fr.png" },
  { code: "en", label: "English", flag: "/images/flags/en.png" },
  { code: "ar", label: "العربية", flag: "/images/flags/ar.png" },
  { code: "zh", label: "中文", flag: "/images/flags/zh.png" },
  { code: "ja", label: "日本語", flag: "/images/flags/ja.png" },
  { code: "ko", label: "한국어", flag: "/images/flags/ko.png" },
];

// Provider du layout racine (src/app/layout.js). Il est HORS du segment
// [locale] : il n'a aucun moyen de connaître la langue de l'URL (le layout
// racine ne reçoit pas `params.locale`, et le header de pathname ne passe plus
// depuis Next 16 — voir le commentaire dans src/app/layout.js). Son état reste
// donc figé sur "fr".
//
// Il ne doit surtout PAS écrire `document.documentElement.lang` : ce provider
// enveloppe le LocaleRoutedLanguageProvider ci-dessous, et en React les effets
// du parent s'exécutent APRÈS ceux de l'enfant. Il écrasait donc
// systématiquement le lang correct posé par l'enfant, ramenant l'attribut à
// "fr" sur toutes les pages — ce qui neutralisait silencieusement toutes les
// règles CSS `:lang(zh|ja|ko)` (réduction des glyphes CJK) du site.
// La gestion de `lang`/`dir` appartient au seul LocaleRoutedLanguageProvider.
export function LanguageProvider({ children }) {
  const [currentLang, setCurrentLang] = useState("fr");

  const currentLanguage =
    languages.find((language) => language.code === currentLang) || languages[0];

  const value = useMemo(
    () => ({
      currentLang,
      setCurrentLang,
      currentLanguage,
      languages,
    }),
    [currentLang, currentLanguage]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

// Variante utilisée par src/app/[locale]/layout.js (pages routées par
// locale, voir le plan SEO multilingue) : la langue vient de l'URL
// (next-intl useLocale()) et "changer de langue" navigue réellement vers
// l'URL équivalente dans la nouvelle locale, au lieu de ne changer qu'un
// état local. Réexpose exactement la même forme de contexte
// ({ currentLang, setCurrentLang, currentLanguage, languages }) que
// LanguageProvider ci-dessus, donc useLanguage() et tous ses consommateurs
// existants n'ont besoin d'aucun changement.
export function LocaleRoutedLanguageProvider({ children }) {
  const currentLang = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  const currentLanguage =
    languages.find((language) => language.code === currentLang) || languages[0];

  useEffect(() => {
    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === "ar" ? "rtl" : "ltr";
  }, [currentLang]);

  // `pathname` DOIT figurer dans les dépendances du useMemo ci-dessous : sans
  // lui, l'objet de contexte n'était recréé qu'au changement de langue, donc le
  // `setCurrentLang` distribué au sélecteur restait celui du tout premier rendu
  // et capturait le pathname de l'époque. Après une navigation côté client
  // (clic dans le header/sous-menu, sans rechargement), traduire renvoyait donc
  // vers la page d'origine — typiquement l'accueil — au lieu de la page
  // affichée. Le bug était invisible sur un chargement direct d'URL, où le
  // provider se monte déjà sur la bonne page.
  const setCurrentLang = useCallback(
    (code) => {
      router.replace(pathname, { locale: code });
    },
    [router, pathname]
  );

  const value = useMemo(
    () => ({
      currentLang,
      setCurrentLang,
      currentLanguage,
      languages,
    }),
    [currentLang, currentLanguage, setCurrentLang]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }

  return context;
}