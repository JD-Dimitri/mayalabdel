"use client";

import { useEffect, useRef, useState } from "react";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import withBrand from "@/components/ui/withBrand";
import { catmullRomToBezierPath, cumulativeDistances } from "@/lib/beeFlightPath";

// Chorégraphie de sortie de l'abeille au clic sur (X) — demande explicite :
// mouvement TOUJOURS de gauche à droite (jamais de retour en arrière),
// seulement la moitié du trajet (3 étapes au lieu de 6, et moitié moins de
// descente verticale), puis disparition par la droite, hors écran.
// Apparition sans entrée animée près du bouton, puis vol continu à travers
// les stations (positions cumulées à partir du point de départ, voir
// BEE_RIGHTWARD_STEPS_FRAC), lissé en UNE SEULE courbe continue
// (Catmull-Rom -> Béziers, catmullRomToBezierPath) parcourue via
// `offset-path` à vitesse constante (linear) — la courbe elle-même absorbe
// tous les virages, sans à-coup. Fondu de sortie une fois la dernière
// station atteinte (déjà hors écran à droite), puis fermeture réelle du
// panneau. lonely-bee.mp3 tourne en boucle pendant tout le geste et est
// coupée net dès le début du fondu de sortie (synchronisée avec l'image
// visible).
const BEE_KICK_MS = 50; // délai technique (laisse peindre la position de départ)
const BEE_SPEED_PX_PER_MS = 0.2 / 1.5; // même vitesse que la page maintenance
const BEE_FADE_MS = 600; // même fondu de sortie que la page maintenance

const PANEL_Z = 10; // z-index de référence du panneau
const BEE_FRONT_Z = PANEL_Z + 10; // l'abeille reste toujours devant (même logique que maintenance)

// Étapes du trajet en décalages CUMULÉS (fractions du VIEWPORT) ajoutés à la
// position de départ (bouton X) — dx toujours positif : garantit un
// mouvement strictement gauche -> droite quelle que soit la taille d'écran
// ou la position réelle du bouton. Moitié du trajet précédent (3 stations
// au lieu de 6, ~moitié de la descente verticale totale) ; la dernière
// station dépasse largement le bord droit du viewport (somme des dx > 1),
// donc l'abeille disparaît naturellement hors écran, à droite.
const BEE_RIGHTWARD_STEPS_FRAC = [
  { dx: 0.18, dy: 0.10 },
  { dx: 0.3, dy: 0.16 },
  { dx: 0.55, dy: 0.14 },
];

