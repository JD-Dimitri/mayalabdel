"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Espace uniforme avant le footer, sur TOUTES les pages.
 *
 * Référence : /residence — 72 px entre le bas du bouton « Vidéo » et la
 * ligne supérieure du footer (border-top).
 *
 * Les pages se terminent par des contenus différents (bouton, image, texte
 * avec interligne, liens…) : un padding fixe ne donne donc jamais le même
 * écart VISIBLE. Ce composant mesure le bas réel du dernier élément visible
 * de <main> (glyphes du texte, image, bouton, bordure, image de fond) et
 * corrige la marge basse de <main> pour que l'écart soit exactement 72 px,
 * quel que soit le contenu. Le contenu des pages n'est jamais modifié.
 */
const TARGET_GAP = 72;
const MEDIA = new Set(["IMG", "VIDEO", "SVG", "BUTTON", "INPUT", "TEXTAREA", "SELECT", "CANVAS", "IFRAME", "HR", "PICTURE"]);

function visibleBottom(main) {
  let max = -Infinity;
  const range = document.createRange();
  for (const el of main.querySelectorAll("*")) {
    if (el.closest("[role=dialog], [aria-modal=true]")) continue;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || cs.position === "fixed" || Number(cs.opacity) === 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;

    const isMedia = MEDIA.has(el.tagName.toUpperCase());
    const hasBorder = parseFloat(cs.borderBottomWidth) > 0 && !/,\s*0\)$/.test(cs.borderBottomColor) && cs.borderBottomStyle !== "none";
    const hasBgImage = cs.backgroundImage !== "none" && !cs.backgroundImage.startsWith("radial-gradient") && !cs.backgroundImage.startsWith("linear-gradient");

    if (isMedia || hasBorder || hasBgImage) {
      max = Math.max(max, r.bottom);
      continue;
    }
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      range.selectNodeContents(n);
      for (const rr of range.getClientRects()) {
        if (rr.height > 0 && rr.width > 0) max = Math.max(max, rr.bottom);
      }
    }
  }
  return max;
}

export default function FooterGap() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    const main = document.querySelector("main.luxury-editorial");
    const footer = main?.nextElementSibling?.tagName === "FOOTER" ? main.nextElementSibling : document.querySelector("footer");
    if (!main || !footer) return;

    let frame = 0;
    const adjust = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const bottom = visibleBottom(main);
        if (!Number.isFinite(bottom)) return;
        const current = parseFloat(main.style.marginBottom) || 0;
        const gap = footer.getBoundingClientRect().top - bottom;
        const next = Math.round((current + TARGET_GAP - gap) * 100) / 100;
        if (Math.abs(next - current) > 0.25) main.style.marginBottom = `${next}px`;
      });
    };

    adjust();
    const ro = new ResizeObserver(adjust);
    ro.observe(main);
    const mo = new MutationObserver(adjust);
    mo.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "src"] });
    window.addEventListener("resize", adjust);
    window.addEventListener("load", adjust);
    document.fonts?.ready.then(adjust);
    main.addEventListener("load", adjust, true); // images chargées

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener("resize", adjust);
      window.removeEventListener("load", adjust);
      main.removeEventListener("load", adjust, true);
    };
  }, [pathname]);

  return null;
}
