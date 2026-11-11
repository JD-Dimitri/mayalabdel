"use client";

import { useState, useEffect, useRef } from "react";
import { useLanguage } from "@/context/LanguageContext";

export default function LanguageSwitcher({ size }) {
  const { currentLang, setCurrentLang, languages } = useLanguage();
  const [open, setOpen] = useState(false);
  const autoCloseTimer = useRef(null);

  const currentLanguage =
    languages.find((language) => language.code === currentLang) || languages[0];

  function openDropdown() {
    clearTimeout(autoCloseTimer.current);
    setOpen(true);
    autoCloseTimer.current = setTimeout(() => setOpen(false), 10000);
  }

  function closeDropdown() {
    clearTimeout(autoCloseTimer.current);
    setOpen(false);
  }

  function handleLanguageChange(code) {
    setCurrentLang(code);
    closeDropdown();
  }

  useEffect(() => () => clearTimeout(autoCloseTimer.current), []);

  // Variante à taille fixe (identique à tous les paliers d'écran), utilisée
  // dans le panneau de texte : pas de distinction mobile/tablette/PC.
  if (size) {
    const dropdownTop = size + 5;

    return (
      <div className="relative z-[120]">
        <button
          type="button"
          onClick={() => (open ? closeDropdown() : openDropdown())}
          aria-label="Changer de langue"
          style={{ height: size, width: size }}
          className="flex items-center justify-center overflow-hidden rounded-full border border-[#d9a35f]/80 bg-black/85 shadow-[0_0_10px_rgba(217,163,95,0.45)] transition duration-500 hover:scale-105 hover:border-[#f4c77c]"
        >
          <img
            src={currentLanguage.flag}
            alt={currentLanguage.label}
            className="h-full w-full rounded-full object-cover"
          />
        </button>

        <div
          style={{ top: dropdownTop }}
          className={`absolute left-[-8px] flex flex-col gap-1 rounded-full bg-black/95 p-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.6)] transition-all duration-700 ${
            open
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none -translate-y-2 opacity-0"
          }`}
        >
          {languages
            .filter((language) => language.code !== currentLang)
            .map((language) => (
              <button
                key={language.code}
                type="button"
                onClick={() => handleLanguageChange(language.code)}
                aria-label={language.label}
                style={{ height: size, width: size }}
                className="flex items-center justify-center overflow-hidden rounded-full border border-[#d9a35f]/65 bg-black/90 shadow-[0_0_8px_rgba(217,163,95,0.35)] transition duration-500 hover:scale-105 hover:border-[#f4c77c]"
              >
                <img
                  src={language.flag}
                  alt={language.label}
                  className="h-full w-full rounded-full object-cover"
                />
              </button>
            ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-[120]">
      {/* ROND PRINCIPAL — PC + MOBILE */}
      <button
        type="button"
        onClick={() => (open ? closeDropdown() : openDropdown())}
        aria-label="Changer de langue"
        className="
          flex h-[14px] w-[14px] items-center justify-center overflow-hidden rounded-full
          border border-[#d9a35f]/80 bg-black/85
          shadow-[0_0_10px_rgba(217,163,95,0.45)]
          transition duration-500 hover:scale-105 hover:border-[#f4c77c]
          min-[857px]:h-[19px] min-[857px]:w-[19px]
        "
      >
        <img
          src={currentLanguage.flag}
          alt={currentLanguage.label}
          className="h-full w-full rounded-full object-cover"
        />
      </button>

      {/* DÉPLOIEMENT MOBILE / TABLETTE — VERTICAL */}
      <div
        className={`
          absolute left-[-8px] top-[19px] flex flex-col gap-1
          rounded-full bg-black/95 p-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.6)]
          transition-all duration-700 min-[857px]:hidden
          ${
            open
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none -translate-y-2 opacity-0"
          }
        `}
      >
        {languages
          .filter((language) => language.code !== currentLang)
          .map((language) => (
            <button
              key={language.code}
              type="button"
              onClick={() => handleLanguageChange(language.code)}
              aria-label={language.label}
              className="
                flex h-[14px] w-[14px] items-center justify-center overflow-hidden rounded-full
                border border-[#d9a35f]/65 bg-black/90
                shadow-[0_0_8px_rgba(217,163,95,0.35)]
                transition duration-500 hover:scale-105 hover:border-[#f4c77c]
              "
            >
              <img
                src={language.flag}
                alt={language.label}
                className="h-full w-full rounded-full object-cover"
              />
            </button>
          ))}
      </div>

      {/* DÉPLOIEMENT PC — VERTICAL */}
      <div
        className={`
          absolute left-[-8px] top-[22.33px] hidden flex-col gap-1
          rounded-full bg-black/95 p-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.6)]
          transition-all duration-700 min-[857px]:flex
          ${
            open
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none -translate-y-2 opacity-0"
          }
        `}
      >
        {languages
          .filter((language) => language.code !== currentLang)
          .map((language) => (
            <button
              key={language.code}
              type="button"
              onClick={() => handleLanguageChange(language.code)}
              aria-label={language.label}
              className="
                flex h-[19px] w-[19px] items-center justify-center overflow-hidden rounded-full
                border border-[#d9a35f]/65 bg-black/90
                shadow-[0_0_8px_rgba(217,163,95,0.35)]
                transition duration-500 hover:scale-105 hover:border-[#f4c77c]
              "
            >
              <img
                src={language.flag}
                alt={language.label}
                className="h-full w-full rounded-full object-cover"
              />
            </button>
          ))}
      </div>
    </div>
  );
}
