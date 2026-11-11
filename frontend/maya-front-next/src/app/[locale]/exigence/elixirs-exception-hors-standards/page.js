"use client";

import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";

export default function ElixirsExceptionPage() {
  const { currentLang } = useLanguage();
  const t = translations[currentLang]?.elixirsHorsStandards || translations.fr.elixirsHorsStandards;
  const fr = translations.fr.elixirsHorsStandards;
  const dir = currentLang === "ar" ? "rtl" : "ltr";

  // Repli sur le texte FR tant que l'intro n'est pas traduite dans les autres langues
  const heroIntro     = t.heroIntro     || fr.heroIntro;
  const heroSubtitle  = t.heroSubtitle  || fr.heroSubtitle;
  const heroBloc2     = t.heroBloc2     || fr.heroBloc2;

  return (
    <>
      <style>{`
        .ee {
          font-family: var(--font-cormorant), Georgia, "Times New Roman", serif;
          background: #000;
          color: #fff;
          min-height: 100vh;
          text-align: center;
        }

        /* ── HERO ── */
        .ee-hero {
          padding: 0 clamp(20px, 6vw, 64px) clamp(42px, 6.75vw, 66px);
          position: relative;
        }
        .ee-hero::before {
          content: "";
          position: absolute;
          inset: 0;
          background: radial-gradient(ellipse 70% 55% at 50% 0%,
            rgba(217,163,95,0.055) 0%, transparent 70%);
          pointer-events: none;
        }
        .ee-surtitle {
          font-size: clamp(11px, 2.2vw, 13px);
          letter-spacing: 0.42em;
          text-transform: uppercase;
          color: rgba(248,244,236,0.78);
          margin: 0 0 24px;
          font-style: normal;
          font-weight: 400;
        }
        .ee-h1 {
          font-size: clamp(14.4px, 3.89vw, 27.36px);
          font-weight: 300;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          line-height: 1.1;
          margin: 0 0 32px;
          color: rgba(248,244,236,0.78);
        }
        .ee-star {
          display: block;
          color: rgba(244,199,124,0.70);
          font-size: 13px;
          filter: drop-shadow(0 0 7px rgba(244,199,124,0.45));
          margin: 0 0 28px;
        }
        .ee-hero-sub {
          font-size: clamp(14px, 3vw, 17px);
          font-style: italic;
          color: rgba(248,244,236,0.78);
          letter-spacing: 0.04em;
          max-width: 500px;
          margin: 0 auto;
          line-height: 1.85;
        }

        /* ===== Réduction 1/16 des caractères chinois ===== */
        :lang(zh) .ee-surtitle {
          font-size: clamp(10.31px, 2.06vw, 12.19px);
        }
        :lang(zh) .ee-h1 {
          font-size: clamp(13.5px, 3.65vw, 25.65px);
        }
        :lang(zh) .ee-star {
          font-size: 12.19px;
        }
        :lang(zh) .ee-hero-sub {
          font-size: clamp(13.13px, 2.81vw, 15.94px);
        }

        /* ===== Réduction 1/16 puis 1/18 supplémentaire des caractères coréens et japonais ===== */
        :lang(ko) .ee-surtitle, :lang(ja) .ee-surtitle {
          font-size: clamp(9.74px, 1.95vw, 11.51px);
        }
        :lang(ko) .ee-h1, :lang(ja) .ee-h1 {
          font-size: clamp(12.75px, 3.45vw, 24.23px);
        }
        :lang(ko) .ee-star, :lang(ja) .ee-star {
          font-size: 11.51px;
        }
        :lang(ko) .ee-hero-sub, :lang(ja) .ee-hero-sub {
          font-size: clamp(12.4px, 2.66vw, 15.05px);
        }
      `}</style>

      <div className="ee" dir={dir}>
        {/* ══ HERO ══ */}
        <header className="ee-hero">
          <h1 className="ee-h1">{t.pageTitle}</h1>

          {heroIntro.map((bloc, i) => (
            <p className="ee-hero-sub" key={`intro-${i}`} style={{ marginBottom: "28px", whiteSpace: "pre-line" }}>
              {bloc}
            </p>
          ))}

          <p className="ee-surtitle" style={{ marginTop: "40px" }}>{heroSubtitle}</p>

          {heroBloc2.map((bloc, i) => (
            <p className="ee-hero-sub" key={`bloc2-${i}`} style={{ marginBottom: "28px", whiteSpace: "pre-line" }}>
              {bloc}
            </p>
          ))}
        </header>
      </div>
    </>
  );
}
