"use client";

import { useLanguage } from "@/context/LanguageContext";
import PortailCollaboration from "@/components/client/PortailCollaboration";

export default function CollaborationPriveePage() {
  const { currentLang } = useLanguage();
  return <PortailCollaboration lang={currentLang} />;
}
