"use client";

import { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";
import withBrand from "@/components/ui/withBrand";
import VideoModal from "@/components/ui/VideoModal";

export default function PropolisOriginellePage() {
  const { currentLang } = useLanguage();
  const [videoOpen, setVideoOpen] = useState(false);
  const t = translations[currentLang]?.propolisOriginelle || translations.fr.propolisOriginelle;
  const isRtl = currentLang === "ar";

  return (
    <>
      <style>{`
        .po {
          font-family: var(--font-cormorant), Georgia, "Times New Roman", serif;
          background: #000;
          color: #fff;
          text-align: center;
          /* Reference /residence : 72px entre le bouton video et le footer,
             valeur commune a toutes les pages editoriales du site. */
          padding: 0 28px 72px;
        }

        .po-title {
          font-size: clamp(14.4px, 3.89vw, 27.36px);
          font-weight: 300;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: rgba(248, 244, 236, 0.78);
          font-style: normal;
          margin: 0 0 48px;
          line-height: 1.1;
        }

        .po-image-wrap {
          display: flex;
          justify-content: center;
          margin-bottom: 64px;
        }

        .po-image {
          width: min(420px, 88vw);
          height: auto;
          display: block;
          border: 1px solid transparent;
        }


        .po-block {
          max-width: 520px;
          margin: 0 auto 52px;
        }

        .po-body {
          font-style: italic;
          font-weight: 400;
          font-size: clamp(14px, 3.2vw, 18px);
          line-height: 2;
          color: rgba(248, 244, 236, 0.78);
        }

        .po-body-gold {
          font-style: italic;
          font-weight: 400;
          font-size: clamp(14px, 3.2vw, 18px);
          line-height: 2;
          color: rgba(248, 244, 236, 0.78);
        }

        .po-video-btn {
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
          margin-top: 12px;
        }
        .po-video-btn:hover {
          border-color: #d9a35f;
          color: #fff;
        }

        @media (max-width: 600px) {
          .po-block { max-width: 100%; }
          /* Reduction d'un quart en version mobile (x 3/4) :
             350 -> 262.5 px et 73,33 -> 55 vw. La regle de base
             min(420px, 88vw), qui gouverne au-dela de 600 px, est inchangee. */
          .po-image { width: min(262.5px, 55vw); }
        }

        /* ===== Réduction 1/16 des caractères chinois ===== */
        :lang(zh) .po-title {
          font-size: clamp(13.5px, 3.65vw, 25.65px);
        }
        :lang(zh) .po-body,
        :lang(zh) .po-body-gold {
          font-size: clamp(13.13px, 3vw, 16.88px);
        }
        :lang(zh) .po-video-btn {
          font-size: 8.44px;
        }

        /* ===== Réduction 1/16 puis 1/18 supplémentaire des caractères coréens et japonais ===== */
        :lang(ko) .po-title, :lang(ja) .po-title {
          font-size: clamp(12.75px, 3.45vw, 24.23px);
        }
        :lang(ko) .po-body, :lang(ja) .po-body,
        :lang(ko) .po-body-gold, :lang(ja) .po-body-gold {
          font-size: clamp(12.4px, 2.83vw, 15.94px);
        }
        :lang(ko) .po-video-btn, :lang(ja) .po-video-btn {
          font-size: 7.97px;
        }
      `}</style>

      <section className="po" dir={isRtl ? "rtl" : "ltr"}>

        <h1 className="po-title">{t.title}</h1>

        <div className="po-image-wrap">
          <img
            className="po-image"
            // propolis.png = photo propolis-brute.png fournie (4000 px, 9 Mo),
            // ramenée à 1200 px en PNG sans perte ; ancienne image sauvegardée.
            src="/images/propolis-images/propolis.png?v=20261206"
            alt="Propolis brute Maya l'abdel® — Île de La Réunion"
          />
        </div>

        <div className="po-block">
          <p className="po-body">
            {t.bloc1.map((line, i) => (
              <span key={i}>
                {withBrand(line)}
                {i < t.bloc1.length - 1 && <br />}
              </span>
            ))}
          </p>
        </div>

        <div className="po-block">
          <p className="po-body-gold">
            {t.bloc2.map((line, i) => (
              <span key={i}>
                {withBrand(line)}
                {i < t.bloc2.length - 1 && <br />}
              </span>
            ))}
          </p>
        </div>

        <div className="po-block">
          <p className="po-body">
            {t.bloc3.map((line, i) => (
              <span key={i}>
                {withBrand(line)}
                {i < t.bloc3.length - 1 && <br />}
              </span>
            ))}
          </p>
        </div>

        <div>
          <button className="po-video-btn" type="button" onClick={() => setVideoOpen(true)}>{t.videoBtn}</button>
        </div>

      </section>

      {videoOpen && (
        <VideoModal
          src="/images/videos/video-ruches-tronc.mp4?v=20261206"
          onClose={() => setVideoOpen(false)}
        />
      )}
    </>
  );
}
