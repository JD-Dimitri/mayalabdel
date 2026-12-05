"use client";

import { useState, useEffect, useCallback } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";
import VideoModal from "@/components/ui/VideoModal";
import LogoText from "@/components/ui/LogoText";
import withBrand from "@/components/ui/withBrand";

const IMAGES = [
  { src: "/images/piece-collection-images/1-coffret-losange-face.jpg",        alt: "Coffret losange Maya l'abdel® — face" },
  { src: "/images/piece-collection-images/2-coffret-losange-cote-gauche.jpg", alt: "Coffret losange Maya l'abdel® — côté gauche" },
  { src: "/images/piece-collection-images/3-coffret-losange-cote-droite.jpg", alt: "Coffret losange Maya l'abdel® — côté droit" },
  { src: "/images/piece-collection-images/4-coffret-bloc-face.jpg",           alt: "Coffret bloc Maya l'abdel® — face" },
];

export default function PieceDeCollectionPage() {
  const { currentLang } = useLanguage();
  const t = translations[currentLang]?.pieceDeCollection || translations.fr.pieceDeCollection;
  const isRtl = currentLang === "ar";

  const [lightbox, setLightbox] = useState(null);
  const [videoOpen, setVideoOpen] = useState(false);

  const open  = (i) => setLightbox(i);
  const close = () => setLightbox(null);
  const prev  = useCallback(() => setLightbox((i) => (i - 1 + IMAGES.length) % IMAGES.length), []);
  const next  = useCallback(() => setLightbox((i) => (i + 1) % IMAGES.length), []);

  useEffect(() => {
    if (lightbox === null) return;
    const onKey = (e) => {
      if (e.key === "ArrowLeft")  prev();
      if (e.key === "ArrowRight") next();
      if (e.key === "Escape")     close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, prev, next]);

  useEffect(() => {
    document.body.style.overflow = lightbox !== null ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [lightbox]);

  return (
    <>
      <style>{`
        .pc {
          font-family: var(--font-cormorant), Georgia, "Times New Roman", serif;
          background: #000;
          color: #fff;
          min-height: 100vh;
          padding: 0 28px 72px;
          text-align: center;
        }

        .pc-title {
          font-size: clamp(14.4px, 3.89vw, 27.36px);
          font-weight: 300;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #f5f0e8;
          margin: 0 0 40px;
          line-height: 1.1;
        }

        .pc-video-btn {
          border: 1.5px solid rgba(217, 163, 95, 0.7);
          border-radius: 9999px;
          padding: 3.75px 12.5px;
          font-size: 9px;
          font-style: italic;
          letter-spacing: 0.06em;
          color: #d9a35f;
          background: transparent;
          cursor: pointer;
          font-family: inherit;
          transition: border-color 0.4s, color 0.4s;
          margin-top: 48px;
        }
        .pc-video-btn:hover {
          border-color: #d9a35f;
          color: #fff;
        }

        /* Grille 2 × 2 */
        .pc-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: clamp(8px, 2vw, 20px);
          max-width: 860px;
          margin: 0 auto;
        }

        .pc-thumb {
          cursor: pointer;
          overflow: hidden;
          border: none;
          padding: 0;
          transition: transform 0.5s;
          display: block;
          width: 100%;
          aspect-ratio: 1 / 1;
          background: #0a0a0a;
        }

        .pc-thumb img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: transform 0.7s cubic-bezier(0.25, 0.46, 0.45, 0.94), opacity 0.5s;
        }


        .pc-thumb:hover img {
          transform: scale(1.04);
          opacity: 0.88;
        }

        /* ─── Lightbox ─── */
        .lb-overlay {
          position: fixed;
          inset: 0;
          z-index: 500;
          background: rgba(0, 0, 0, 0.94);
          backdrop-filter: blur(4px);
          display: flex;
          align-items: center;
          justify-content: center;
          animation: lb-in 0.28s ease both;
        }

        @keyframes lb-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }

        .lb-img-wrap {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          max-width: min(88vw, 88vh);
          max-height: min(88vw, 88vh);
        }

        .lb-img {
          display: block;
          max-width: min(88vw, 88vh);
          max-height: min(88vw, 88vh);
          width: auto;
          height: auto;
          object-fit: contain;
          border: 1px solid transparent;
          animation: lb-img-in 0.32s ease both;
        }

        @keyframes lb-img-in {
          from { opacity: 0; transform: scale(0.97); }
          to   { opacity: 1; transform: scale(1); }
        }

        /* Boutons navigation */
        .lb-arrow {
          position: fixed;
          top: 50%;
          transform: translateY(-50%);
          z-index: 510;
          background: rgba(0, 0, 0, 0.7);
          border: 1px solid rgba(217, 163, 95, 0.45);
          color: #d9a35f;
          width: 48px;
          height: 48px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          font-size: 20px;
          font-family: inherit;
          transition: background 0.3s, border-color 0.3s;
          line-height: 1;
        }

        .lb-arrow:hover {
          background: rgba(217, 163, 95, 0.12);
          border-color: #d9a35f;
        }

        .lb-arrow-left  { left: clamp(12px, 3vw, 40px); }
        .lb-arrow-right { right: clamp(12px, 3vw, 40px); }

        /* Bouton fermer */
        .lb-close {
          position: fixed;
          top: 20px;
          right: 20px;
          z-index: 510;
          background: rgba(0, 0, 0, 0.7);
          border: 1px solid rgba(217, 163, 95, 0.45);
          color: rgba(255, 255, 255, 0.75);
          width: 38px;
          height: 38px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          font-size: 18px;
          font-family: inherit;
          transition: border-color 0.3s, color 0.3s;
        }

        .lb-close:hover {
          border-color: #d9a35f;
          color: #d9a35f;
        }

        /* ─── Texte descriptif ─── */
        .pc-text-section {
          margin: 72px auto 0;
          max-width: 680px;
        }

        .pc-text-with-line {
          display: flex;
          align-items: stretch;
          gap: 28px;
          text-align: left;
        }

        .pc-vline {
          width: 1px;
          flex-shrink: 0;
          background: rgba(217, 163, 95, 0.7);
          margin-top: 0.38em;
          margin-bottom: 0.38em;
        }

        .pc-text-body {
          flex: 1;
        }

        .pc-body {
          font-style: italic;
          font-weight: 400;
          font-size: clamp(14px, 3.2vw, 18px);
          line-height: 2;
          color: rgba(248, 244, 236, 0.78);
          margin: 0 0 28px;
        }

        .pc-body:last-child {
          margin-bottom: 0;
        }

        .pc-body strong {
          font-weight: 400;
          font-style: italic;
          color: rgba(248, 244, 236, 0.95);
        }

        .pc-signature {
          margin-top: 52px;
          text-align: center;
        }

        .pc-sig-name {
          font-style: normal;
          font-weight: 600;
          font-size: clamp(14px, 3.8vw, 18px);
          letter-spacing: 0.12em;
          color: rgba(255, 255, 255, 0.88);
          margin: 0 0 8px;
        }

        .pc-sig-origin {
          font-style: italic;
          font-weight: 400;
          font-size: clamp(13px, 3.5vw, 17px);
          color: rgba(255, 255, 255, 0.55);
          margin: 0;
          letter-spacing: 0.08em;
        }

        /* Compteur */
        .lb-counter {
          position: fixed;
          bottom: 24px;
          left: 50%;
          transform: translateX(-50%);
          font-family: var(--font-cormorant), Georgia, serif;
          font-size: 13px;
          letter-spacing: 0.3em;
          color: rgba(217, 163, 95, 0.55);
          font-style: italic;
          z-index: 510;
        }

        /* ===== Réduction 1/16 des caractères chinois ===== */
        :lang(zh) .pc-title {
          font-size: clamp(13.5px, 3.65vw, 25.65px);
        }
        :lang(zh) .pc-video-btn {
          font-size: 8.44px;
        }
        :lang(zh) .pc-body {
          font-size: clamp(13.13px, 3vw, 16.88px);
        }
        :lang(zh) .pc-sig-name {
          font-size: clamp(13.13px, 3.56vw, 16.88px);
        }
        :lang(zh) .pc-sig-origin {
          font-size: clamp(12.19px, 3.28vw, 15.94px);
        }

        /* ===== Réduction 1/16 puis 1/18 supplémentaire des caractères coréens et japonais ===== */
        :lang(ko) .pc-title, :lang(ja) .pc-title {
          font-size: clamp(12.75px, 3.45vw, 24.23px);
        }
        :lang(ko) .pc-video-btn, :lang(ja) .pc-video-btn {
          font-size: 7.97px;
        }
        :lang(ko) .pc-body, :lang(ja) .pc-body {
          font-size: clamp(12.4px, 2.83vw, 15.94px);
        }
        :lang(ko) .pc-sig-name, :lang(ja) .pc-sig-name {
          font-size: clamp(12.4px, 3.36vw, 15.94px);
        }
        :lang(ko) .pc-sig-origin, :lang(ja) .pc-sig-origin {
          font-size: clamp(11.51px, 3.1vw, 15.05px);
        }
      `}</style>

      <section className="pc" dir={isRtl ? "rtl" : "ltr"}>
        <h1 className="pc-title">{t.title}</h1>

        {/* Grille 2 × 2 */}
        <div className="pc-grid">
          {IMAGES.map((img, i) => (
            <button
              key={i}
              className="pc-thumb"
              onClick={() => open(i)}
              aria-label={`Voir ${img.alt}`}
              type="button"
            >
              <img src={img.src} alt={img.alt} loading="lazy" />
            </button>
          ))}
        </div>

        {/* Texte descriptif */}
        <div className="pc-text-section">
          <div className="pc-text-with-line">
            <div className="pc-vline" />
            <div className="pc-text-body">
              <p className="pc-body">{t.bloc1}</p>
              <p className="pc-body">{t.bloc2}</p>
              {/* pre-line : retours à la ligne du français portés par des \n
                  dans translations.js ; les autres langues n'en ont pas. */}
              <p className="pc-body" style={{ whiteSpace: "pre-line" }}>
                {t.bloc3pre}{" "}
                <LogoText />
                {t.bloc3post}
              </p>
            </div>
          </div>

          <div className="pc-signature">
            <p className="pc-sig-name">{withBrand(t.signature)}</p>
            <p className="pc-sig-origin">{t.origin}</p>
          </div>

          <button className="pc-video-btn" type="button" onClick={() => setVideoOpen(true)}>
            {t.videoBtn}
          </button>
        </div>
      </section>

      {videoOpen && (
        <VideoModal src="/videos/video-coffres.mp4" onClose={() => setVideoOpen(false)} />
      )}

      {/* ─── Lightbox ─── */}
      {lightbox !== null && (
        <div className="lb-overlay" onClick={close} role="dialog" aria-modal="true">

          <div className="lb-img-wrap" onClick={(e) => e.stopPropagation()}>
            <img
              key={lightbox}
              className="lb-img"
              src={IMAGES[lightbox].src}
              alt={IMAGES[lightbox].alt}
            />
          </div>

          <button
            className="lb-arrow lb-arrow-left"
            onClick={(e) => { e.stopPropagation(); prev(); }}
            aria-label="Image précédente"
            type="button"
          >
            ‹
          </button>

          <button
            className="lb-arrow lb-arrow-right"
            onClick={(e) => { e.stopPropagation(); next(); }}
            aria-label="Image suivante"
            type="button"
          >
            ›
          </button>

          <button
            className="lb-close"
            onClick={close}
            aria-label="Fermer"
            type="button"
          >
            ×
          </button>

          <p className="lb-counter">
            {lightbox + 1} / {IMAGES.length}
          </p>
        </div>
      )}
    </>
  );
}