export default function LuxuryTextModal({ title, subtitle, paragraphs, closeLabel, dir = "ltr", onClose, showBeeCameo = false }) {
  // Abeille au clic sur le bouton (X) : elle apparaît sans entrée animée
  // près du bouton, puis parcourt la moitié du trajet en descendant,
  // TOUJOURS de gauche à droite (demande explicite, voir
  // BEE_RIGHTWARD_STEPS_FRAC), en une seule courbe continue, avant de
  // disparaître par la droite (hors écran) en rétrécissant et s'estompant —
  // la fermeture réelle de la modale est retardée jusqu'à la fin de ce
  // geste. Échap ferme instantanément, sans l'abeille.
  const [beeVisible, setBeeVisible] = useState(false);
  const [beeStyle, setBeeStyle] = useState(null);
  const panelRef = useRef(null);
  const closeTimersRef = useRef([]);
  const lonelyBeeAudioRef = useRef(null);

  useEffect(() => {
    function onKey(event) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = originalOverflow;
      closeTimersRef.current.forEach(clearTimeout);
    };
  }, [onClose]);

  function handleCloseClick() {
    if (!showBeeCameo || beeVisible) {
      onClose();
      return;
    }

    const panelRect = panelRef.current?.getBoundingClientRect();
    if (!panelRect) {
      onClose();
      return;
    }

    const audio = lonelyBeeAudioRef.current;
    if (audio) {
      try {
        audio.currentTime = 0;
        audio.play()?.catch(() => {});
      } catch {
        // Lecture audio indisponible (permissions navigateur, etc.) — ne bloque jamais la fermeture.
      }
    }

    // Départ hors écran, à l'extrême gauche (demande explicite : "doit
    // venir de l'extrême gauche") — plus une apparition près du bouton (X).
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const startPoint = { x: -40, y: viewportHeight * 0.15 };

    // Stations construites en ADDITIONNANT des décalages positifs à la
    // position de départ : garantit que chaque station est plus à droite
    // que la précédente, quelle que soit la taille d'écran.
    let cursorX = startPoint.x;
    let cursorY = startPoint.y;
    const stations = BEE_RIGHTWARD_STEPS_FRAC.map(({ dx, dy }) => {
      cursorX += dx * viewportWidth;
      cursorY += dy * viewportHeight;
      return { x: cursorX, y: cursorY };
    });
    // Entrée depuis l'extrême gauche, puis le trajet gauche->droite, en une
    // seule courbe continue (Catmull-Rom) — même virage final incurvé,
    // jamais anguleux.
    const points = [startPoint, ...stations];
    const pathD = catmullRomToBezierPath(points);
    const cumulative = cumulativeDistances(points);
    const travelMs = Math.round(cumulative[cumulative.length - 1] / BEE_SPEED_PX_PER_MS);

    // Le sprite (tête vers la droite) n'a plus besoin de miroir : le trajet
    // n'allant plus jamais vers la gauche (BEE_RIGHTWARD_STEPS_FRAC, dx
    // toujours positif), l'orientation naturelle de l'image reste toujours
    // correcte du début à la fin.
    setBeeVisible(true);
    setBeeStyle({
      left: "0px",
      top: "0px",
      zIndex: BEE_FRONT_Z,
      transitionDuration: "0ms",
      transitionTimingFunction: "linear",
      opacity: 1,
      scale: "1 1",
      offsetPath: `path("${pathD}")`,
      offsetDistance: "0%",
    });

    const kickTimer = setTimeout(() => {
      // 1) Vol continu gauche->droite, vitesse constante (linear) — la
      // courbe elle-même absorbe les virages.
      setBeeStyle((s) => ({
        ...s,
        offsetDistance: "100%",
        transitionDuration: `${travelMs}ms`,
        transitionTimingFunction: "linear",
      }));

      // 2) Dernière station atteinte (déjà hors écran à droite) : fondu de
      // sortie, comme sur la page maintenance (.bee-departing / BEE_FADE_MS).
      // lonely-bee coupée net ici (pas de fondu) : elle doit rester
      // strictement synchronisée avec l'image visible de l'abeille, pas
      // continuer pendant qu'elle s'estompe.
      const travelTimer = setTimeout(() => {
        setBeeStyle((s) => ({
          ...s,
          opacity: 0,
          scale: "0.55 0.55",
          transitionDuration: `${BEE_FADE_MS}ms`,
          transitionTimingFunction: "ease-in-out",
        }));
        if (lonelyBeeAudioRef.current) lonelyBeeAudioRef.current.pause();
      }, travelMs);
      closeTimersRef.current.push(travelTimer);
    }, BEE_KICK_MS);
    closeTimersRef.current.push(kickTimer);

    const totalMs = BEE_KICK_MS + travelMs + BEE_FADE_MS;
    const closeTimer = setTimeout(() => {
      onClose();
    }, totalMs);
    closeTimersRef.current.push(closeTimer);
  }

  if (!paragraphs) return null;

  return (
    <>
      <style>{`
        @keyframes ltmSheen {
          0%   { transform: translateX(-40%) rotate(18deg); opacity: 0; }
          14%  { opacity: 0.55; }
          50%  { opacity: 0.24; }
          86%  { opacity: 0.08; }
          100% { transform: translateX(460%) rotate(18deg); opacity: 0; }
        }
        @keyframes ltmFloat {
          0%, 100% { transform: translateY(-3px); }
          50%      { transform: translateY(3px); }
        }
        .ltm-sheen { animation: ltmSheen 9s ease-in-out infinite; }
        .ltm-float { animation: ltmFloat 10s ease-in-out infinite; }

        /* Battement d'ailes — même amplitude que la page maintenance (±18°). */
        @keyframes ltmBeeWiggle {
          0%, 100% { transform: rotate(-18deg); }
          50%      { transform: rotate(18deg); }
        }

        /* Position pilotée en JS (offset-distance/opacity/scale/z-index —
           voir beeStyle) : apparition sans transition, puis parcourt la
           courbe continue offset-path (départ -> trajet gauche->droite ->
           sortie hors écran, voir handleCloseClick) avant de s'estomper.
           left/top restent fixés à 0/0 (ancre) : c'est le tracé du chemin
           SVG (offset-path) en coordonnées viewport absolues (comparables à
           getBoundingClientRect()) qui porte le déplacement réel. La courbe
           (ease-in-out/linear) est fixée au cas par cas en style inline
           (transitionTimingFunction) — linear pendant le trajet pour une
           vitesse constante, sans à-coup à chaque virage (la courbure vient
           de la spline elle-même, pas du timing). */
        .ltm-bee-move {
          position: fixed;
          width: 30px;
          height: 30px;
          object-fit: contain;
          pointer-events: none;
          offset-rotate: 0deg;
          transform: translate(-50%, -50%);
          transition-property: offset-distance, opacity, scale;
          animation: ltmBeeWiggle 0.7s ease-in-out infinite;
        }
      `}</style>

      <div
        dir={dir}
        className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden px-3 py-5 sm:px-6 sm:py-8"
      >
        {/* ARRIÈRE-PLAN */}
        <div className="pointer-events-none absolute inset-0 bg-black" />
        <div className="honey-back-light pointer-events-none absolute inset-0 bg-[url('/images/honey-comb/honey-web.png')] bg-size-[768px_512px] bg-center bg-repeat opacity-70" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,0,0,0.22),rgba(0,0,0,0.75)_58%,rgba(0,0,0,0.98)_100%)]" />

        {/* ABEILLE — DOIT rester à l'intérieur de ce wrapper z-[9999] : son
            z-index (BEE_FRONT_Z=20) n'est comparé qu'aux autres enfants de
            CE conteneur (le panneau, z-index PANEL_Z=10) — sortie comme
            sibling du wrapper, elle se retrouverait comparée au wrapper
            lui-même (z-index 9999) et disparaîtrait sous son fond opaque
            (bug vécu : "abeille invisible"). L'overflow-hidden de ce
            wrapper ne la découpe pas (même schéma que la page maintenance,
            où l'abeille vit aussi dans un conteneur overflow-hidden sans
            problème) — un position:fixed n'est PAS rogné juste parce qu'un
            ancêtre a overflow-hidden tant qu'aucun ancêtre n'introduit de
            transform/filter changeant son containing block. Entre par
            l'extrême gauche de l'écran (hors champ), puis traverse la page
            vers la droite (toujours, jamais de retour en arrière — voir
            BEE_RIGHTWARD_STEPS_FRAC) avant de disparaître par la droite,
            hors écran ; le son lonely-bee (en boucle) l'accompagne et est
            coupé net dès le début du fondu de sortie — la fermeture réelle
            du panneau attend la fin du geste (voir handleCloseClick). */}
        <audio ref={lonelyBeeAudioRef} src="/audio/lonely-bee.mp3" loop preload="none" />
        {beeVisible && beeStyle && (
          <img
            src="/images/bee/golden-bee-crisp.png"
            alt=""
            aria-hidden="true"
            className="ltm-bee-move"
            style={beeStyle}
          />
        )}

        {/* PANNEAU */}
        <article
          ref={panelRef}
          style={{ zIndex: PANEL_Z }}
          className="ltm-float relative flex h-[min(640px,90svh)] w-[calc(94vw-6mm)] max-w-[420px] flex-col overflow-hidden rounded-[24px] border border-[#d9a35f]/48 bg-[linear-gradient(180deg,rgba(6,6,5,0.985),rgba(3,3,3,0.992),rgba(0,0,0,0.998))] text-center shadow-[0_0_36px_rgba(217,163,95,0.34),inset_0_0_42px_rgba(217,163,95,0.10)] sm:w-[480px] md:w-[560px]"
        >
          <span className="pointer-events-none absolute inset-0 z-[1] rounded-[26px] bg-[linear-gradient(135deg,rgba(255,255,255,0.08),rgba(255,255,255,0.012)_34%,rgba(255,255,255,0.038)_72%,rgba(255,255,255,0.008))]" />
          <span className="pointer-events-none absolute left-8 right-8 top-0 z-[2] h-px bg-gradient-to-r from-transparent via-white/65 to-transparent" />
          <span className="pointer-events-none absolute left-10 right-10 bottom-0 z-[2] h-px bg-gradient-to-r from-transparent via-[#f4c77c]/70 to-transparent" />
          <span className="ltm-sheen pointer-events-none absolute -left-24 top-0 z-[2] h-full w-28 bg-gradient-to-r from-transparent via-white/22 to-transparent blur-xl" />

          {/* EN-TÊTE FIXE : rond drapeau, croix de fermeture, titre — ne défile jamais */}
          <div
            className="relative z-20 shrink-0 px-6 pt-5 font-serif sm:px-8 sm:pt-6"
            style={{ fontFamily: "var(--font-cormorant), Georgia, 'Times New Roman', serif" }}
          >
            <div className="absolute left-2.25 top-2.25 z-30">
              <LanguageSwitcher size={13} />
            </div>

            <button
              type="button"
              onClick={handleCloseClick}
              aria-label={closeLabel}
              title={closeLabel}
              style={{ height: 13, width: 13 }}
              className="absolute right-2.25 top-2.25 z-30 flex items-center justify-center rounded-full border border-[#f4c77c]/80 bg-black/80 text-[8px] text-[#f4c77c] shadow-[0_0_8px_rgba(217,163,95,0.4)] ring-1 ring-[#f4c77c]/50 transition duration-300 hover:scale-110"
            >
              ✕
            </button>

            <h2 className="mt-4 text-[clamp(10px,2.67vw,14.67px)] font-semibold uppercase tracking-[0.12em] text-[#f4c77c]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1.5 text-[clamp(10px,2.6vw,13px)] italic tracking-[0.06em] text-white/65">
                {subtitle}
              </p>
            )}

            <span className="mx-auto mt-3 block h-px w-[70px] bg-gradient-to-r from-transparent via-[#d9a35f]/65 to-transparent" />
          </div>

          {/* CORPS DÉFILANT : seul le texte bouge */}
          <div className="maya-panel-scroll relative z-10 flex-1 overflow-y-auto overflow-x-hidden px-8 pb-8 pt-2.5 sm:px-10 sm:pb-9">
            <div
              className="space-y-4 text-left font-serif"
              style={{ fontFamily: "var(--font-cormorant), Georgia, 'Times New Roman', serif" }}
            >
              {paragraphs.map((paragraph, index) => (
                <p key={index} className="text-[clamp(12px,2.9vw,14.5px)] leading-[1.9] text-white/85">
                  {withBrand(paragraph)}
                </p>
              ))}
            </div>
          </div>
        </article>
      </div>
    </>
  );
}
