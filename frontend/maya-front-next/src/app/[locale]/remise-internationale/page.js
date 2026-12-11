"use client";

import { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";
import VideoModal from "@/components/ui/VideoModal";
import withBrand from "@/components/ui/withBrand";

export default function RemiseInternationaleHauteAttentionPage() {
  const { currentLang } = useLanguage();
  const t = translations[currentLang]?.whiteGlove || translations.fr.whiteGlove;
  const isRtl = currentLang === "ar";
  const [videoOpen, setVideoOpen] = useState(false);

  return (
    <>
      <style>{`
        .wg {
          font-family: var(--font-cormorant), Georgia, "Times New Roman", serif;
          background: #000;
          color: #fff;
          text-align: center;
          padding: 0 28px 72px;
        }

        .wg-title {
          font-size: clamp(15px, 3.5vw, 19px);
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: rgba(248, 244, 236, 0.78);
          margin: 0 0 48px;
        }

        .wg-block {
          max-width: 480px;
          margin: 0 auto 48px;
        }

        .wg-body {
          font-style: italic;
          font-weight: 400;
          font-size: clamp(14px, 3.2vw, 18px);
          line-height: 2;
          color: rgba(248, 244, 236, 0.78);
        }

        .wg-map {
          width: min(360px, 80vw);
          height: auto;
          display: block;
          margin: 0 auto 48px;
          opacity: 0.88;
        }


        .wg-signature {
          font-style: italic;
          font-size: clamp(14px, 3.2vw, 18px);
          color: rgba(248, 244, 236, 0.78);
          line-height: 2;
          margin: 0 0 8px;
        }

        /* 11/12 : « Since 2007 » écrit comme le texte du site (italique, sans majuscules forcées). */
        .wg-since {
          font-style: italic;
          font-weight: 400;
          font-size: clamp(14px, 3.2vw, 18px);
          line-height: 2;
          color: rgba(248, 244, 236, 0.78);
          margin: 0 0 48px;
        }

        .wg-video-btn {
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
        }
        .wg-video-btn:hover {
          border-color: #d9a35f;
          color: #fff;
        }

        /* ===== Réduction 1/16 des caractères chinois ===== */
        :lang(zh) .wg-title {
          font-size: clamp(14.06px, 3.28vw, 17.81px);
        }
        :lang(zh) .wg-body,
        :lang(zh) .wg-signature {
          font-size: clamp(13.13px, 3vw, 16.88px);
        }
        :lang(zh) .wg-since {
          font-size: clamp(13.13px, 3vw, 16.88px);
        }
        :lang(zh) .wg-video-btn {
          font-size: 8.44px;
        }

        /* ===== Réduction 1/16 puis 1/18 supplémentaire des caractères coréens et japonais ===== */
        :lang(ko) .wg-title, :lang(ja) .wg-title {
          font-size: clamp(13.28px, 3.1vw, 16.82px);
        }
        :lang(ko) .wg-body, :lang(ja) .wg-body,
        :lang(ko) .wg-signature, :lang(ja) .wg-signature {
          font-size: clamp(12.4px, 2.83vw, 15.94px);
        }
        :lang(ko) .wg-since, :lang(ja) .wg-since {
          font-size: clamp(12.4px, 2.83vw, 15.94px);
        }
        :lang(ko) .wg-video-btn, :lang(ja) .wg-video-btn {
          font-size: 7.97px;
        }
      `}</style>

      <section className="wg" dir={isRtl ? "rtl" : "ltr"}>

        <h1 className="wg-title">{t.title}</h1>

        <div className="wg-block">
          <p className="wg-body">
            {t.bloc1.map((line, i) => (
              <span key={i}>
                {withBrand(line)}
                {i < t.bloc1.length - 1 && <br />}
              </span>
            ))}
          </p>
        </div>

        <div className="wg-block">
          <p className="wg-body">
            {t.bloc2.map((line, i) => (
              <span key={i}>
                {withBrand(line)}
                {i < t.bloc2.length - 1 && <br />}
              </span>
            ))}
          </p>
        </div>

        <img
          className="wg-map"
          src="/images/white-glove-images/world-map.png"
          alt="Maya l'abdel® — Livraison internationale haute attention"
        />

        <p className="wg-signature">
          {t.signatureLine1}
          <br />
          {t.signatureLine2}
        </p>
        <p className="wg-since">{t.since}</p>

        <div>
          <button className="wg-video-btn" type="button" onClick={() => setVideoOpen(true)}>
            {t.videoBtn}
          </button>
        </div>

      </section>

      {videoOpen && (
        <VideoModal src="/videos/white-glove-delivery.mp4" onClose={() => setVideoOpen(false)} />
      )}
    </>
  );
}
