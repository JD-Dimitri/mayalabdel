"use client";

// Rond drapeau « comme sur le site » (même rendu que
// src/components/layout/LanguageSwitcher.jsx : rond bordé d'or, halo, fond
// noir, ouverture animée, fermeture automatique après 10 s), mais CONTRÔLÉ :
// il choisit une langue (ex. celle d'un e-mail) sans changer la langue du site.
// Déploiement HORIZONTAL sur PC (≥ 857 px), VERTICAL sur mobile / tablette.

import { useEffect, useRef, useState } from "react";
import { CLIENT_LANGS } from "@/lib/gestion/i18n.mjs";

export default function FlagLanguagePicker({ value = "fr", onChange, label = "Changer de langue" }) {
  const [open, setOpen] = useState(false);
  const timer = useRef(null);
  const current = CLIENT_LANGS.find((l) => l.code === value) || CLIENT_LANGS[0];
  const others = CLIENT_LANGS.filter((l) => l.code !== current.code);

  const openIt = () => { clearTimeout(timer.current); setOpen(true); timer.current = setTimeout(() => setOpen(false), 10000); };
  const closeIt = () => { clearTimeout(timer.current); setOpen(false); };
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <span className="flp">
      <style>{`
        .flp { position:relative; display:inline-flex; z-index:20; vertical-align:middle; }
        .flp-dot { display:flex; align-items:center; justify-content:center; overflow:hidden; padding:0; border-radius:9999px; width:14px; height:14px; border:1px solid rgba(217,163,95,.8); background:rgba(0,0,0,.85); box-shadow:0 0 10px rgba(217,163,95,.45); cursor:pointer; transition:transform .5s, border-color .5s; }
        .flp-dot:hover { transform:scale(1.05); border-color:#f4c77c; }
        .flp-dot img { width:100%; height:100%; border-radius:9999px; object-fit:cover; display:block; }
        .flp-opt { width:14px; height:14px; border-color:rgba(217,163,95,.65); background:rgba(0,0,0,.9); box-shadow:0 0 8px rgba(217,163,95,.35); }
        .flp-menu { position:absolute; display:flex; flex-direction:column; gap:4px; padding:6px; border-radius:9999px; background:rgba(0,0,0,.95); box-shadow:0 4px 14px rgba(0,0,0,.6); transition:opacity .7s, transform .7s; left:-8px; top:19px; }
        .flp-menu.is-closed { opacity:0; transform:translateY(-8px); pointer-events:none; }
        .flp-menu.is-open { opacity:1; transform:none; pointer-events:auto; }
        @media (min-width:857px) {
          .flp-dot, .flp-opt { width:19px; height:19px; }
          .flp-menu { flex-direction:row; left:24px; top:-6px; }
          .flp-menu.is-closed { transform:translateX(-8px); }
        }
      `}</style>
      <button type="button" className="flp-dot" aria-label={`${label} (${current.label})`} aria-expanded={open} title={current.label} onClick={() => (open ? closeIt() : openIt())}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={current.flag} alt={current.label} />
      </button>
      <span className={`flp-menu ${open ? "is-open" : "is-closed"}`} role="listbox" aria-label={label}>
        {others.map((l) => (
          <button key={l.code} type="button" role="option" aria-selected="false" className="flp-dot flp-opt" aria-label={l.label} title={l.label} tabIndex={open ? 0 : -1} onClick={() => { onChange?.(l.code); closeIt(); }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={l.flag} alt={l.label} />
          </button>
        ))}
      </span>
    </span>
  );
}
