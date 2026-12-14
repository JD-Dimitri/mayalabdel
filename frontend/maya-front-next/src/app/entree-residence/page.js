"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import HeritagePage from "@/app/[locale]/heritage/page";

// Séquence cinématique en 7 scènes (demande explicite) :
//  1) "gate"       — portail (portail-residence.png) vu en grand, léger zoom
//                    d'approche, puis ouverture des 2 battants (rotateY).
//  2) "path"       — déplacement sur le chemin (chemin.png), léger travelling
//                    avant (scale + translateY) simulant la marche.
//  3) "building"   — le bâtiment (batiment-residence.png) apparaît, on
//                    s'en approche (zoom vers sa propre porte).
//  4) "door-zoom"  — la porte du bâtiment (porte1.png) apparaît, cadrée.
//  5) "door-cycle" — reflet de lumière sur la porte : porte1 → porte4 défilent
//                    rapidement (léger effet de scintillement doré).
//  6) "door-open"  — la porte se scinde en 2 battants (porte5-gauche/droite)
//                    qui pivotent pour s'ouvrir.
//  7) "heritage"   — un panneau contenant la page /heritage grossit depuis
//                    l'ouverture de la porte (sans changer d'URL) ; au clic,
//                    navigation réelle vers /heritage.
const SCENES = ["gate", "path", "building", "door-zoom", "door-cycle", "door-open", "heritage"];
const SCENE_MS = {
  gate: 3200,
  path: 2400,
  building: 3200,
  "door-zoom": 1000,
  "door-cycle": 1040,
  "door-open": 1800,
  // "heritage" n'avance plus automatiquement — attend le clic de l'utilisateur.
};
const DOOR_CYCLE_IMAGES = [
  "/images/entree-residence/porte1.png",
  "/images/entree-residence/porte2.png",
  "/images/entree-residence/porte3.png",
  "/images/entree-residence/porte4.png",
];
const DOOR_CYCLE_STEP_MS = 260;

