"use client";

import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";

export default function QuintessenceBotaniquePage() {
  const { currentLang } = useLanguage();
  const t = translations[currentLang]?.quintessenceBotanique || translations.fr.quintessenceBotanique;
  const isRtl = currentLang === "ar";

  return (
    <>
      <style>{`
        .qb {
          font-family: var(--font-cormorant), Georgia, "Times New Roman", serif;
          background: #000;
          color: #fff;
          text-align: center;
        }

        .qb-hero {
          padding: 0 clamp(20px, 6vw, 64px) clamp(28px, 4.5vw, 44px);
          position: relative;
        }
        .qb-hero::before {
          content: "";
          position: absolute;
          inset: 0;
          background: radial-gradient(ellipse 70% 55% at 50% 0%,
            rgba(217,163,95,0.055) 0%, transparent 70%);
          pointer-events: none;
        }
        .qb-h1 {
          /* Titre « Sources Botaniques d'Exception » diminué (06/12/2026) : 80 % de la taille des titres
             de page sur ordinateur ; minimum mobile inchangé pour rester lisible */
          font-size: clamp(14.4px, 3.11vw, 21.89px);
          font-weight: 300;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          line-height: 1.1;
          margin: 0;
          color: #f5f0e8;
        }

        .qb-grid-wrap {
          max-width: 1180px;
          margin: 0 auto;
          padding: 0 clamp(16px, 5vw, 48px) 96px;
        }
        .qb-grid {
          display: flex;
          flex-direction: column;
        }

        .qb-card {
          padding: clamp(24px, 3.33vw, 37.33px) clamp(20px, 3.5vw, 40px);
          display: flex;
          flex-direction: column;
          align-items: stretch;
          border-top: 1px solid rgba(217,163,95,0.10);
        }
        .qb-card:first-child {
          border-top: none;
        }
        .qb-card-name {
          font-size: clamp(14.6px, 2.74vw, 18.9px);
          font-weight: 400;
          font-style: italic;
          letter-spacing: 0.04em;
          color: rgba(248,244,236,0.95);
          margin: 0 0 16px;
          line-height: 1.4;
          text-align: right;
        }
        .qb-card-desc {
          font-size: clamp(14px, 3.2vw, 18px);
          font-style: italic;
          font-weight: 400;
          line-height: 2;
          color: rgba(248,244,236,0.78);
          margin: 0;
          white-space: pre-line;
          text-align: center;
        }

        .qb-signature {
          padding: clamp(16px, 2.5vw, 26px) clamp(20px, 6vw, 64px) 0;
          border-top: 1px solid rgba(217,163,95,0.10);
        }
        .qb-sig-label {
          font-size: clamp(15px, 3.5vw, 20px);
          letter-spacing: 0.08em;
          color: rgba(245,240,232,0.72);
          margin: 0 0 32px;
          font-style: italic;
          font-weight: 400;
        }
        .qb-sig-body {
          max-width: 480px;
          margin: 0 auto 53.33px;
          font-size: clamp(14px, 3.2vw, 18px);
          font-style: italic;
          font-weight: 400;
          line-height: 2;
          color: rgba(255,255,255,0.82);
          white-space: pre-line;
        }

        .qb-oblique-outer {
          display: inline-flex;
          flex-direction: column;
          align-items: flex-start;
          margin-bottom: 72px;
        }
        .qb-oblique-item {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: clamp(14px, 3.2vw, 18px);
          letter-spacing: 0.10em;
          font-style: italic;
          line-height: 1.8;
          color: rgba(245,240,232,0.55);
          white-space: nowrap;
          /* Décalage en escalier qui s'estompe progressivement quand l'écran perd
             en largeur, pour redevenir une liste verticale bien alignée en mobile */
          padding-left: calc(var(--stair-i, 0) * clamp(0px, 2.6vw, 26px));
        }
        .qb-oblique-dot {
          width: 3px;
          height: 3px;
          border-radius: 50%;
          background: rgba(245,240,232,0.45);
          flex-shrink: 0;
        }

        /* ===== Réduction 1/16 des caractères chinois ===== */
        :lang(zh) .qb-h1 {
          font-size: clamp(13.5px, 2.92vw, 20.52px);
        }
        :lang(zh) .qb-card-name {
          font-size: clamp(13.69px, 2.57vw, 17.72px);
        }
        :lang(zh) .qb-card-desc,
        :lang(zh) .qb-sig-body,
        :lang(zh) .qb-oblique-item {
          font-size: clamp(13.13px, 3vw, 16.88px);
        }
        :lang(zh) .qb-sig-label {
          font-size: clamp(14.06px, 3.28vw, 18.75px);
        }

        /* ===== Réduction 1/16 puis 1/18 supplémentaire des caractères coréens et japonais ===== */
        :lang(ko) .qb-h1, :lang(ja) .qb-h1 {
          font-size: clamp(12.75px, 2.76vw, 19.38px);
        }
        :lang(ko) .qb-card-name, :lang(ja) .qb-card-name {
          font-size: clamp(12.93px, 2.43vw, 16.73px);
        }
        :lang(ko) .qb-card-desc, :lang(ja) .qb-card-desc,
        :lang(ko) .qb-sig-body, :lang(ja) .qb-sig-body,
        :lang(ko) .qb-oblique-item, :lang(ja) .qb-oblique-item {
          font-size: clamp(12.4px, 2.83vw, 15.94px);
        }
        :lang(ko) .qb-sig-label, :lang(ja) .qb-sig-label {
          font-size: clamp(13.28px, 3.1vw, 17.71px);
        }
      `}</style>

      <div className="qb" dir={isRtl ? "rtl" : "ltr"}>
        <header className="qb-hero">
          <h1 className="qb-h1">{t.title}</h1>
        </header>

        <section className="qb-grid-wrap">
          <div className="qb-grid">
            {t.essences.map((e, i) => (
              <article key={i} className="qb-card">
                <h2 className="qb-card-name">{e.name}</h2>
                <p className="qb-card-desc">{e.desc}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="qb-signature">
          <p className="qb-sig-label">{t.sigLabel}</p>
          <p className="qb-sig-body">{t.sigBody}</p>

          <div style={{ display: "flex", justifyContent: "center" }}>
            <div className="qb-oblique-outer">
              {t.oblique.map((item, i) => (
                <span
                  key={i}
                  className="qb-oblique-item"
                  style={{ "--stair-i": i }}
                >
                  <span className="qb-oblique-dot" />
                  {item}
                </span>
              ))}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
