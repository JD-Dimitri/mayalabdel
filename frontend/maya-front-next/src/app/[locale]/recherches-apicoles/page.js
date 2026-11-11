"use client";

import { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";
import LuxuryTextModal from "@/components/ui/LuxuryTextModal";
import withBrand from "@/components/ui/withBrand";

export default function RecherchesApicolesPage() {
  const { currentLang } = useLanguage();
  const t = translations[currentLang]?.recherchesApicoles || translations.fr.recherchesApicoles;
  const isRtl = currentLang === "ar";
  const [modalIndex, setModalIndex] = useState(null);
  const activeSection = modalIndex !== null ? t.sections[modalIndex] : null;

  return (
    <>
      <style>{`
        .ra {
          font-family: var(--font-cormorant), Georgia, "Times New Roman", serif;
          background: #000;
          color: #fff;
          text-align: center;
          padding: 0 28px 72px;
        }

        .ra-intro {
          max-width: 560px;
          margin: 0 auto 48px;
        }

        .ra-intro-p {
          font-style: italic;
          font-weight: 400;
          font-size: clamp(14px, 3.2vw, 18px);
          line-height: 2;
          color: rgba(255, 255, 255, 0.85);
          margin: 0 0 20px;
        }

        .ra-bullet {
          margin-inline-end: 0.35em;
        }

        .ra-list {
          max-width: 420px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 28px;
        }

        .ra-item-title-btn {
          display: block;
          width: 100%;
          background: transparent;
          border: none;
          cursor: pointer;
          font-family: inherit;
          padding: 0;
          text-align: start;
          transition: opacity 0.4s;
        }
        .ra-item-title-btn:hover {
          opacity: 0.78;
        }

        .ra-item-title {
          display: block;
          font-size: clamp(10px, 2.4vw, 13.33px);
          font-weight: 600;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          line-height: 1.35;
          color: #f4c77c;
        }

        /* ===== Réduction 1/16 des caractères chinois ===== */
        :lang(zh) .ra-intro-p {
          font-size: clamp(13.13px, 3vw, 16.88px);
        }
        :lang(zh) .ra-item-title {
          font-size: clamp(9.38px, 2.25vw, 12.5px);
        }

        /* ===== Réduction 1/16 puis 1/18 supplémentaire des caractères coréens et japonais ===== */
        :lang(ko) .ra-intro-p, :lang(ja) .ra-intro-p {
          font-size: clamp(12.4px, 2.83vw, 15.94px);
        }
        :lang(ko) .ra-item-title, :lang(ja) .ra-item-title {
          font-size: clamp(8.85px, 2.13vw, 11.8px);
        }
      `}</style>

      <section className="ra" dir={isRtl ? "rtl" : "ltr"}>
        <div className="ra-intro">
          {t.intro.map((stanza, stanzaIndex) => (
            <p key={stanzaIndex} className="ra-intro-p">
              {stanza.map((line, lineIndex) => (
                <span key={lineIndex}>
                  {withBrand(line)}
                  {lineIndex < stanza.length - 1 && <br />}
                </span>
              ))}
            </p>
          ))}
        </div>

        <div className="ra-list">
          {t.sections.map((section, index) => (
            <button
              type="button"
              key={index}
              className="ra-item-title-btn"
              onClick={() => setModalIndex(index)}
            >
              <span className="ra-item-title">
                <span className="ra-bullet">.</span>
                {section.title}
              </span>
            </button>
          ))}
        </div>
      </section>

      {activeSection && (
        <LuxuryTextModal
          title={activeSection.subtitle}
          paragraphs={activeSection.paragraphs}
          closeLabel={t.closeLabel}
          dir={isRtl ? "rtl" : "ltr"}
          onClose={() => setModalIndex(null)}
          showBeeCameo={modalIndex === 1}
        />
      )}
    </>
  );
}
