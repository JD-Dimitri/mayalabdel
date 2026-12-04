"use client";

import { useEffect, useRef, useState } from "react";

export default function VideoModal({ src, onClose }) {
  const videoRef = useRef(null);
  // Indicateur affiché dès l'ouverture, jusqu'à la première image lisible :
  // le clic reçoit une réponse visible immédiate même si la vidéo (fichiers
  // lourds) met quelques instants à arriver.
  const [ready, setReady] = useState(false);
  // Garde anti-fermeture : sur écran tactile, le « click » qui suit le tap
  // d'ouverture peut atterrir sur le fond de la fenêtre, qui vient de
  // s'afficher sous le doigt — sans cette garde il la refermerait aussitôt.
  const openedAtRef = useRef(0);
  useEffect(() => {
    openedAtRef.current = performance.now();
  }, []);
  function closeFromBackdrop() {
    if (performance.now() - openedAtRef.current < 450) return;
    onClose();
  }

  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Certains navigateurs bloquent silencieusement l'autoplay avec son (même
  // déclenché par un clic) : on tente une lecture avec son, et si elle est
  // refusée, on démarre en muet puis on réactive le son aussitôt (autorisé
  // une fois la lecture effectivement démarrée) plutôt que de rester
  // silencieux sans que l'utilisateur comprenne pourquoi.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.play().catch(() => {
      video.muted = true;
      video.play()
        .then(() => { video.muted = false; })
        .catch(() => {});
    });
  }, [src]);

  if (!src) return null;

  return (
    <div
      onClick={closeFromBackdrop}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9998,
        background: "rgba(0,0,0,0.92)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
      }}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Fermer la vidéo"
        style={{
          position: "absolute",
          top: "14.67px",
          right: "5.67px",
          background: "transparent",
          border: "1.5px solid rgba(217,163,95,0.5)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: "14px",
          height: "14px",
          borderRadius: "50%",
          cursor: "pointer",
        }}
      >
        {/* Croix de fermeture — même taille que la croix du menu mobile
            (deux barres de 8px sur 1px, croisées à 45°). */}
        <span style={{ position: "absolute", left: "50%", top: "50%", width: "8px", height: "1px", background: "#d9a35f", borderRadius: "1px", transform: "translate(-50%, -50%) rotate(45deg)" }} />
        <span style={{ position: "absolute", left: "50%", top: "50%", width: "8px", height: "1px", background: "#d9a35f", borderRadius: "1px", transform: "translate(-50%, -50%) rotate(-45deg)" }} />
      </button>
      {!ready && (
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: "28px",
            height: "28px",
            marginLeft: "-14px",
            marginTop: "-14px",
            borderRadius: "50%",
            border: "1.5px solid rgba(217,163,95,0.25)",
            borderTopColor: "#d9a35f",
            animation: "mayaVideoSpin 0.9s linear infinite",
            pointerEvents: "none",
          }}
        />
      )}
      <video
        ref={videoRef}
        src={src}
        controls
        playsInline
        preload="auto"
        onLoadedData={() => setReady(true)}
        onPlaying={() => setReady(true)}
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: "min(900px, 100%)",
          maxHeight: "85vh",
          outline: "none",
          boxShadow: "0 0 60px rgba(217,163,95,0.15)",
        }}
      />
    </div>
  );
}
