"use client";

import { useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";
import VideoModal from "@/components/ui/VideoModal";

export default function ResidencePage() {
  const { currentLang } = useLanguage();
  const t = translations[currentLang]?.residence || translations.fr.residence;
  // Seul état restant : la vidéo « Réunion » ouverte par le bouton t.videoBtn,
  // celle-là demandée par le client et inchangée.
  const [videoOpen, setVideoOpen] = useState(false);
  const isCJK = ["ko", "ja", "zh"].includes(currentLang);

  return (
    <>
      <style>{`
        .rf {
          font-family: var(--font-cormorant), Georgia, "Times New Roman", serif;
        }

        .rf-hero {
          position: relative;
          width: 100%;
          min-height: calc(50vh - 50.9px);
          overflow: hidden;
          background: #000;
          /* La pointe de la goutte doit toucher le bas du header, au pixel.

             Le calcul ne part PAS du padding de <main> mais de la HAUTEUR RÉELLE
             du header (src/components/layout/Header.jsx), qui ne lui est pas égale :

               mobile      : 42,67 px (barre) + 1 px (border-b) =  43,67 px
               ≥ 857 px    : 84    px (barre) + 1 px (border-b) =  85    px

             <main> pose 80,47 px de padding-top en mobile et 121,8 px au-delà.
             Le hero doit donc remonter de la DIFFÉRENCE entre ce padding et la
             hauteur du header :

               mobile      :  43,67 − 80,47 = −36,8 px
               ≥ 857 px    :  85    − 121,8 = −36,8 px

             Les deux paliers donnent la même valeur : une seule règle suffit,
             sans media query. Annuler la totalité du padding (−80,47 / −121,8)
             faisait passer la goutte SOUS le header ; l'ancienne valeur de
             −37,8 px oubliait le pixel de la bordure et la laissait 1 px trop
             haut — c'est exactement l'écart signalé. */
          margin-top: -36.8px;
        }

        .rf-stack {
          position: relative;
          z-index: 20;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding-top: 0;
        }

        /* Goutte de miel réduite de 1/5 (x 4/5) à tous les paliers d'écran.
           Seules les dimensions de l'image changent : les marges qui
           l'entourent sont des espacements de mise en page, pas la goutte. */
        .rf-drop {
          width: min(54px, 9.1vw);
          height: min(108px, 18.2vw);
          object-fit: contain;
          display: block;
          margin-bottom: 45.33px;
        }

        /* Bloc logo « Maya l'abdel / Luxury Honey / Reunion Island ».
           La largeur du groupe suffit à tout redimensionner : les lignes sont
           en width:100% + aspect-ratio, donc elles suivent.

           Une réduction de 1/9 avait été appliquée ici, puis annulée : le
           nouveau fichier logo-centre-hero.png a un mot-symbole plus PLAT que
           les anciennes images séparées (rapport largeur/hauteur 5,05 contre
           4,14), donc à largeur de bloc égale « Maya l'abdel » perd déjà 13 %
           de hauteur. Cumulé au 1/9, le logo devenait nettement moins lisible.
           À cette largeur, le mot-symbole retrouve sa hauteur d'origine à 2 %
           près. La goutte de miel, elle, garde bien sa réduction de 1/5. */
        .rf-logo-group {
          /* Bloc logo complet (Maya l'abdel + Luxury Honey + Reunion Island)
             réduit de 1/8 (x 0.875) : 303.91->265.92px, 61.92->54.18vw. Les
             proportions internes entre les 3 lignes restent inchangées. */
          width: min(265.92px, 54.18vw);
          margin-bottom: 0.887cm;
          margin-inline: auto;
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .rf-logo-line {
          width: 100%;
          overflow: hidden;
        }

        .rf-logo-line img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          border: none;
          outline: none;
        }

        /* Logo du hero : logo-centre-hero.png regroupe « Maya l'abdel® » et
           « LUXURY HONEY » en une seule image. Le fichier est un carré
           4096x4096 dont le texte n'occupe que 2304x811 px au centre (marges
           noires : 22,8 % à gauche, 20,9 % à droite, 38,4 % en haut, 41,8 % en
           bas). Affiché tel quel, le texte ne ferait que 56 % de la largeur du
           bloc et l'image imposerait une hauteur presque 3x trop grande.

           On recadre donc ces marges pour que le texte occupe exactement la
           largeur du bloc logo, comme les anciennes lignes séparées :
             - aspect-ratio 2304/811 = celui du CONTENU, pas du fichier ;
             - background-size 177.778 % = 4096/2304, l'image est agrandie pour
               que sa zone de texte fasse 100 % de la largeur ;
             - background-position calculée pour aligner le coin haut-gauche du
               texte (934/4096 ; 1572/4096) sur celui du bloc. */
        .rf-logo-line--hero {
          /* Réduction de 1/8 (x 0.875) du logo « Maya l'abdel / Luxury Honey » :
             largeur 100% -> 87.5%, centrée. background-size et
             background-position sont en pourcentage (relatifs à l'élément),
             donc le recadrage du texte reste identique à l'échelle réduite. */
          width: 87.5%;
          margin-inline: auto;
          aspect-ratio: 2304 / 811;
          background-image: url("/images/residence-images/logo-centre-hero.png");
          background-repeat: no-repeat;
          background-size: 177.778% auto;
          background-position: 52.12% 47.85%;
        }

        .rf-logo-line--reunion {
          /* « Reunion Island » grossi de 1/3 (x 4/3) : 61.25% -> 81.67%. Taille
             inchangée ici. Il est centré sous « LUXURY HONEY » (et non sous le
             groupe) : LUXURY HONEY est légèrement à gauche du centre du groupe
             (46.48 %) alors que le centrage par défaut place Reunion Island à
             50.25 % — on le décale donc de -3.77 % de la largeur du groupe pour
             aligner les deux centres, avec un espace égal de chaque côté. */
          width: 81.67%;
          aspect-ratio: 643 / 54;
          margin-top: 0.6667cm;
          margin-inline: auto;
          position: relative;
          left: -3.77%;
        }

        .rf-media-frame-wrap {
          margin-top: 1.333cm;
        }

        .rf-reunion-mark {
          /* Logo « Reunion Island » du bas remplacé par reunion-island-logo-style.png
             (image 4076x560, texte plein cadre, fond noir = fond de page).
             Taille réduite de moitié, tout en conservant ses proportions. */
          width: min(137.815px, 32.155vw);
          margin: 1cm auto 0.667cm;
          aspect-ratio: 4076 / 560;
          overflow: hidden;
        }

        .rf-reunion-mark img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: contain;
          object-position: center;
        }

        @media (min-width: 768px) {
          .rf-hero {
            min-height: calc(50vh - 50.9px);
          }

          .rf-stack {
            padding-top: 0;
          }

          .rf-drop {
            width: min(54px, 8.5vw);
            height: min(108px, 17vw);
            margin-bottom: 56px;
          }

          .rf-logo-group {
            width: min(396.9px, 79.01vw);
          }
        }

        @media (min-width: 857px) {
          .rf-hero {
            min-height: calc(50vh - 60.9px);
          }
        }

        @media (min-width: 1200px) {
          .rf-stack {
            padding-top: 0;
          }

          .rf-drop {
            width: 68px;
            height: 136px;
            margin-bottom: 61.33px;
          }

          .rf-logo-group {
            width: 396.9px;
          }
        }
      `}</style>

      <section className="rf-hero" dir="ltr">
        <div className="rf-stack">
          <img
            className="rf-drop"
            src="/images/residence-images/honey-drop-v2.png"
            alt=""
            aria-hidden="true"
          />

          <div className="rf-logo-group" role="img" aria-label="Maya labdel® — Luxury Honey — Reunion Island">
            {/* Les deux premières lignes ne font plus qu'une seule image
                (logo-centre-hero.png) ; la ligne « Reunion Island », absente de
                ce fichier, reste une image distincte, inchangée. */}
            <div className="rf-logo-line rf-logo-line--hero" />
            <div className="rf-logo-line rf-logo-line--reunion">
              <img src="/images/residence-images/logo-texte-reunion-island-page-residence.png-sans-bg.png" alt="" aria-hidden="true" />
            </div>
          </div>

          {/* Affichage STATIQUE de la fleur et de l'abeille — hors périmètre
              client, l'animation interactive (vidéo fleur/abeille déclenchée
              au clic ou par minuterie, déplacement de l'abeille entre
              positions, ambiances sonores) a été retirée de cette page.

              Le composant src/components/ui/InteractiveMediaFrame.jsx n'est
              volontairement PAS supprimé : il reste disponible, simplement
              plus référencé ici. Les dimensions et la position de l'abeille
              reproduisent à l'identique son état de repos (carré
              min(75.25vw, 490px), abeille à 12%/8%, largeur 21%), pour que
              le rendu de la page soit exactement celui qu'on voyait déjà
              quand aucune animation n'était en cours. */}
          <div
            className="rf-media-frame-wrap relative mx-auto bg-black"
            style={{ width: "min(75.25vw, 490px)", aspectRatio: "1 / 1" }}
          >
            <img
              src="/images/residence-images/flower-new.png"
              alt="Fleur bleue endémique de La Réunion"
              className="absolute inset-0 h-full w-full object-contain object-center"
            />
            <img
              src="/images/residence-images/bee.png"
              alt="Abeille noire de La Réunion"
              className="pointer-events-none absolute object-contain"
              style={{ left: "12%", top: "8%", width: "21%", transform: "translate(-50%, -50%)" }}
            />
          </div>
        </div>
      </section>

      <section
        className="rf"
        style={{
          background: "#000000",
          color: "#ffffff",
          textAlign: "center",
          padding: "64px 24px 72px",
        }}
      >
        <p
          style={{
            fontStyle: "italic",
            fontWeight: 400,
            // Meme police que le texte de reference (Quintessence, .qb-card-desc).
            fontSize: currentLang === "zh" ? "clamp(13.13px, 3vw, 16.88px)" : isCJK ? "clamp(12.4px, 2.83vw, 15.94px)" : "clamp(14px, 3.2vw, 18px)",
            lineHeight: 2,
            color: "rgba(255,255,255,0.85)",
            maxWidth: "680px",
            margin: "0 auto",
          }}
        >
          {t.poem.map((line, i) => (
            // Chaque vers sur sa propre ligne, avec une respiration verticale
            // entre les vers (disposition demandée pour la page Résidence).
            <span key={i} style={{ display: "block", marginBottom: 0 }}>
              {line}
            </span>
          ))}
        </p>

        <p
          style={{
            fontStyle: "italic",
            fontWeight: 400,
            // Même dimension que les titres de page (.idx-title, .lg-title…)
            fontSize: currentLang === "zh"
              ? "clamp(13.5px, 3.65vw, 25.65px)"
              : isCJK ? "clamp(12.75px, 3.45vw, 24.23px)" : "clamp(14.4px, 3.89vw, 27.36px)",
            color: "rgba(255,255,255,0.68)",
            letterSpacing: "0.04em",
            marginTop: "40px",
          }}
        >
          <Link href="/recherches-apicoles" style={{ color: "inherit" }}>
            {t.tagline}
          </Link>
          {/* Le point "." cliquable qui suivait ce lien a été retiré en même
              temps que l'animation fleur/abeille : il ne servait qu'à la
              déclencher. Plus aucun élément interactif fantôme ici. */}
        </p>

        <div className="rf-reunion-mark" aria-hidden="true">
          <img src="/images/entree-residence/reunion-island-logo-style.png" alt="" />
        </div>

        <button
          type="button"
          data-video-btn
          onClick={() => setVideoOpen(true)}
          style={{
            marginTop: 0,
            border: "1.5px solid rgba(217,163,95,0.7)",
            borderRadius: "9999px",
            padding: "3.75px 12.5px",
            fontSize: isCJK ? "6px" : "9px",
            fontStyle: "italic",
            letterSpacing: "0.06em",
            color: "#d9a35f",
            background: "transparent",
            cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          {t.videoBtn}
        </button>
      </section>

      {videoOpen && (
        <VideoModal
          src="/videos/reunion-island-pristine-landscapes.mp4"
          onClose={() => setVideoOpen(false)}
        />
      )}
    </>
  );
}
