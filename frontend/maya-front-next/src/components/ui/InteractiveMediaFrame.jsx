"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import CloudMistVideoFrame from "@/components/ui/CloudMistVideoFrame";

// Cadre interactif image <-> vidéo, superposées à l'identique (même cadre,
// même ratio, object-fit: contain, fond noir) pour ne jamais sauter visuellement
// entre les deux. Cycle à 3 clics/taps : image -> vidéo (lecture) -> vidéo
// (pause) -> image -> ... Si la vidéo arrive à sa fin naturellement, retour à
// l'image fixe (comme un 3e clic implicite) : bee et flower réapparaissent.
//
// L'état "image" peut être composé de deux calques (flower en base +
// bee en incrustation, positionnée via overlayStyle) plutôt qu'une image
// unique aplatie — voir overlaySrc/overlayStyle.
//
// La vidéo UNIQUEMENT est enveloppée dans CloudMistVideoFrame (voir
// src/components/ui/CloudMistVideoFrame.jsx) : masque organique en dégradé
// radial (jamais un rectangle net) entouré d'une brume dorée floue —
// aucune bordure visible avec le fond noir de la page. L'image fixe
// (fleur + abeille) initiale reste volontairement SANS cet effet.
//
// Cycle de sobriété (site de luxe) :
//  1) "séquence" — au tout premier chargement de la page UNIQUEMENT,
//     l'abeille passe par SEQUENCE_WAYPOINTS (~30 min au total). Pendant
//     cette séquence, la vidéo est verrouillée (clic sans effet) — voir
//     onLockedChange.
//  2) une fois la séquence terminée, la vidéo devient activable (au clic/tap,
//     selon le désir de l'utilisateur) pour AVAILABLE_MS (20 min).
//  3) si l'utilisateur clique : la vidéo joue normalement (play -> pause ->
//     image). Dès le retour à l'image (fin naturelle ou 3e clic), un verrou
//     simple de 20 min démarre (lockPostVideo) — PAS un redémarrage de la
//     séquence abeille/fleur complète — suivi d'une nouvelle fenêtre de 20
//     min activable, et ainsi de suite en boucle.
//  4) le point "." cliquable de la page résidence (voir forcePlayNow) peut
//     forcer un lancement immédiat pendant un verrou, mais seulement 3 fois
//     sur 10 lancements au total (DOT_QUOTA/DOT_WINDOW) — au-delà, il
//     redevient inerte jusqu'à la fenêtre suivante de 10 lancements.
const InteractiveMediaFrame = forwardRef(function InteractiveMediaFrame({
  imageSrc,
  overlaySrc,
  overlayAlt = "",
  overlayStyle,
  videoSrc,
  imageAlt = "",
  className = "",
  onLockedChange,
  onDotAvailableChange,
}, ref) {
  const TEN_MIN_MS = 10 * 60 * 1000;
  const FIVE_SEC_MS = 5000;

  // Positions 1, 2 et 6 (repos) tiennent 10 minutes ; 3, 4 et 5 (vol de
  // transition) ne tiennent que 5 secondes.
  const SEQUENCE_WAYPOINTS = [
    { left: "12%", top: "8%",  holdMs: TEN_MIN_MS },  // 1
    { left: "30%", top: "13%", holdMs: TEN_MIN_MS },  // 2
    { left: "52%", top: "19%", holdMs: FIVE_SEC_MS }, // 3
    { left: "28%", top: "29%", holdMs: FIVE_SEC_MS }, // 4
    { left: "44%", top: "36%", holdMs: FIVE_SEC_MS }, // 5
    { left: "12%", top: "8%",  holdMs: TEN_MIN_MS },  // 6
  ];
  const AVAILABLE_MS = 20 * 60 * 1000; // fenêtre où la vidéo est activable / durée du verrou simple post-vidéo

  // Quota du point "." cliquable (voir forcePlayNow) : utilisable seulement
  // DOT_QUOTA fois sur DOT_WINDOW lancements de vidéo au total (dot ou non),
  // au-delà il redevient inerte jusqu'à la fenêtre suivante.
  const DOT_QUOTA = 3;
  const DOT_WINDOW = 10;

  const [status, setStatus] = useState("image"); // "image" | "playing" | "paused"
  const [locked, setLocked] = useState(true); // true tant que la séquence/le verrou tourne
  const [waypointIndex, setWaypointIndex] = useState(0);
  const [playStats, setPlayStats] = useState({ totalPlays: 0, dotPlays: 0 });
  const videoRef = useRef(null);
  const cycleTimerRef = useRef(null);

  // Enregistre un lancement de vidéo (via le point ou via un clic normal
  // après déverrouillage) — fait tourner la fenêtre de DOT_WINDOW
  // lancements dans laquelle le point n'est utilisable que DOT_QUOTA fois.
  function recordPlay(viaDot) {
    setPlayStats((s) => {
      let totalPlays = s.totalPlays + 1;
      let dotPlays = s.dotPlays + (viaDot ? 1 : 0);
      if (totalPlays >= DOT_WINDOW) {
        totalPlays = 0;
        dotPlays = 0;
      }
      return { totalPlays, dotPlays };
    });
  }

  const dotAvailable = locked && playStats.dotPlays < DOT_QUOTA;

  useEffect(() => {
    onDotAvailableChange?.(dotAvailable);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dotAvailable]);

  // Ambiance de la vidéo — bee-landing-on-flower, jouée 3,5s dès le
  // démarrage de la lecture puis coupée net, peu importe la durée réelle du
  // fichier ou de la vidéo (jamais de son sur la vidéo elle-même, qui reste
  // `muted`).
  const BEE_LANDING_VOLUME = 0.45;
  const BEE_LANDING_DURATION_MS = 3500;
  const beeLandingAudioRef = useRef(null);
  const beeLandingTimerRef = useRef(null);

  useEffect(() => {
    const beeLanding = beeLandingAudioRef.current;
    clearTimeout(beeLandingTimerRef.current);

    if (status === "playing" && beeLanding) {
      beeLanding.volume = BEE_LANDING_VOLUME;
      beeLanding.currentTime = 0;
      beeLanding.play()?.catch(() => {});
      beeLandingTimerRef.current = setTimeout(() => {
        beeLanding.pause();
      }, BEE_LANDING_DURATION_MS);
    } else {
      beeLanding?.pause();
    }

    return () => clearTimeout(beeLandingTimerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // Ambiance de fond — birds-forest + river-flowing (demande explicite) :
  // démarrent 2s AVANT la vidéo (voir AMBIANCE_LEAD_MS, la vidéo ne se
  // révèle visuellement qu'après ce délai — voir handleActivate/
  // forcePlayNow), s'arrêtent 2s APRÈS la fin de la vidéo (voir
  // AMBIANCE_TRAIL_MS, qu'elle se termine naturellement — handleEnded — ou
  // via le clic pause — handleActivate). bee-landing-on-flower reste,
  // lui, calé sur le début réel de la vidéo (inchangé, voir plus haut).
  const AMBIANCE_LEAD_MS = 2000;
  const AMBIANCE_TRAIL_MS = 2000;
  const FOREST_VOLUME = 0.4;
  const RIVER_VOLUME = 0.35;
  const forestAudioRef = useRef(null);
  const riverAudioRef = useRef(null);
  const videoStartTimerRef = useRef(null);
  const ambianceStopTimerRef = useRef(null);

  function playAmbiance() {
    clearTimeout(ambianceStopTimerRef.current);
    const forest = forestAudioRef.current;
    const river = riverAudioRef.current;
    if (forest) {
      forest.volume = FOREST_VOLUME;
      forest.play()?.catch(() => {});
    }
    if (river) {
      river.volume = RIVER_VOLUME;
      river.play()?.catch(() => {});
    }
  }

  function scheduleStopAmbiance() {
    clearTimeout(ambianceStopTimerRef.current);
    ambianceStopTimerRef.current = setTimeout(() => {
      forestAudioRef.current?.pause();
      riverAudioRef.current?.pause();
    }, AMBIANCE_TRAIL_MS);
  }

  function stepSequence(index) {
    setWaypointIndex(index);
    const holdMs = SEQUENCE_WAYPOINTS[index].holdMs;

    if (index < SEQUENCE_WAYPOINTS.length - 1) {
      cycleTimerRef.current = setTimeout(() => stepSequence(index + 1), holdMs);
      return;
    }

    // Séquence terminée : la vidéo devient activable pour AVAILABLE_MS.
    cycleTimerRef.current = setTimeout(() => {
      setLocked(false);
      cycleTimerRef.current = setTimeout(() => startSequence(), AVAILABLE_MS);
    }, holdMs);
  }

  function startSequence() {
    clearTimeout(cycleTimerRef.current);
    setLocked(true);
    stepSequence(0);
  }

  // Verrou simple post-vidéo (demande explicite) : une fois la vidéo vue au
  // moins une fois, on ne repasse plus par la séquence abeille/fleur
  // complète (~30 min) — juste un verrou plat de AVAILABLE_MS (20 min),
  // suivi d'une fenêtre activable de AVAILABLE_MS, en boucle tant que
  // l'utilisateur ne relance pas la vidéo.
  function lockPostVideo() {
    clearTimeout(cycleTimerRef.current);
    setLocked(true);
    cycleTimerRef.current = setTimeout(() => {
      setLocked(false);
      cycleTimerRef.current = setTimeout(() => lockPostVideo(), AVAILABLE_MS);
    }, AVAILABLE_MS);
  }

  // Séquence initiale à l'arrivée sur la page.
  useEffect(() => {
    startSequence();
    return () => {
      clearTimeout(cycleTimerRef.current);
      clearTimeout(videoStartTimerRef.current);
      clearTimeout(ambianceStopTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    onLockedChange?.(locked);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked]);

  function handleActivate() {
    if (locked) return;
    const video = videoRef.current;

    if (status === "image") {
      // Un démarrage est déjà programmé (délai d'ambiance en cours) —
      // ignore le clic plutôt que de le repousser encore.
      if (videoStartTimerRef.current) return;
      recordPlay(false);
      playAmbiance();
      videoStartTimerRef.current = setTimeout(() => {
        videoStartTimerRef.current = null;
        if (video) {
          video.currentTime = 0;
          video.play()?.catch(() => {});
        }
        setStatus("playing");
      }, AMBIANCE_LEAD_MS);
      return;
    }

    if (status === "playing") {
      if (video) video.pause();
      setStatus("paused");
      scheduleStopAmbiance();
      return;
    }

    // status === "paused" -> retour à l'image fixe (bee + flower), puis un
    // verrou simple de 20 min démarre (voir lockPostVideo) — plus de
    // redémarrage de la séquence abeille/fleur complète.
    if (video) {
      video.pause();
      video.currentTime = 0;
    }
    setStatus("image");
    lockPostVideo();
  }

  // Déclenchement manuel externe (voir le point "." cliquable sur la page
  // résidence, collé à "luxe.") : lance la vidéo immédiatement sans
  // attendre la fin du verrou en cours — uniquement si elle est
  // actuellement verrouillée ET que le quota du point n'est pas épuisé
  // (voir dotAvailable/DOT_QUOTA), pour ne jamais interrompre une lecture
  // déjà en cours ni offrir une action qu'il ne peut plus réaliser. Reçoit
  // le même délai d'ambiance (AMBIANCE_LEAD_MS) que le clic normal, pour
  // un rendu cohérent.
  function forcePlayNow() {
    if (!dotAvailable || videoStartTimerRef.current) return;
    clearTimeout(cycleTimerRef.current);
    setLocked(false);
    recordPlay(true);
    playAmbiance();
    videoStartTimerRef.current = setTimeout(() => {
      videoStartTimerRef.current = null;
      const video = videoRef.current;
      if (video) {
        video.currentTime = 0;
        video.play()?.catch(() => {});
      }
      setStatus("playing");
    }, AMBIANCE_LEAD_MS);
  }

  useImperativeHandle(ref, () => ({ triggerNow: forcePlayNow }));

  function handleKeyDown(event) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleActivate();
    }
  }

  // Fin naturelle de la vidéo (sans passer par le clic pause) -> image fixe
  // (bee + flower), puis verrou simple de 20 min (voir lockPostVideo).
  function handleEnded() {
    const video = videoRef.current;
    if (video) video.currentTime = 0;
    setStatus("image");
    lockPostVideo();
    scheduleStopAmbiance();
  }

  const waypoint = SEQUENCE_WAYPOINTS[waypointIndex];

  return (
    <div
      role="button"
      tabIndex={0}
      aria-disabled={locked}
      aria-label="Lancer, mettre en pause ou arrêter l'animation fleur et abeille"
      onClick={handleActivate}
      onKeyDown={handleKeyDown}
      className={["relative mx-auto bg-black", className].join(" ")}
      style={{ width: "min(75.25vw, 490px)", aspectRatio: "1 / 1", cursor: locked ? "default" : "pointer" }}
    >
      <img
        src={imageSrc}
        alt={imageAlt}
        className="absolute inset-0 h-full w-full object-contain object-center transition-opacity duration-500 ease-in-out"
        style={{ opacity: status === "image" ? 1 : 0 }}
      />

      {overlaySrc && (
        <img
          src={overlaySrc}
          alt={overlayAlt}
          aria-hidden={overlayAlt ? undefined : "true"}
          className="rf-bee-step pointer-events-none absolute object-contain transition-opacity duration-500 ease-in-out"
          style={{
            opacity: status === "image" ? 1 : 0,
            left: waypoint.left,
            top: waypoint.top,
            ...overlayStyle,
          }}
        />
      )}

      <audio ref={beeLandingAudioRef} src="/audio/bee-landing-on-flower.mp3" preload="none" />
      <audio ref={forestAudioRef} src="/audio/birds-forest.mp3" loop preload="none" />
      <audio ref={riverAudioRef} src="/audio/river-flowing.mp3" loop preload="none" />

      {/* Vidéo enveloppée dans CloudMistVideoFrame (masque organique en
          dégradé radial + brume dorée floue, voir
          src/components/ui/CloudMistVideoFrame.jsx) — remplace l'ancien
          halo/vignette CSS ad hoc : ses bords rectangulaires ne sont plus
          jamais visibles. Positionné en superposition exacte (inset:0) sur
          la même zone que l'image fixe, visible uniquement pendant
          playing/paused ; l'image fixe (fleur + abeille) initiale reste
          SANS cet effet, demande explicite. */}
      <CloudMistVideoFrame
        className="transition-opacity duration-500 ease-in-out"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          aspectRatio: "auto",
          marginInline: 0,
          opacity: status === "image" ? 0 : 1,
        }}
      >
        <video
          ref={videoRef}
          src={videoSrc}
          muted
          playsInline
          preload="auto"
          controls={false}
          onEnded={handleEnded}
        />
      </CloudMistVideoFrame>

      <style>{`
        /* Déplacement doux entre deux positions de la séquence (5s d'intervalle,
           mouvement lui-même plus court pour laisser un temps de pause à
           chaque étape) — jamais un saut brutal. */
        .rf-bee-step {
          transition: left 1.8s ease-in-out, top 1.8s ease-in-out, opacity 0.5s ease-in-out;
        }
      `}</style>
    </div>
  );
});

export default InteractiveMediaFrame;
