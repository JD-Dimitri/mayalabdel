"use client";

import { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";
import VideoModal from "@/components/ui/VideoModal";
import withBrand from "@/components/ui/withBrand";

export default function HeritagePage() {
  const { currentLang } = useLanguage();
  const t = translations[currentLang]?.heritage || translations.fr.heritage;
  const isRtl = currentLang === "ar";
  const [videoOpen, setVideoOpen] = useState(false);

  return (
    <>
      <style>{`
        .hr {
          font-family: var(--font-cormorant), Georgia, "Times New Roman", serif;
          background: #000;
          color: #fff;
          text-align: center;
          padding: 0 28px 72px;
        }

        .hr-block {
          max-width: 540px;
          margin: 0 auto 48px;
        }

        .hr-body {
          font-style: italic;
          font-weight: 400;
          font-size: clamp(14px, 3.2vw, 18px);
          line-height: 2;
          color: rgba(248, 244, 236, 0.78);
        }

        .hr-list-wrap {
          display: flex;
          justify-content: center;
          margin-bottom: 48px;
        }

        .hr-list {
          display: inline-block;
          max-width: 460px;
          margin: 0;
          list-style: none;
          padding: 0;
          text-align: left;
        }

        .hr-list-item {
          display: flex;
          align-items: center;
          gap: 10px;
          font-style: italic;
          font-weight: 400;
          font-size: clamp(14px, 3.2vw, 18px);
          line-height: 2;
          color: rgba(248, 244, 236, 0.78);
          margin-bottom: 14px;
          text-align: left;
        }

        .hr-list-dot {
          width: 2.67px;
          height: 2.67px;
          border-radius: 50%;
          background: #f5f0e8;
          flex-shrink: 0;
        }


        .hr-video-btn {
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
        .hr-video-btn:hover {
          border-color: #d9a35f;
          color: #fff;
        }

        @media (max-width: 600px) {
          .hr-block, .hr-list { max-width: 100%; }
        }

        /* ===== Réduction 1/16 des caractères chinois ===== */
        :lang(zh) .hr-body {
          font-size: clamp(13.13px, 3vw, 16.88px);
        }
        :lang(zh) .hr-list-item {
          font-size: clamp(13.13px, 3vw, 16.88px);
        }
        :lang(zh) .hr-video-btn {
          font-size: 8.44px;
        }

        /* ===== Réduction 1/16 puis 1/18 supplémentaire des caractères coréens et japonais ===== */
        :lang(ko) .hr-body, :lang(ja) .hr-body {
          font-size: clamp(12.4px, 2.83vw, 15.94px);
        }
        :lang(ko) .hr-list-item, :lang(ja) .hr-list-item {
          font-size: clamp(12.4px, 2.83vw, 15.94px);
        }
        :lang(ko) .hr-video-btn, :lang(ja) .hr-video-btn {
          font-size: 7.97px;
        }
      `}</style>

      <section className="hr" dir={isRtl ? "rtl" : "ltr"}>

        <div className="hr-block">
          <p className="hr-body">
            {t.bloc1.map((line, i) => (
              <span key={i}>
                {withBrand(line)}
                {i < t.bloc1.length - 1 && <br />}
              </span>
            ))}
          </p>
        </div>

        <div className="hr-block">
          <p className="hr-body">
            {t.bloc2.map((line, i) => (
              <span key={i}>
                {withBrand(line)}
                {i < t.bloc2.length - 1 && <br />}
              </span>
            ))}
          </p>
        </div>

        <div className="hr-list-wrap">
          <ul className="hr-list">
            {t.list.map((item, i) => (
              <li key={i} className="hr-list-item">
                <span className="hr-list-dot" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="hr-block">
          <p className="hr-body">
            {t.bloc3.map((line, i) => (
              <span key={i}>
                {withBrand(line)}
                {i < t.bloc3.length - 1 && <br />}
              </span>
            ))}
          </p>
        </div>

        <div>
          <button type="button" className="hr-video-btn" onClick={() => setVideoOpen(true)}>
            {t.videoBtn}
          </button>
        </div>

      </section>

      {videoOpen && (
        <VideoModal src="/images/videos/video-ruches-tronc.mp4?v=20261206" onClose={() => setVideoOpen(false)} />
      )}
    </>
  );
}
