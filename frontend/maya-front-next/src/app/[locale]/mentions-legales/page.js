"use client";

import LegalPage from "@/components/pages/LegalPage";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";

export default function MentionsLegalesPage() {
  const { currentLang } = useLanguage();
  const t = translations[currentLang]?.mentionsLegales || translations.fr.mentionsLegales;
  const dir = currentLang === "ar" ? "rtl" : "ltr";

  return <LegalPage title={t.pageTitle} sections={t.sections} dir={dir} />;
}
