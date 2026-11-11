"use client";

import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";
import { navigation } from "@/data/navigation";

export default function SignatureDuTerroirPage() {
  const { currentLang } = useLanguage();
  const nav = translations[currentLang]?.nav || translations.fr.nav;
  const entry = navigation.find((item) => item.key === "signatureDuTerroir");

  return (
    <>
      <style>{`
        .idx {
          font-family: var(--font-cormorant), Georgia, "Times New Roman", serif;
          background: #000;
          color: #fff;
          min-height: 100vh;
          text-align: center;
          padding: 0 28px 72px;
        }
        .idx-title {
          font-size: clamp(14.4px, 3.89vw, 27.36px);
          font-weight: 300;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #f5f0e8;
          margin: 0 0 56px;
        }
        .idx-links {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 28px;
        }
        .idx-link {
          font-style: italic;
          font-size: clamp(15px, 3.5vw, 19px);
          letter-spacing: 0.06em;
          color: rgba(248, 244, 236, 0.82);
          text-decoration: none;
          border-bottom: 1px solid transparent;
          transition: color 0.4s, border-color 0.4s;
        }
        .idx-link:hover {
          color: #d9a35f;
          border-color: rgba(217, 163, 95, 0.6);
        }

        /* ===== Réduction 1/16 des caractères chinois ===== */
        :lang(zh) .idx-title {
          font-size: clamp(13.5px, 3.65vw, 25.65px);
        }
        :lang(zh) .idx-link {
          font-size: clamp(14.06px, 3.28vw, 17.81px);
        }

        /* ===== Réduction 1/16 puis 1/18 supplémentaire des caractères coréens et japonais ===== */
        :lang(ko) .idx-title, :lang(ja) .idx-title {
          font-size: clamp(12.75px, 3.45vw, 24.23px);
        }
        :lang(ko) .idx-link, :lang(ja) .idx-link {
          font-size: clamp(13.28px, 3.1vw, 16.82px);
        }
      `}</style>

      <section className="idx">
        <h1 className="idx-title">{nav.signatureDuTerroir}</h1>
        <nav className="idx-links">
          {entry?.children?.map((child) => (
            <Link key={child.href} href={child.href} className="idx-link">
              {nav[child.key]}
            </Link>
          ))}
        </nav>
      </section>
    </>
  );
}
