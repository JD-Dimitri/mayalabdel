"use client";

import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";
import LogoText from "@/components/ui/LogoText";
import { useRef } from "react";

export default function Footer() {
  const { currentLang } = useLanguage();
  const t = translations[currentLang]?.footer || translations.fr.footer;
  const clickCount = useRef(0);
  const clickTimer = useRef(null);

  function handleSecretClick() {
    clickCount.current += 1;
    clearTimeout(clickTimer.current);
    clickTimer.current = setTimeout(() => { clickCount.current = 0; }, 1500);
    if (clickCount.current >= 2) {
      clickCount.current = 0;
      window.location.href = "/admin/login";
    }
  }

  return (
    <footer dir="ltr" className="relative border-t border-[#b8894d]/25 bg-black text-center font-serif text-white/70">
      {/* FOOTER MOBILE / TABLETTE — visible jusqu'à 856px */}
      <div className="px-6 py-9 min-[857px]:hidden">
        <div className="mx-auto max-w-[360px]">
          <Link
            href="/recherches-apicoles"
            className="block text-[11.08px] italic leading-relaxed text-white/72 transition duration-500 hover:text-[#d9a35f]"
          >
            {t.tagline}
          </Link>

          <Link
            href="/remise-internationale"
            className="mt-3 block text-[11.08px] italic text-white/72 transition duration-500 hover:text-[#d9a35f]"
          >
            {t.delivery}
          </Link>

          <nav className="mt-4 flex flex-col items-center gap-2 text-[11.08px] italic">
            <Link
              href="/mentions-legales"
              className="transition duration-500 hover:text-[#d9a35f]"
            >
              {t.legal}
            </Link>

            <Link
              href="/cgv"
              className="transition duration-500 hover:text-[#d9a35f]"
            >
              {t.cgv}
            </Link>
          </nav>

          <div className="mx-auto my-6 h-px w-[70px] bg-gradient-to-r from-transparent via-[#d9a35f]/65 to-transparent" />

          <div>
            <p className="text-[11.08px] leading-relaxed">
              © 2026{" "}
              <strong className="font-bold text-white">
                <LogoText />
              </strong>
              <span className="ml-1 not-italic text-white/62">
                {t.luxuryHoney}
              </span>
            </p>

            <p className="mt-2 text-[10.5px] italic text-white/58">
              {t.origin}
            </p>
          </div>
        </div>
      </div>

      {/* FOOTER PC — visible à partir de 857px */}
      <div className="hidden min-h-[64px] items-center justify-between gap-6 px-6 py-3 min-[857px]:flex">
        {/* Bloc gauche */}
        <div className="shrink-0 text-left">
          <p className="text-[10.5px] leading-relaxed">
            © 2026{" "}
            <strong className="font-bold text-white">
              <LogoText />
            </strong>
            <span className="ml-1 not-italic text-white/62">
              {t.luxuryHoney}
            </span>
          </p>

          <p className="mt-1 text-[10.5px] italic text-white/55">
            {t.origin}
          </p>
        </div>

        {/* Bloc droit */}
        <div className="flex flex-wrap items-center justify-end gap-x-7 gap-y-2 text-right">
          <Link
            href="/recherches-apicoles"
            className="text-[10.5px] italic text-white/68 transition duration-500 hover:text-[#d9a35f]"
          >
            {t.tagline}
          </Link>

          <Link
            href="/remise-internationale"
            className="text-[10.5px] italic text-white/68 transition duration-500 hover:text-[#d9a35f]"
          >
            {t.delivery}
          </Link>

          <Link
            href="/mentions-legales"
            className="text-[10.5px] italic text-white/68 transition duration-500 hover:text-[#d9a35f]"
          >
            {t.legal}
          </Link>

          <Link
            href="/cgv"
            className="text-[10.5px] italic text-white/68 transition duration-500 hover:text-[#d9a35f]"
          >
            {t.cgv}
          </Link>
        </div>
      </div>
      {/* Zone invisible — accès confidentiel backoffice (2 clics/taps) */}
      <span
        onClick={handleSecretClick}
        onTouchEnd={(e) => { e.preventDefault(); handleSecretClick(); }}
        aria-hidden="true"
        className="absolute bottom-0 right-0 cursor-default select-none opacity-0"
        style={{ width: "30px", height: "30px", pointerEvents: "all", WebkitTapHighlightColor: "transparent" }}
      />
    </footer>
  );
}
