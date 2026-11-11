"use client";

import { usePathname, useRouter } from "next/navigation";

const LABELS = {
  fr: "Retour",
  en: "Back",
  ar: "رجوع",
  zh: "返回",
  ja: "戻る",
  ko: "뒤로",
};

function localeFromPath(pathname) {
  const locale = pathname.split("/").filter(Boolean)[0];
  return LABELS[locale] ? locale : "fr";
}

export default function BackButton() {
  const router = useRouter();
  const pathname = usePathname();
  const locale = localeFromPath(pathname);

  // Garde de sécurité : ce bouton n'a de sens que dans l'espace privé. Il est
  // déjà monté dans le seul layout /admin, mais cette condition garantit qu'un
  // remontage ailleurs — par inadvertance, dans un layout partagé — ne le
  // ferait pas réapparaître sur une page du site.
  if (!pathname.startsWith("/admin")) return null;
  const withoutSiteHeader =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/reception-mails-correspondance-privee") ||
    pathname === "/maintenance";

  function handleBack() {
    if (window.history.length > 1) {
      router.back();
      return;
    }

    router.push(locale === "fr" ? "/" : `/${locale}`);
  }

  return (
    <button
      type="button"
      className={`maya-global-back${withoutSiteHeader ? " maya-global-back--without-header" : ""}`}
      onClick={handleBack}
      aria-label={LABELS[locale]}
    >
      <span aria-hidden="true">←</span>
      <span>{LABELS[locale]}</span>
    </button>
  );
}
