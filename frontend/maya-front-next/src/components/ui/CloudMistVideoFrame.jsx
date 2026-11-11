"use client";

// Enveloppe purement visuelle : cache la vidéo dans une forme organique
// (masque en dégradé radial elliptique, jamais un rectangle net) entourée
// d'une brume dorée floue. Ne porte aucune logique (clic, lecture, son) —
// le contenu (vidéo, image...) est passé en children, inchangé.
export default function CloudMistVideoFrame({
  children,
  className = "",
  compact = false,
  style,
}) {
  return (
    <div className={`cloud-mist-frame ${compact ? "cloud-mist-frame--compact" : ""} ${className}`} style={style}>
      <div className="cloud-mist-video-layer">
        {children}
      </div>

      <div className="cloud-mist-gold-glow" aria-hidden="true" />
      <div className="cloud-mist-edge-cover" aria-hidden="true" />
      <div className="cloud-mist-floating-haze cloud-mist-floating-haze--one" aria-hidden="true" />
      <div className="cloud-mist-floating-haze cloud-mist-floating-haze--two" aria-hidden="true" />
    </div>
  );
}
