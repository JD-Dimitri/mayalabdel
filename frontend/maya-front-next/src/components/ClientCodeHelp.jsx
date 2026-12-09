"use client";

// V5.1 §18-21 / V5.2 — assistance « Code client : problème ? ».
// Petit « ? » doré, fin, sans cadre ni fond, zone tactile transparente de 44 × 44 px, focus clavier.
// Le panneau ne s'ouvre qu'au clic (jamais automatiquement après une erreur). « Contacter La Maison »
// ouvre la Correspondance privée dans la langue courante, avec un objet et un message préremplis,
// modifiables, jamais envoyés automatiquement. Aucun code n'est placé dans l'adresse.
import { useEffect, useId, useRef, useState } from "react";
import { CLIENT_HELP, correspondanceHelpUrl } from "@/lib/clientHelp";

export default function ClientCodeHelp({ lang = "fr", align = "center" }) {
  const t = CLIENT_HELP[lang] || CLIENT_HELP.fr;
  const [open, setOpen] = useState(false);
  const id = useId();
  const btn = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <style>{`
        .cch-q { display:inline-flex; align-items:center; justify-content:center; width:44px; height:44px; margin:0; padding:0; border:0; background:transparent; color:rgba(217,163,95,.7); font-family:var(--font-cormorant, Georgia, serif); font-size:15px; font-weight:300; line-height:1; cursor:pointer; flex:0 0 44px; transition:color .25s; }
        .cch-q:hover { color:#e7b46a; }
        .cch-q:focus-visible { outline:1px solid rgba(217,163,95,.8); outline-offset:-10px; border-radius:50%; }
        .cch-panel { max-width:300px; margin:10px auto 0; padding:12px 16px; border:1px solid rgba(217,163,95,.4); background:rgba(217,163,95,.04); font-family:var(--font-cormorant, Georgia, serif); color:#f5f0e8; text-align:center; }
        .cch-title { margin:0 0 6px; color:#e7b46a; font-size:15px; letter-spacing:.08em; }
        .cch-text { margin:0 0 10px; font-size:14px; line-height:1.5; color:rgba(248,244,236,.85); }
        .cch-cta { display:inline-flex; align-items:center; min-height:44px; padding:0 14px; border:1px solid rgba(217,163,95,.7); color:#d9a35f; font-style:italic; font-size:14px; text-decoration:none; }
        .cch-cta:hover { color:#fff; border-color:#d9a35f; }
      `}</style>
      <button ref={btn} type="button" className="cch-q" aria-label={t.aria} aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>?</button>
      {open && (
        <div id={id} className="cch-panel" role="region" aria-label={t.title} dir={lang === "ar" ? "rtl" : "ltr"} style={{ textAlign: align }}>
          <p className="cch-title">{t.title}</p>
          <p className="cch-text">{t.text}</p>
          <a className="cch-cta" href={correspondanceHelpUrl(lang)}>{t.contact}</a>
        </div>
      )}
    </>
  );
}