export default function EntreeResidencePage() {
  const router = useRouter();
  const [sceneIndex, setSceneIndex] = useState(0);
  const [gateOpen, setGateOpen] = useState(false);
  const [buildingZoomed, setBuildingZoomed] = useState(false);
  const [pathAdvanced, setPathAdvanced] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const [doorCycleIdx, setDoorCycleIdx] = useState(0);
  const timerRef = useRef(null);
  const subTimerRef = useRef(null);
  const cycleIntervalRef = useRef(null);

  const stage = SCENES[sceneIndex];

  // Avance automatiquement d'une scène à l'autre selon SCENE_MS ; s'arrête
  // sur "heritage" (dernière scène, attend un clic — voir goToHeritage).
  useEffect(() => {
    const durationMs = SCENE_MS[stage];
    if (durationMs == null) return undefined;
    timerRef.current = setTimeout(() => {
      setSceneIndex((i) => Math.min(i + 1, SCENES.length - 1));
    }, durationMs);
    return () => clearTimeout(timerRef.current);
  }, [stage]);

  // Sous-animations propres à certaines scènes.
  useEffect(() => {
    clearTimeout(subTimerRef.current);
    clearInterval(cycleIntervalRef.current);

    if (stage === "gate") {
      subTimerRef.current = setTimeout(() => setGateOpen(true), 1000);
    }

    if (stage === "path") {
      subTimerRef.current = setTimeout(() => setPathAdvanced(true), 80);
    }

    if (stage === "building") {
      subTimerRef.current = setTimeout(() => setBuildingZoomed(true), 80);
    }

    if (stage === "door-cycle") {
      let i = 0; // scène jouée une seule fois : doorCycleIdx vaut déjà 0
      cycleIntervalRef.current = setInterval(() => {
        i = (i + 1) % DOOR_CYCLE_IMAGES.length;
        setDoorCycleIdx(i);
      }, DOOR_CYCLE_STEP_MS);
    }

    if (stage === "door-open") {
      subTimerRef.current = setTimeout(() => setDoorOpen(true), 80);
    }

    return () => {
      clearTimeout(subTimerRef.current);
      clearInterval(cycleIntervalRef.current);
    };
  }, [stage]);

  useEffect(() => {
    return () => {
      clearTimeout(timerRef.current);
      clearTimeout(subTimerRef.current);
      clearInterval(cycleIntervalRef.current);
    };
  }, []);

  function goToHeritage() {
    router.push("/heritage");
  }

  const sceneAt = (name) => SCENES.indexOf(name) <= sceneIndex;
  const sceneIs = (name) => stage === name;

  return (
    <>
      <style>{`
        .er {
          position: fixed;
          inset: 0;
          z-index: 9999;
          background: #000;
          overflow: hidden;
        }

        .er-glow {
          position: absolute;
          inset: 0;
          background: radial-gradient(circle at 50% 42%, rgba(217,163,95,0.16), transparent 60%);
          pointer-events: none;
          z-index: 5;
        }

        .er-scene {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.7s ease;
        }
        .er-scene-active {
          opacity: 1;
          pointer-events: auto;
        }

        /* Scène 1 — portail */
        .er-doorway {
          position: relative;
          width: min(280px, 60vw);
          height: min(420px, 78vh);
          perspective: 1400px;
          overflow: hidden;
          border-radius: 4px;
          animation: erApproachGate 1s ease-out both;
        }
        @keyframes erApproachGate {
          0%   { transform: scale(0.88); }
          100% { transform: scale(1); }
        }
        .er-frame {
          position: absolute;
          inset: -14px;
          border: 1px solid rgba(217, 163, 95, 0.55);
          border-radius: 4px;
          box-shadow: 0 0 40px rgba(217, 163, 95, 0.18), inset 0 0 24px rgba(217, 163, 95, 0.08);
          pointer-events: none;
          z-index: 3;
        }
        .er-door {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 50%;
          background-image: url('/images/entree-residence/portail-residence.png');
          background-size: 200% 100%;
          transition: transform 1.8s cubic-bezier(0.65, 0, 0.35, 1), box-shadow 1.8s ease;
          transform-style: preserve-3d;
          box-shadow: 0 0 22px rgba(217, 163, 95, 0.28);
          z-index: 2;
        }
        .er-door-left {
          left: 0;
          background-position: left center;
          transform-origin: left center;
          transform: rotateY(0deg);
        }
        .er-door-right {
          right: 0;
          background-position: right center;
          transform-origin: right center;
          transform: rotateY(0deg);
        }
        .er-gate-open .er-door-left {
          transform: rotateY(-112deg);
          box-shadow: none;
        }
        .er-gate-open .er-door-right {
          transform: rotateY(112deg);
          box-shadow: none;
        }

        /* Scène 2 — chemin (léger travelling avant) */
        .er-fullbleed {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          transform: scale(1) translateY(0);
          transition: transform 2.3s cubic-bezier(0.22, 0.61, 0.36, 1);
        }
        .er-path-advanced {
          transform: scale(1.24) translateY(-2%);
        }

        /* Scène 3 — bâtiment, zoom vers sa porte */
        .er-building {
          transform-origin: 50% 78%;
          transition: transform 3.1s cubic-bezier(0.22, 0.61, 0.36, 1);
        }
        .er-building-zoomed {
          transform: scale(2.35);
        }

        /* Scènes 4/5 — porte du bâtiment, cadrée (illustration détourée) */
        .er-door-frame {
          position: relative;
          width: min(320px, 62vw);
          height: min(460px, 74vh);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .er-door-illustration {
          max-width: 100%;
          max-height: 100%;
          object-fit: contain;
          filter: drop-shadow(0 0 26px rgba(217, 163, 95, 0.35));
          opacity: 0;
          transform: scale(1.08);
          transition: opacity 0.6s ease, transform 0.9s cubic-bezier(0.22, 0.61, 0.36, 1);
        }
        .er-door-illustration-active {
          opacity: 1;
          transform: scale(1);
        }

        /* Scène 6 — les 2 battants de la porte du bâtiment s'ouvrent */
        .er-door-split {
          position: relative;
          width: min(320px, 62vw);
          height: min(460px, 74vh);
          perspective: 1400px;
        }
        .er-door-leaf {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 50%;
          background-repeat: no-repeat;
          background-size: 200% 100%;
          transition: transform 1.7s cubic-bezier(0.65, 0, 0.35, 1);
          transform-style: preserve-3d;
        }
        .er-door-leaf-left {
          left: 0;
          background-image: url('/images/entree-residence/porte5-gauche.png');
          background-position: left center;
          transform-origin: left center;
          transform: rotateY(0deg);
        }
        .er-door-leaf-right {
          right: 0;
          background-image: url('/images/entree-residence/porte5-droite.png');
          background-position: right center;
          transform-origin: right center;
          transform: rotateY(0deg);
        }
        .er-doors-open .er-door-leaf-left {
          transform: rotateY(-100deg);
        }
        .er-doors-open .er-door-leaf-right {
          transform: rotateY(100deg);
        }

        /* Scène 7 — la page /heritage grossit depuis la porte ouverte */
        .er-heritage-overlay {
          position: fixed;
          inset: 0;
          z-index: 10000;
          overflow: hidden;
          transform-origin: 50% 55%;
          transform: scale(0.05);
          opacity: 0;
          animation: erHeritageGrow 0.9s cubic-bezier(0.22, 0.61, 0.36, 1) forwards;
          cursor: pointer;
        }
        @keyframes erHeritageGrow {
          0%   { transform: scale(0.05); opacity: 0; }
          40%  { opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        .er-heritage-content {
          pointer-events: none;
          height: 100%;
          overflow-y: auto;
        }
        .er-heritage-cta {
          position: fixed;
          left: 50%;
          bottom: 40px;
          transform: translateX(-50%);
          z-index: 10001;
          border: 1.5px solid rgba(217, 163, 95, 0.7);
          border-radius: 9999px;
          padding: 5.25px 15px;
          font-size: 9.75px;
          font-style: italic;
          letter-spacing: 0.06em;
          color: #d9a35f;
          background: rgba(0,0,0,0.55);
          font-family: var(--font-cormorant), Georgia, "Times New Roman", serif;
          pointer-events: none;
        }

        @media (prefers-reduced-motion: reduce) {
          .er-doorway { animation: none; }
          .er-door, .er-fullbleed, .er-building, .er-door-illustration, .er-door-leaf, .er-heritage-overlay {
            transition: none;
            animation: none;
          }
        }
      `}</style>

      <section className="er">
        <div className="er-glow" />

        <div className={`er-scene ${sceneIs("gate") ? "er-scene-active" : ""}`}>
          <div className={`er-doorway ${gateOpen ? "er-gate-open" : ""}`}>
            <div className="er-door er-door-left" />
            <div className="er-door er-door-right" />
            <div className="er-frame" />
          </div>
        </div>

        <div className={`er-scene ${sceneIs("path") ? "er-scene-active" : ""}`}>
          <img
            className={`er-fullbleed ${pathAdvanced ? "er-path-advanced" : ""}`}
            src="/images/entree-residence/chemin.png"
            alt=""
          />
        </div>

        <div className={`er-scene ${sceneIs("building") ? "er-scene-active" : ""}`}>
          <img
            className={`er-fullbleed er-building ${buildingZoomed ? "er-building-zoomed" : ""}`}
            src="/images/entree-residence/batiment-residence.png"
            alt=""
          />
        </div>

        <div className={`er-scene ${sceneIs("door-zoom") ? "er-scene-active" : ""}`}>
          <div className="er-door-frame">
            <img
              className={`er-door-illustration ${sceneAt("door-zoom") ? "er-door-illustration-active" : ""}`}
              src="/images/entree-residence/porte1.png"
              alt=""
            />
          </div>
        </div>

        <div className={`er-scene ${sceneIs("door-cycle") ? "er-scene-active" : ""}`}>
          <div className="er-door-frame">
            <img
              className="er-door-illustration er-door-illustration-active"
              src={DOOR_CYCLE_IMAGES[doorCycleIdx]}
              alt=""
            />
          </div>
        </div>

        <div className={`er-scene ${sceneIs("door-open") ? "er-scene-active" : ""}`}>
          <div className={`er-door-split ${doorOpen ? "er-doors-open" : ""}`}>
            <div className="er-door-leaf er-door-leaf-left" />
            <div className="er-door-leaf er-door-leaf-right" />
          </div>
        </div>
      </section>

      {sceneIs("heritage") && (
        <div className="er-heritage-overlay" role="button" tabIndex={0} onClick={goToHeritage}>
          <div className="er-heritage-content">
            <HeritagePage />
          </div>
          <div className="er-heritage-cta">Entrer →</div>
        </div>
      )}
    </>
  );
}
