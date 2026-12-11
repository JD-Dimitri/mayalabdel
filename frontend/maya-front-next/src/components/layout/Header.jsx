"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { navigation } from "@/data/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";
import MobileMenu from "./MobileMenu";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import LogoText from "@/components/ui/LogoText";

function useTranslatedNav() {
  const { currentLang } = useLanguage();
  const t = translations[currentLang]?.nav || translations.fr.nav;
  const fr = translations.fr.nav;
  return navigation.map((item) => ({
    ...item,
    label: t[item.key] || item.key,
    frLabel: fr[item.key] || item.key,
    children: item.children?.map((child) => ({
      ...child,
      label: t[child.key] || child.key,
    })),
  }));
}

export default function Header() {
  const translatedNav = useTranslatedNav();
  const [openKey, setOpenKey] = useState(null);
  const closeTimer = useRef(null);

  function handleEnter(key, hasChildren) {
    clearTimeout(closeTimer.current);
    setOpenKey(hasChildren ? key : null);
  }

  function handleLeave() {
    closeTimer.current = setTimeout(() => setOpenKey(null), 120);
  }

  const veilVisible = openKey !== null;

  return (
    <>
      {/* ── VOILE LUXUEUX ── apparaît quand un sous-menu est déployé ──────────── */}
      <div
        aria-hidden="true"
        className={[
          "pointer-events-none fixed left-0 right-0 bottom-0 top-[84px] z-[90]",
          "transition-opacity duration-[900ms] ease-in-out",
          veilVisible ? "opacity-100" : "opacity-0",
        ].join(" ")}
      >
        {/* Fond velouté sombre */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg,rgba(0,0,0,0.80) 0%,rgba(3,2,1,0.90) 100%)",
          }}
        />

        {/* RAYON — faisceau diagonal subtil traversant le voile, même
            traitement que le panneau mobile (mayaPanelSoftShine) */}
        <div
          className="pointer-events-none absolute inset-y-0 left-[-38%] w-[40%] blur-[14px]"
          style={{
            background:
              "linear-gradient(90deg, rgba(217,163,95,0) 0%, rgba(217,163,95,0.06) 30%, rgba(255,232,185,0.22) 50%, rgba(217,163,95,0.06) 70%, rgba(217,163,95,0) 100%)",
            animation: veilVisible ? "mayaPanelSoftShine 11s ease-in-out infinite" : "none",
          }}
        />

        {/* Halo or — gauche */}
        <div
          className="absolute"
          style={{
            left: "-14%",
            top: "6%",
            width: "54%",
            height: "62%",
            borderRadius: "50%",
            background:
              "radial-gradient(circle,rgba(217,163,95,0.16) 0%,transparent 68%)",
            filter: "blur(68px)",
          }}
        />

        {/* Halo ambre — droite */}
        <div
          className="absolute"
          style={{
            right: "-10%",
            top: "14%",
            width: "50%",
            height: "58%",
            borderRadius: "50%",
            background:
              "radial-gradient(circle,rgba(244,199,124,0.11) 0%,transparent 68%)",
            filter: "blur(84px)",
          }}
        />

        {/* Lueur centrale diffuse */}
        <div
          className="absolute"
          style={{
            left: "26%",
            top: "0",
            width: "48%",
            height: "42%",
            borderRadius: "50%",
            background:
              "radial-gradient(circle,rgba(255,235,180,0.07) 0%,transparent 65%)",
            filter: "blur(52px)",
          }}
        />

        {/* Filet doré horizontal en haut du voile */}
        <div
          className="absolute left-0 right-0 top-0"
          style={{
            height: "1px",
            background:
              "linear-gradient(90deg,transparent 0%,rgba(244,199,124,0.28) 22%,rgba(255,235,180,0.48) 50%,rgba(244,199,124,0.28) 78%,transparent 100%)",
          }}
        />
      </div>

      <header
        dir="ltr"
        className="fixed left-0 top-0 z-[100] w-full border-b border-[#b8894d]/25 bg-black/95 text-white backdrop-blur-sm"
      >
        {/* HEADER MOBILE / TABLETTE — visible jusqu'à 856px (hauteur réduite de 1/3) */}
        <div className="relative flex h-[42.67px] items-center min-[857px]:hidden">
          <div className="absolute left-[6.39px] top-1/2 z-[120] -translate-y-1/2">
            <LanguageSwitcher />
          </div>

          <Link
            href="/"
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          >
            <img
              src="/images/logo-images/logo-header-vf.png"
              alt="Maya l'abdel® — Luxury Honey"
              className="h-5 w-auto object-contain"
            />
          </Link>
        </div>

        {/* HEADER PC — visible à partir de 857px */}
        <div className="hidden h-[84px] items-center min-[857px]:flex">
          <Link
            href="/"
            className="flex h-full min-w-30 items-center border-r border-white/10 px-6 transition duration-700 hover:opacity-80"
          >
            <img
              src="/images/logo-images/logo-header-vf.png"
              alt="Maya l'abdel® — Luxury Honey"
              className="h-7.5 w-auto object-contain"
            />
          </Link>

          <nav className="flex h-full flex-1 items-stretch">
            {translatedNav.map((item, index) => {
              const hasChildren = Boolean(item.children?.length);
              const isOpen = openKey === item.key;

              return (
                <div
                  key={item.key}
                  className="relative"
                  onMouseEnter={() => handleEnter(item.key, hasChildren)}
                  onMouseLeave={handleLeave}
                >
                  <Link
                    href={item.href || "#"}
                    className="hdr-nav-link flex h-full items-center border-r border-white/10 font-serif text-[15px] font-bold uppercase tracking-[0.18em] text-white transition duration-700 hover:text-[#d9a35f]"
                  >
                    <span className="grid whitespace-nowrap">
                      <span
                        className="invisible col-start-1 row-start-1 select-none"
                        aria-hidden="true"
                      >
                        {item.frLabel}
                      </span>
                      <span className="col-start-1 row-start-1 text-center">
                        {item.label}
                      </span>
                    </span>
                  </Link>

                  {hasChildren && (
                    <div
                      className={[
                        // Dernier élément (Accès privé) : sous-menu aligné à droite pour ne pas sortir de l'écran.
                        index === translatedNav.length - 1 ? "absolute right-0 top-full z-[120] min-w-[300px]" : "absolute left-0 top-full z-[120] min-w-[300px]",
                        "border-l border-[#b8894d]/60 bg-black/98 px-4 py-5",
                        "shadow-[0_18px_35px_rgba(0,0,0,0.75)]",
                        "transition-all duration-[1200ms]",
                        isOpen ? "visible opacity-100" : "invisible opacity-0",
                      ].join(" ")}
                    >
                      <ul className="space-y-4">
                        {item.children.map((child) => (
                          <li key={child.key}>
                            <Link
                              href={child.href}
                              className="block font-serif text-[15px] italic text-white/80 transition duration-700 hover:text-[#d9a35f]"
                            >
                              {child.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* DRAPEAUX HORIZONTAUX — PC */}
          <div className="hdr-flags-wrap flex h-full items-center">
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <MobileMenu translatedNav={translatedNav} />
    </>
  );
}
