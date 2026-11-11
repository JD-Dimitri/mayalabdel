"use client";

import { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";
import VideoModal from "@/components/ui/VideoModal";
import withBrand from "@/components/ui/withBrand";

export default function ExtractionHolistiquePage() {
  const { currentLang } = useLanguage();
  const t = translations[currentLang]?.extractionHolistique || translations.fr.extractionHolistique;
  const isRtl = currentLang === "ar";
  const [videoOpen, setVideoOpen] = useState(false);

  return (
    <>
      <style>{`
        .eh {
          font-family: var(--font-cormorant), Georgia, "Times New Roman", serif;
          background: #000;
          color: #fff;
          text-align: center;
          padding: 0 28px 72px;
        }

        .eh-block {
          max-width: 480px;
          margin: 0 auto 44px;
        }

        .eh-body {
          font-style: italic;
          font-weight: 400;
          font-size: clamp(14px, 3.2vw, 18px);
          line-height: 2;
          color: rgba(248, 244, 236, 0.78);
        }

        .eh-body strong {
          font-weight: 400;
          font-style: italic;
          color: rgba(248, 244, 236, 0.95);
        }


        .eh-video-btn {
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
          font-style: normal;
          transition: border-color 0.4s, color 0.4s;
          margin-top: 12px;
        }

        .eh-video-btn:hover {
          border-color: #d9a35f;
          color: #fff;
        }

        /* ===== Réduction 1/16 des caractères chinois ===== */
        :lang(zh) .eh-body {
          font-size: clamp(13.13px, 3vw, 16.88px);
        }
        :lang(zh) .eh-video-btn {
          font-size: 8.44px;
        }

        /* ===== Réduction 1/16 puis 1/18 supplémentaire des caractères coréens et japonais ===== */
        :lang(ko) .eh-body, :lang(ja) .eh-body {
          font-size: clamp(12.4px, 2.83vw, 15.94px);
        }
        :lang(ko) .eh-video-btn, :lang(ja) .eh-video-btn {
          font-size: 7.97px;
        }
      `}</style>

      <section className="eh" dir={isRtl ? "rtl" : "ltr"}>

        {/* Bloc 1 */}
        <div className="eh-block">
          <p className="eh-body">
            {t.bloc1.map((line, i) => (
              <span key={i}>
                {withBrand(line)}
                {i < t.bloc1.length - 1 && <br />}
              </span>
            ))}
          </p>
        </div>

        {/* Bloc 2 */}
        <div className="eh-block">
          <p className="eh-body">
            {t.bloc2.map((line, i) => (
              <span key={i}>
                {line}
                {i < t.bloc2.length - 1 && <br />}
              </span>
            ))}
          </p>
        </div>

        {/* Bloc 3 */}
        <div className="eh-block">
          <p className="eh-body">
            {t.bloc3.map((line, i) => (
              <span key={i}>
                {line}
                {i < t.bloc3.length - 1 && <br />}
              </span>
            ))}
          </p>
        </div>

        {/* Bloc 4 */}
        <div className="eh-block">
          <p className="eh-body">
            {t.bloc4.map((line, i) => (
              <span key={i}>
                {line}
                {i < t.bloc4.length - 1 && <br />}
              </span>
            ))}
          </p>
        </div>

        {/* Bouton VIDEO */}
        <div>
          <button className="eh-video-btn" type="button" onClick={() => setVideoOpen(true)}>
            {t.videoBtn}
          </button>
        </div>

      </section>

      {videoOpen && (
        <VideoModal src="/videos/hollistic-extraction.mp4" onClose={() => setVideoOpen(false)} />
      )}
    </>
  );
}
