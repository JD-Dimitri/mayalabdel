"use client";

import { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";
import VideoModal from "@/components/ui/VideoModal";
import withBrand from "@/components/ui/withBrand";

export default function CollectionsMillesimesPage() {
  const { currentLang } = useLanguage();
  const t = translations[currentLang]?.collectionsMillesimes || translations.fr.collectionsMillesimes;
  const isRtl = currentLang === "ar";
  const [videoOpen, setVideoOpen] = useState(false);

  const blocs = [t.bloc1, t.bloc2, t.bloc3, t.bloc4];

  return (
    <>
      <style>{`
        .cm {
          font-family: var(--font-cormorant), Georgia, "Times New Roman", serif;
          background: #000;
          color: #fff;
          text-align: center;
          padding: 0 28px 72px;
        }

        .cm-title {
          font-size: clamp(14.4px, 3.89vw, 27.36px);
          font-weight: 300;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: rgba(248, 244, 236, 0.78);
          margin: 0 0 48px;
          line-height: 1.1;
        }

        .cm-block {
          max-width: 520px;
          margin: 0 auto 40px;
        }

        .cm-body {
          font-style: italic;
          font-weight: 400;
          font-size: clamp(14px, 3.2vw, 18px);
          line-height: 2;
          color: rgba(248, 244, 236, 0.78);
        }


        .cm-tagline {
          font-style: italic;
          font-weight: 400;
          font-size: clamp(15px, 3.5vw, 20px);
          line-height: 1.95;
          color: rgba(248, 244, 236, 0.78);
        }

        .cm-video-btn {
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
        .cm-video-btn:hover {
          border-color: #d9a35f;
          color: #fff;
        }

        .cm-product-img {
          width: min(280px, 62vw);
          height: auto;
          display: block;
          margin: 0 auto 40px;
        }

        @media (max-width: 600px) {
          .cm-block { max-width: 100%; }
        }

        /* ===== Réduction 1/16 des caractères chinois ===== */
        :lang(zh) .cm-title {
          font-size: clamp(13.5px, 3.65vw, 25.65px);
        }
        :lang(zh) .cm-body {
          font-size: clamp(13.13px, 3vw, 16.88px);
        }
        :lang(zh) .cm-tagline {
          font-size: clamp(14.06px, 3.28vw, 18.75px);
        }
        :lang(zh) .cm-video-btn {
          font-size: 8.44px;
        }

        /* ===== Réduction 1/16 puis 1/18 supplémentaire des caractères coréens et japonais ===== */
        :lang(ko) .cm-title, :lang(ja) .cm-title {
          font-size: clamp(12.75px, 3.45vw, 24.23px);
        }
        :lang(ko) .cm-body, :lang(ja) .cm-body {
          font-size: clamp(12.4px, 2.83vw, 15.94px);
        }
        :lang(ko) .cm-tagline, :lang(ja) .cm-tagline {
          font-size: clamp(13.28px, 3.1vw, 17.71px);
        }
        :lang(ko) .cm-video-btn, :lang(ja) .cm-video-btn {
          font-size: 7.97px;
        }
      `}</style>

      <section className="cm" dir={isRtl ? "rtl" : "ltr"}>

        <img
          className="cm-product-img"
          src="/images/endemic-cinammon/Endemic-Cinnamon-Honey-.png"
          alt={t.title}
        />

        <h1 className="cm-title">{t.title}</h1>

        {blocs.map((bloc, bi) => (
          <div className="cm-block" key={bi}>
            <p className="cm-body">
              {bloc.map((line, i) => (
                <span key={i}>
                  {withBrand(line)}
                  {i < bloc.length - 1 && <br />}
                </span>
              ))}
            </p>
          </div>
        ))}

        <div className="cm-block">
          <p className="cm-tagline">
            {t.tagline.map((line, i) => (
              <span key={i}>
                {withBrand(line)}
                {i < t.tagline.length - 1 && <br />}
              </span>
            ))}
          </p>
        </div>

        <div>
          <button className="cm-video-btn" type="button" onClick={() => setVideoOpen(true)}>
            {t.videoBtn}
          </button>
        </div>

      </section>

      {videoOpen && (
        <VideoModal src="/videos/cinnamon-honey-video.mp4" onClose={() => setVideoOpen(false)} />
      )}
    </>
  );
}
