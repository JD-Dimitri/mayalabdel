"use client";

import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";
import withBrand from "@/components/ui/withBrand";

export default function ExcellencePuretePage() {
  const { currentLang } = useLanguage();
  const t = translations[currentLang]?.excellencePurete || translations.fr.excellencePurete;
  const isRtl = currentLang === "ar";

  const blocs = [t.bloc1, t.bloc2, t.bloc3, t.bloc4, t.bloc5];

  return (
    <>
      <style>{`
        .ep {
          font-family: var(--font-cormorant), Georgia, "Times New Roman", serif;
          background: #000;
          color: #fff;
          text-align: center;
          padding: 0 28px 72px;
        }

        .ep-title {
          font-size: clamp(14.4px, 3.89vw, 27.36px);
          font-weight: 300;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #f5f0e8;
          margin: 0 0 48px;
          line-height: 1.1;
        }

        .ep-block {
          max-width: 520px;
          margin: 0 auto 40px;
        }

        .ep-body {
          font-style: italic;
          font-weight: 400;
          font-size: clamp(14px, 3.2vw, 18px);
          line-height: 2;
          color: rgba(248, 244, 236, 0.78);
        }


        .ep-btn {
          display: inline-block;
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
          text-decoration: none;
          transition: border-color 0.4s, color 0.4s;
          margin-bottom: 48px;
        }
        .ep-btn:hover {
          border-color: #d9a35f;
          color: #fff;
        }

        .ep-eurofins {
          height: 70px;
          width: auto;
          display: block;
          margin: 0 auto;
        }

        @media (max-width: 600px) {
          .ep-block { max-width: 100%; }
        }

        /* ===== Réduction 1/16 des caractères chinois ===== */
        :lang(zh) .ep-title {
          font-size: clamp(13.5px, 3.65vw, 25.65px);
        }
        :lang(zh) .ep-body {
          font-size: clamp(13.13px, 3vw, 16.88px);
        }
        :lang(zh) .ep-btn {
          font-size: 8.44px;
        }

        /* ===== Réduction 1/16 puis 1/18 supplémentaire des caractères coréens et japonais ===== */
        :lang(ko) .ep-title, :lang(ja) .ep-title {
          font-size: clamp(12.75px, 3.45vw, 24.23px);
        }
        :lang(ko) .ep-body, :lang(ja) .ep-body {
          font-size: clamp(12.4px, 2.83vw, 15.94px);
        }
        :lang(ko) .ep-btn, :lang(ja) .ep-btn {
          font-size: 7.97px;
        }
      `}</style>

      <section className="ep" dir={isRtl ? "rtl" : "ltr"}>

        <h1 className="ep-title">{t.title}</h1>

        {blocs.map((bloc, bi) => (
          <div className="ep-block" key={bi}>
            <p className="ep-body">
              {bloc.map((line, i) => (
                <span key={i}>
                  {withBrand(line)}
                  {i < bloc.length - 1 && <br />}
                </span>
              ))}
            </p>
          </div>
        ))}

        <div>
          <Link href="/acces-analyses-eurofins" className="ep-btn">
            {t.analysesBtn}
          </Link>
        </div>

        <div>
          <a
            href="https://www.eurofins.com/food-and-feed-testing/industries/honey-authenticity/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img
              className="ep-eurofins"
              src="/images/eurofins-logo/eurofins.jpeg"
              alt="Eurofins — Analyses biologiques"
            />
          </a>
        </div>

      </section>
    </>
  );
}
