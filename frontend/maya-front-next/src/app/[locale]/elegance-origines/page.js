"use client";

import { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";
import VideoModal from "@/components/ui/VideoModal";
import LogoText from "@/components/ui/LogoText";
import withBrand from "@/components/ui/withBrand";

export default function EleganceOriginesPage() {
  const { currentLang } = useLanguage();
  const t = translations[currentLang]?.elegance || translations.fr.elegance;
  const [videoOpen, setVideoOpen] = useState(false);

  return (
    <>
      <style>{`
        .eo {
          font-family: var(--font-cormorant), Georgia, "Times New Roman", serif;
          background: #000;
          color: #fff;
          text-align: center;
          /* Reference /residence : 72px entre le bouton video et le footer. */
          padding: 0 28px 72px;
        }
        .eo-block {
          /* Reference /residence : 680px. */
          max-width: 680px;
          margin: 0 auto;
        }
        /* font-size / line-height / max-width ne sont PLUS declares ici :
           ils viennent de .maya-verse (globals.css), la reference editoriale
           extraite de /residence. Ne pas les redeclarer dans ce bloc styled-jsx,
           qui l'emporterait par specificite et reintroduirait la divergence.
           Seule la couleur, propre a cette page, reste locale. */
        .eo-body {
          color: rgba(255,255,255,0.88);
        }
        .eo-ornament {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          margin-bottom: 12px;
        }
        .eo-ornament-tick {
          width: 3px;
          height: 20px;
          background: #d9a35f;
          flex-shrink: 0;
        }
        .eo-ornament-line {
          width: 68px;
          height: 2px;
          background: #d9a35f;
        }
        .eo-label {
          font-style: italic;
          font-weight: 700;
          font-size: clamp(14px, 3.8vw, 18px);
          color: #fff;
          margin: 0 0 4px;
        }
        .eo-tagline {
          font-style: italic;
          font-weight: 400;
          font-size: clamp(14px, 3.2vw, 18px);
          line-height: 2;
          color: rgba(255,255,255,0.85);
          margin: 0;
        }
        .eo-endemic-img {
          /* Mis a la meme mesure que le logo « Reunion Island » de la page
             residence (.rf-reunion-mark : min(137.815px, 32.155vw)), pour que
             les deux mots-symboles occupent la meme largeur de texte d'une
             page a l'autre.

             La correction ne se fait PAS cadre a cadre : reunion-island-logo-
             style.png remplit 100 % de son fichier, alors que le texte de
             endemic-black-bee-logo.png n'en occupe que 96,7 % en largeur
             (contenu mesure : 580 px sur 600). A cadres egaux, ce logo
             paraitrait donc plus petit. Le cadre est elargi de ce facteur :
             137,815 / 0,967 = 142,52 px, et 32,155 / 0,967 = 33,25 vw.

             Les hauteurs restent differentes (15,9 px contre 18,9 px de texte
             visible) : les deux mots-symboles n'ont pas le meme rapport
             largeur/hauteur (8,66 contre 7,28), on ne peut pas aligner les
             deux dimensions a la fois. C'est la largeur qui est alignee, car
             c'est elle qui donne la mesure commune dans une colonne centree. */
          width: min(142.52px, 33.25vw);
          height: auto;
          display: block;
          /* Reference /residence : 0.667cm entre le logo et le bouton video. */
          margin: 0 auto 0.667cm;
        }
        .eo-video-btn {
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
        .eo-video-btn:hover {
          border-color: #d9a35f;
          color: #fff;
        }

        /* ===== Réduction 1/16 des caractères chinois ===== */
        :lang(zh) .eo-body {
          font-size: clamp(14.06px, 3.94vw, 18.75px);
        }
        :lang(zh) .eo-label,
        :lang(zh) .eo-tagline {
          font-size: clamp(13.13px, 3.56vw, 16.88px);
        }
        :lang(zh) .eo-video-btn {
          font-size: 8.44px;
        }

        /* ===== Réduction 1/16 puis 1/18 supplémentaire des caractères coréens et japonais ===== */
        :lang(ko) .eo-body, :lang(ja) .eo-body {
          font-size: clamp(13.28px, 3.72vw, 17.71px);
        }
        :lang(ko) .eo-label, :lang(ja) .eo-label,
        :lang(ko) .eo-tagline, :lang(ja) .eo-tagline {
          font-size: clamp(12.4px, 3.36vw, 15.94px);
        }
        :lang(ko) .eo-video-btn, :lang(ja) .eo-video-btn {
          font-size: 7.97px;
        }
      `}</style>

      <section className="eo">

        {/* Bloc 1 */}
        <div className="eo-block" style={{ marginBottom: 52 }}>
          <p className="eo-body maya-verse">
            {t.bloc1.map((line, i) => (
              <span key={i}>{withBrand(line)}</span>
            ))}
          </p>
        </div>

        {/* Bloc 2 */}
        <div className="eo-block" style={{ marginBottom: 52 }}>
          <p className="eo-body maya-verse">
            {t.bloc2.map((line, i) => (
              <span key={i}>{line}</span>
            ))}
          </p>
        </div>

        {/* Tagline */}
        <div style={{ marginBottom: 64, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <p className="eo-label">
            <LogoText /> <span style={{ fontStyle: "normal" }}>|</span> French Family Estate
          </p>
          <p className="eo-tagline">A Living Elixir, Born of Exceptional Terroirs</p>
        </div>

        {/* Logo Endemic Black Bee */}
        <img
          className="eo-endemic-img"
          src="/images/elegance-origines-images/endemic-black-bee-logo.png"
          alt="Endemic Black Bee"
        />

        {/* Bouton VIDEO */}
        <div>
          <button type="button" className="eo-video-btn" onClick={() => setVideoOpen(true)}>
            {t.videoBtn}
          </button>
        </div>

      </section>

      {videoOpen && (
        <VideoModal src="/videos/endemic-black-bee.mp4" onClose={() => setVideoOpen(false)} />
      )}
    </>
  );
}
