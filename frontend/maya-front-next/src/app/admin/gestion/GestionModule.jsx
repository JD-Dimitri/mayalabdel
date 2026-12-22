"use client";

// Module de gestion des récoltes, références et codes (voir
// docs/GESTION_RECOLTES_CODES.md). Toute la logique métier est côté serveur
// (src/lib/gestion/service.mjs) ; cet écran ne fait qu'afficher et appeler
// /api/admin/gestion. Navigation V4 : 5 onglets métier (voir TABS).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { serif, pcmsStyleSheet } from "@/cms/components/ProductForm/formStyles";
import PointCapture, { reliefText, climateText } from "./PointCapture";
import ClientSpaceAdmin from "./ClientSpaceAdmin";
import TranslationsAdmin from "./TranslationsAdmin";
import HarvestFlow, { harvestFlowCss, ficheState, docsOfFiche } from "./HarvestFlow";
import TerrainTab from "./TerrainTab";
import Supervision from "./Supervision";
import { DeleteButton, DeleteAllButton, DeleteSelectionButton, ResetInformationButton, InformationCollections, SelectionBar, RowCheck, useSelection, deletionCss } from "./Deletion";
import { editModeCss, ModeBar, ModeFieldset } from "./EditMode";
import { FilePicker, uploadsCss, fmtSize } from "./Uploads";
import { parseRecipients } from "@/lib/recipients";
import { suggestColor, autoVarietyCode, normalizeName } from "@/lib/gestion/varietyColors.mjs";
import { CLIENT_LANGS, TRANSLATED_LANGS, emailText } from "@/lib/gestion/i18n.mjs";
import FlagLanguagePicker from "@/components/ui/FlagLanguagePicker";
import { productionStats, formatPercent, formatKg, formatDuration, ordinalFr, durationMinutes } from "@/lib/gestion/calc.mjs";
import { SECTORS as APIARY_SECTORS, RELIEFS as APIARY_RELIEFS, ENVIRONMENTS as APIARY_ENVIRONMENTS, ACCESS_MODES as APIARY_ACCESS, DIFFICULTIES as APIARY_DIFFICULTIES } from "@/lib/gestion/apiary.mjs";
import { parseReportText } from "@/lib/gestion/eurofinsExtract.mjs";
import { DIAL_CODES } from "@/lib/gestion/phone.mjs";

// Format officiel des codes gravés (validé le 06/12/2026) : 001-049/312.
const officialCode = (start, end, total) => { const w = Math.max(3, String(Math.max(total || 0, end || 0)).length); const pad = (n) => String(Math.max(0, n || 0)).padStart(w, "0"); return `${pad(start)}-${pad(end)}/${pad(total)}`; };

// Navigation GESTION (V4, 08/12/2026) : uniquement le parcours métier.
// Historique, Paramètres et l'administration de l'espace client sont dans
// ADMINISTRATION (/admin/historique, /admin/parametres, /admin/espace-client).
// Les codes se génèrent dans le parcours d'une récolte (onglet 2) ; leur vue
// détaillée par année reste disponible en bas de l'onglet 2.
const TABS = [
  ["dashboard", "Tableau de bord"],
  ["terrestres", "1. Données GPS-géo-météorologiques du lieu de récolte"],
  ["descriptions", "2. Descriptions des récoltes, fiches/codes produits"],
  ["varietes", "3. Description des miels"],
  ["analyses", "4. Documents des analyses Eurofins"],
  ["traductions", "5. Traductions des fiches"],
];
// Anciens liens « ?onglet=… » : redirigés vers l'onglet ou la page qui reprend la fonction.
export const LEGACY_TABS = { recoltes: "descriptions", codes: "descriptions", espace: "/admin/espace-client", historique: "/admin/historique", parametres: "/admin/parametres" };

const SHOW_DEMO = false;

const css = `
  .gm-tabs { display:flex; flex-wrap:wrap; gap:8px; justify-content:center; margin:0 auto 28px; max-width:1040px; }
  .gm-tab { border:1px solid rgba(217,163,95,.35); background:transparent; color:rgba(244,199,124,.75); padding:8px 14px; font-size:15px; cursor:pointer; }
  .gm-tab[aria-selected=true], .gm-tab[aria-current=page] { background:#d9a35f; color:#0a0a0a; }
  a.gm-tab { text-decoration:none; }
  .gm-kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:12px; margin-bottom:24px; }
  .gm-kpi { border:1px solid rgba(217,163,95,.2); padding:14px; }
  .gm-kpi b { display:block; color:#f4c77c; font-size:26px; font-weight:400; }
  .gm-kpi span { color:#fff; font-size:12px; letter-spacing:.12em; text-transform:uppercase; }
  .gm-kpi-link { background:transparent; text-align:left; cursor:pointer; font-family:inherit; } .gm-kpi-link:hover { border-color:#d9a35f; }
  .gm-table { width:100%; border-collapse:collapse; font-size:15px; color:#fff; }
  .gm-table th { text-align:left; color:rgba(217,163,95,.8); font-weight:400; font-size:12px; letter-spacing:.08em; text-transform:uppercase; padding:8px; border-bottom:1px solid rgba(217,163,95,.3); white-space:normal !important; overflow-wrap:break-word !important; word-break:normal !important; max-width:none !important; }
  .gm-table td { padding:8px; border-bottom:1px solid rgba(217,163,95,.1); vertical-align:top; }
  .gm-year { background:rgba(217,163,95,.12); color:#f4c77c; font-size:20px; letter-spacing:.12em; }
  .gm-harvest { background:rgba(255,255,255,.03); }
  .gm-scroll { overflow-x:auto; }
  .gm-chart { display:flex; gap:28px; flex-wrap:wrap; align-items:center; margin-bottom:20px; }
  .gm-legend { display:grid; gap:8px; font-size:15px; color:#fff; }
  .gm-sw { display:inline-block; width:12px; height:12px; margin-right:8px; vertical-align:middle; border-radius:2px; }
  .gm-bar { display:flex; gap:2px; height:26px; margin:8px 0 22px; }
  .gm-bar div { height:100%; border-radius:2px; min-width:2px; }
  .gm-pill { font-family:inherit; font-variant-numeric:lining-nums tabular-nums; letter-spacing:.04em; color:#f4c77c; }
  .gm-tip { position:fixed; pointer-events:none; background:#161109; border:1px solid rgba(217,163,95,.5); color:#fff; padding:6px 10px; font-size:13px; z-index:400; }
  .gm-langs { display:flex; align-items:center; gap:10px; margin:0 0 6px; min-height:28px; }
  .gm-flag { width:30px; height:30px; padding:0; border-radius:9999px; overflow:hidden; border:1px solid rgba(217,163,95,.55); background:#000; box-shadow:0 0 8px rgba(217,163,95,.3); cursor:pointer; opacity:.55; transition:transform .3s, opacity .3s; }
  .gm-flag img { width:100%; height:100%; object-fit:cover; border-radius:9999px; display:block; }
  .gm-flag:hover { opacity:.9; transform:scale(1.06); }
  .gm-flag.is-on { opacity:1; border-color:#f4c77c; box-shadow:0 0 12px rgba(244,199,124,.6); }
  .gm-tr { margin:12px 0; } .gm-tr summary { cursor:pointer; color:#d9a35f; }
  .gm-tr-row { display:grid; grid-template-columns:34px 1fr 2fr; gap:10px; align-items:start; padding:8px 0; border-top:1px solid rgba(217,163,95,.12); }
  @media (max-width:700px) { .gm-tr-row { grid-template-columns:34px 1fr; } .gm-tr-row > :last-child { grid-column:1 / -1; } }
  .gm-hw { margin:8px 0 0; padding:6px 10px; border-left:2px solid rgba(217,163,95,.5); font-size:15px; display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
  .gm-hw-label { color:#d9a35f; }
  .gm-used { display:inline-block; margin-inline-start:8px; padding:0 8px; border:1px solid rgba(224,120,90,.7); border-radius:9999px; color:#f0a085; font-size:12px; letter-spacing:.08em; text-transform:uppercase; }
  .gm-codes { background:rgba(217,163,95,.06); border:1px solid rgba(217,163,95,.4); padding:14px; margin:12px 0; font-family:inherit; font-variant-numeric:lining-nums tabular-nums; letter-spacing:.04em; font-size:14px; color:#f4c77c; max-height:260px; overflow:auto; }
  .gm-sci { display:block; font-style:italic; font-size:13px; color:#fff; margin-left:20px; }
  .gm-cc { display:inline-block; margin-left:8px; font-size:11px; letter-spacing:.08em; border:1px solid rgba(217,163,95,.45); color:#f4c77c; padding:0 5px; border-radius:3px; vertical-align:middle; }
  .gm-steps { display:flex; flex-wrap:wrap; gap:6px 14px; list-style:none; padding:0; margin:0 0 14px; font-size:14px; color:#fff; }
  .gm-steps li[aria-current=step] { color:#f4c77c; font-weight:700; } .gm-steps li.is-done { color:rgba(244,199,124,.7); }
  .gm-recap { border-left:3px solid #d9a35f; padding:4px 10px; margin:0 0 12px; }
  .gm-mini { font-size:12px; padding:2px 8px; margin-left:8px; }
  .gm-code-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:2px 12px; margin:4px 0; }
  .gm-yearsum td, .gm-yearsum th { cursor:pointer; }
  .gm-weather-help { color:#fff; line-height:1.6; margin:0 0 12px; }
  .gm-weather-row { display:flex; flex-wrap:wrap; gap:10px 18px; align-items:center; margin:0 0 12px; }
  .gm-validate { margin:22px 0 6px; padding-top:16px; border-top:1px solid rgba(217,163,95,.3); }
  .gm-box { border:1px solid rgba(217,163,95,.28); border-radius:10px; padding:14px; margin:14px 0; }
  .gm-langtext { margin:10px 0; }
  .gm-langtext-head { display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:space-between; margin:0 0 6px; }
  .gm-langtext-tabs { display:flex; flex-wrap:wrap; gap:6px; }
  .gm-langtext .is-on, .gm-codepick .is-on { background:rgba(217,163,95,.18); border-color:#d9a35f; color:#f4c77c; }
  .gm-codepick-list { display:grid; grid-template-columns:repeat(auto-fill, minmax(230px, 1fr)); gap:6px; max-height:46vh; overflow:auto; }
  .gm-codepick-list label { display:flex; gap:8px; align-items:center; flex-wrap:wrap; padding:8px 10px; border:1px solid rgba(217,163,95,.2); border-radius:8px; cursor:pointer; min-height:44px; }
  .gm-codepick-list small { width:100%; padding-left:26px; }
  .gm-space-images { display:grid; grid-template-columns:repeat(auto-fill, minmax(160px, 1fr)); gap:10px; }
  .gm-space-images figure { margin:0; display:flex; flex-direction:column; gap:6px; }
  .gm-space-images img { width:100%; aspect-ratio:4/3; object-fit:cover; border-radius:8px; border:1px solid rgba(217,163,95,.3); }
  .gm-space-block { border-top:1px solid rgba(217,163,95,.18); padding-top:10px; margin-top:10px; }
  .gm-capture-tools { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:6px 0; }
  .gm-capture-tools .is-on { background:rgba(217,163,95,.22); border-color:#d9a35f; color:#f4c77c; }
  .gm-capture-zoom { display:inline-flex; gap:6px; align-items:center; }
  .gm-capture-results { list-style:none; padding:0; margin:0 0 10px; border:1px solid rgba(217,163,95,.3); border-radius:8px; }
  .gm-capture-results button { all:unset; display:block; cursor:pointer; padding:10px 12px; width:100%; box-sizing:border-box; border-bottom:1px solid rgba(217,163,95,.15); }
  .gm-capture-results button:hover, .gm-capture-results button:focus-visible { background:rgba(217,163,95,.12); }
  .tt-part { color:#f4c77c; font-weight:400; font-size:24px; line-height:1.3; margin:36px 0 12px; padding-top:18px; border-top:1px solid rgba(217,163,95,.5); }
  .tt-sub { color:#fff; font-weight:400; font-size:19px; line-height:1.35; margin:22px 0 10px; }
  .gm-capture-modes { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin:8px 0 14px; }
  @media (max-width: 760px) { .gm-capture-modes { grid-template-columns:1fr; } }
  .gm-capture-mode { border:1px solid rgba(217,163,95,.35); border-radius:8px; padding:14px; background:rgba(217,163,95,.05); display:flex; flex-direction:column; gap:8px; }
  .gm-capture-mode-title { margin:0; color:#f4c77c; font-weight:700; letter-spacing:.08em; text-transform:uppercase; font-size:.85rem; }
  .gm-capture-mode-text { margin:0; font-size:.9rem; line-height:1.5; }
  .gm-capture-big { min-height:52px; width:100%; font-size:.95rem; margin-top:auto; }
  .gm-capture-big.is-on { background:rgba(217,163,95,.22); border-color:#d9a35f; color:#f4c77c; }
  .gpsr-nowrap { white-space:nowrap; }
  .gpsr-table td.gpsr-actions { display:flex; flex-wrap:wrap; gap:4px; min-width:200px; max-width:260px; }
  .gpsr-table td.gpsr-actions .gm-mini { white-space:nowrap; }
  .gm-capmaps { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  @media (max-width: 860px) { .gm-capmaps { grid-template-columns:1fr; } }
  .gm-capmap-title { font-size:14px; color:#d9a35f; margin:0 0 4px; }
  .gm-capmap-box { position:relative; overflow:hidden; height:min(55vh, 420px); min-height:280px; border:1px solid rgba(217,163,95,.35); border-radius:10px; background:#0b0b0b; }
  .gm-capmap-box iframe { position:absolute; inset:0; width:100%; height:100%; border:0; }
  .gm-capmap-layer { position:absolute; inset:0; pointer-events:none; }
  .gm-capmap-layer.is-on { pointer-events:auto; cursor:crosshair; touch-action:none; }
  .gm-capmap-pin { position:absolute; transform:translate(-50%,-50%); width:22px; height:22px; border-radius:50%; background:rgba(0,0,0,.75); border:2px solid #d9a35f; color:#f4c77c; font-size:11px; line-height:18px; text-align:center; pointer-events:none; }
  .gm-capmap-pin.is-active { background:#d9a35f; color:#000; box-shadow:0 0 0 4px rgba(217,163,95,.35); }
  .gm-weather-table tr.is-active td { background:rgba(217,163,95,.08); }
  .gm-weather-btn { display:block; width:100%; max-width:520px; padding:18px 20px; font-size:18px; letter-spacing:.08em; text-transform:uppercase; background:#d9a35f; color:#0a0a0a; border:0; cursor:pointer; font-family:inherit; touch-action:manipulation; }
  .gm-weather-btn:active { transform:scale(.98); } .gm-weather-btn:disabled { opacity:.6; cursor:wait; }
  .gm-imgs { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
  .gm-img { position:relative; display:inline-block; }
  .gm-img img { width:54px; height:54px; object-fit:cover; border:1px solid rgba(217,163,95,.4); display:block; }
  .gm-img button { position:absolute; top:-7px; right:-7px; width:20px; height:20px; border-radius:50%; border:1px solid #d9a35f; background:#111; color:#f4c77c; font-size:13px; line-height:16px; cursor:pointer; padding:0; }
  .gm-rcpt { color:#fff; font-size:14px; margin:-4px 0 6px; }
  .gm-honeys td { vertical-align:middle; } .gm-honeys .gm-pill { font-size:14px; }
  @media (max-width:600px) { .gm-honeys, .gm-honeys tbody, .gm-honeys tr, .gm-honeys td { display:block; width:100%; } .gm-honeys tr { border-top:1px solid rgba(217,163,95,.3); padding:6px 0; } .gm-honeys td { white-space:normal !important; text-align:left !important; border:0; padding:3px 6px; } }
  .gm-cl-bar { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:0 0 10px; }
  .gm-cl-row { display:flex; flex-wrap:wrap; align-items:center; gap:8px 12px; padding:7px 4px; border-bottom:1px solid rgba(217,163,95,.12); }
  .gm-cl-row.is-off { opacity:.45; } .gm-cl-row.is-off .gm-cl-ref { text-decoration:line-through; }
  .gm-cl-ref { font-family:inherit; font-variant-numeric:lining-nums tabular-nums; letter-spacing:.04em; color:#f4c77c; font-size:16px; min-width:150px; }
  .gm-cl-meta { flex:1 1 160px; font-size:13px; color:#fff; }
  .gm-cl-state { display:inline-flex; flex-direction:column; gap:2px; }
  .gm-cl-state b { display:inline-block; width:max-content; max-width:100%; border:1px solid; padding:1px 8px; font-size:11px; letter-spacing:.1em; font-weight:700; }
  .gm-cl-state small { color:#fff; font-size:12px; line-height:1.4; }
  .gm-cl-actions { display:flex; gap:6px; flex-wrap:wrap; }
  .gm-cl-actions .pcms-btn { font-size:12px; padding:3px 9px; }
  .gm-cl-edit { flex-basis:100%; display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:8px; padding:6px 0 4px 30px; }
  .gm-yearsum tr[aria-selected=true] td { background:rgba(217,163,95,.14); }
  @media (max-width:640px){ .gm-table { font-size:13px; }
    .gm-table th { white-space:normal !important; overflow-wrap:break-word !important; word-break:normal !important; font-size:11px; letter-spacing:0.05em; }
    .gm-weather-table thead { display:none; } .gm-weather-table, .gm-weather-table tbody { display:block; }
    .gm-weather-table tr { display:grid; grid-template-columns:1fr 1fr; gap:4px 10px; padding:10px 0; border-bottom:1px solid rgba(217,163,95,.2); }
    .gm-weather-table td { display:block; border:0; padding:0 !important; } .gm-weather-table td[data-label]::before { content:attr(data-label); display:block; font-size:10px; letter-spacing:.1em; text-transform:uppercase; color:rgba(217,163,95,.8); }
    .gm-varform thead { display:none; } .gm-varform, .gm-varform tbody { display:block; }
    .gm-varform tr { display:grid; grid-template-columns:26px 1fr; gap:8px 10px; padding:12px 0; border-bottom:1px solid rgba(217,163,95,.2); }
    .gm-varform td { display:block; border:0; padding:0 !important; } .gm-varform td:first-child { grid-row:span 4; color:#f4c77c; font-weight:700; }
    .gm-varform td[data-label]::before { content:attr(data-label); display:block; font-size:11px; letter-spacing:.1em; text-transform:uppercase; color:rgba(217,163,95,.8); margin-bottom:3px; }
    .gm-varform td input { max-width:none !important; width:100%; } .pcms-panel { padding:16px; }
    .gm-rec > thead { display:none; } .gm-rec > tbody > tr, .gm-rec > tbody > tr > td { display:block; width:100%; }
    .gm-rec > tbody > tr > td { padding:4px 8px !important; border:0; } .gm-rec > tbody > tr > td:empty { display:none; }
    .gm-rec > tbody > tr.gm-harvest { padding:8px 0; border-top:1px solid rgba(217,163,95,.3); }
    .gm-harvest-form { max-width:100% !important; } .gm-codes { grid-template-columns:repeat(auto-fill,minmax(128px,1fr)) !important; font-size:12px; } }

  /* 11/12 — une seule police dans tout l'espace Gestion : celle du site (Cormorant Garamond).
     Les majuscules existantes sont conservées ; les codes gardent des chiffres alignés. */
  .gm-root, .gm-root :is(input, select, textarea, button, option, optgroup, table, th, td, code, pre, kbd, samp) { font-family:var(--font-cormorant), Georgia, serif; }
  .gm-root .pcms-code-pill, .gm-root .gm-num { font-family:inherit; font-variant-numeric:lining-nums tabular-nums; letter-spacing:.04em; }

  /* V4 — champs de formulaire lisibles (portée : Gestion et pages d'administration qui la reprennent,
     jamais les pages publiques) : fond blanc, texte et curseur noirs, bordure visible. */
  .gm-root :is(input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=color]), select, textarea) {
    background:#fff !important; color:#000 !important; caret-color:#000; border:1px solid #8c6b3c !important; color-scheme:light; border-radius:2px; min-width:0; max-width:100%;
  }
  .gm-root :is(input, textarea)::placeholder { color:#595959 !important; opacity:1; }
  .gm-root select option, .gm-root select optgroup { background:#fff; color:#000; }
  .gm-root :is(input, select, textarea):focus-visible { outline:3px solid #d9a35f; outline-offset:1px; }
  .gm-root :is(input, select, textarea):disabled { background:#ececec !important; color:#3a3a3a !important; }
  .gm-root input[type=file] { color:#fff; max-width:100%; }
  .gm-root select { text-overflow:ellipsis; white-space:nowrap; overflow:hidden; }
  .gm-root .pcms-field { min-width:0; }
  .gm-root .pcms-form-grid { grid-template-columns:repeat(auto-fit, minmax(min(220px, 100%), 1fr)); }
  .gm-root .gm-scroll { max-width:100%; }

  /* V5 §09 — titres blancs sur fond noir (contraste AAA), filet doré conservé comme ornement. */
  .gm-root .pcms-panel-title { color:#fff; background:#000; border-bottom:1px solid rgba(217,163,95,.7); padding-bottom:8px; }
  .gm-root .pcms-section-title { color:#fff; background:#000; border-left:3px solid #d9a35f; padding-left:10px; }
  .gm-root .gm-tab, .gm-root h1, .gm-root h2, .gm-root h3 { color:#fff; }
  .gm-root .gm-tab[aria-selected=true] { color:#000; }
  /* V5 §11 — libellés en gras, blancs ; champ obligatoire signalé par un astérisque doré + texte accessible. */
  .gm-root .pcms-label { font-weight:700; color:#fff; }
  .gm-root .gm-req { color:#f4c77c; margin-left:3px; }
  /* V5.4.34.8 — champ obligatoire : libellé extra-gras et cadre épaissi (repérable sans la couleur). */
  .gm-root .pcms-field.is-required > .pcms-label { font-weight:800; text-decoration:underline; text-decoration-color:#d9a35f; text-underline-offset:3px; }
  .gm-root .pcms-field.is-required > :is(.pcms-input, .pcms-select) { border-width:2px; }
  .hf-row-actions { white-space:nowrap; } .hf-row-actions .gm-mini { margin:2px 4px 2px 0; }
  .gm-cards tr[aria-selected=true] td { background:rgba(217,163,95,.12); }
  @media (max-width:760px) {
    .gm-cards thead { display:none; } .gm-cards, .gm-cards tbody { display:block; }
    .gm-cards tr { display:grid; grid-template-columns:1fr 1fr; gap:6px 12px; padding:12px 0; border-bottom:1px solid rgba(217,163,95,.25); }
    .gm-cards td { display:block; border:0; padding:0 !important; min-width:0; overflow-wrap:anywhere; }
    .gm-cards td[data-label]::before { content:attr(data-label); display:block; font-size:10px; letter-spacing:.1em; text-transform:uppercase; color:rgba(217,163,95,.8); }
    .gm-cards td.hf-row-actions { grid-column:1 / -1; white-space:normal; }
  }
`;

async function api(dataset, action, payload, extra = {}) {
  const res = await fetch("/api/admin/gestion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dataset, action, payload, ...extra }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Opération refusée.");
  return data.result ?? data;
}

function downloadCsv(name, rows) {
  const text = "﻿" + rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function Field({ label, children, required }) {
  return (
    <label className={`pcms-field${required ? " is-required" : ""}`} style={serif}>
      <span className="pcms-label">{label}{required && <><span className="gm-req" aria-hidden="true">*</span><span className="sr-only"> (obligatoire)</span></>}</span>
      {children}
    </label>
  );
}

function useForm(initial) {
  const [v, setV] = useState(initial);
  const bind = (k) => ({ value: v[k] ?? "", onChange: (e) => setV((o) => ({ ...o, [k]: e.target.value })), className: "pcms-input" });
  return [v, setV, bind];
}

// ── Graphiques ─────────────────────────────────────────────────────────────
function Donut({ stats }) {
  const [tip, setTip] = useState(null);
  const R = 70;
  const C = 2 * Math.PI * R;
  // Décalages cumulés calculés d'avance (aucune mutation pendant le rendu).
  const offsets = stats.rows.map((_, i) => stats.rows.slice(0, i).reduce((sum, r) => sum + (r.pctCount / 100) * C, 0));
  return (
    <div style={{ position: "relative", width: 200, height: 200 }}>
      <svg width="200" height="200" viewBox="0 0 200 200" role="img" aria-label="Répartition des bocaux par variété">
        <circle cx="100" cy="100" r={R} fill="none" stroke="rgba(255,255,255,.06)" strokeWidth="26" />
        {stats.rows.map((r, idx) => {
          const len = (r.pctCount / 100) * C;
          const offset = offsets[idx];
          const gap = stats.rows.length > 1 ? 2 : 0;
          const el = (
            <circle key={r.varietyId} cx="100" cy="100" r={R} fill="none" stroke={r.color} strokeWidth="26"
              strokeDasharray={`${Math.max(0, len - gap)} ${C}`} strokeDashoffset={-offset} transform="rotate(-90 100 100)"
              onMouseMove={(e) => setTip({ x: e.clientX + 12, y: e.clientY + 12, text: `${r.code} — ${r.name} : ${r.count} (${formatPercent(r.pctCount)})` })}
              onMouseLeave={() => setTip(null)} />
          );
          return el;
        })}
        <text x="100" y="92" textAnchor="middle" fill="#f4c77c" fontSize="26">{stats.totalCount}</text>
        <text x="100" y="110" textAnchor="middle" fill="rgba(255,255,255,.55)" fontSize="11">Produits</text>
        <text x="100" y="130" textAnchor="middle" fill="#fff" fontSize="13">{formatKg(stats.totalMassG)}</text>
      </svg>
      {tip && <div className="gm-tip" style={{ left: tip.x, top: tip.y }}>{tip.text}</div>}
    </div>
  );
}

function ProductionView({ stats }) {
  if (stats.empty) return <p className="pcms-analysis-empty" style={serif}>Aucune production renseignée pour cette sélection.</p>;
  return (
    <>
      <div className="gm-chart">
        <Donut stats={stats} />
        <div className="gm-legend" style={serif}>
          {stats.rows.map((r) => (
            <div key={r.varietyId}><span className="gm-sw" style={{ background: r.color }} />{r.code} — {r.name} — {r.count} — {formatPercent(r.pctCount)}<span className="gm-sci">{r.scientificName || "nom scientifique à renseigner"}</span></div>
          ))}
        </div>
      </div>
      <div className="gm-bar" role="img" aria-label="Barre de répartition proportionnelle">
        {stats.rows.map((r) => (
          <div key={r.varietyId} title={`${r.code} ${formatPercent(r.pctCount)}`} style={{ width: `${r.pctCount}%`, background: r.color }} />
        ))}
      </div>
      <div className="gm-scroll">
        <table className="gm-table" style={serif}>
          <thead><tr><th>Variété</th><th>Code</th><th>Produits</th><th>% nombre</th><th>Poids total</th><th>% masse</th></tr></thead>
          <tbody>
            {stats.rows.map((r) => (
              <tr key={r.varietyId}><td><span className="gm-sw" style={{ background: r.color }} />{r.name}<span className="gm-sci">{r.scientificName || "nom scientifique à renseigner"}</span></td><td>{r.code}</td><td>{r.count}</td><td>{formatPercent(r.pctCount)}</td><td>{formatKg(r.massG)}</td><td>{formatPercent(r.pctMass)}</td></tr>
            ))}
            <tr><td>Total</td><td /><td>{stats.totalCount}</td><td>100,0 %</td><td>{formatKg(stats.totalMassG)}</td><td>100,0 %</td></tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

// ── Modale des codes d'une série ──────────────────────────────────────────
function CodesModal({ dataset, seriesId, onClose, onChanged }) {
  const [detail, setDetail] = useState(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [plain, setPlain] = useState(null);
  const [danger, setDanger] = useState(null);
  const [confirm, setConfirm] = useState("");
  const [password, setPassword] = useState("");
  const [open, setOpen] = useState(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/gestion?dataset=${dataset}&view=series&id=${seriesId}`);
    const data = await res.json();
    if (!res.ok) setError(data.error || "Chargement impossible.");
    else setDetail(data);
  }, [dataset, seriesId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  async function act(action, payload, extra) {
    setError("");
    try {
      const r = await api(dataset, action, payload, extra);
      if (r.codes) setPlain(r.codes);
      setDanger(null); setConfirm(""); setPassword("");
      await load(); onChanged();
      return r;
    } catch (e) { setError(e.message); }
  }

  if (!detail) return null;
  const s = detail.series;
  const rows = detail.instances.filter((i) => !query || i.commercialReference.toLowerCase().includes(query.toLowerCase()) || i.codes.some((c) => c.hint.toLowerCase().includes(query.toLowerCase())));
  const activeCodes = detail.instances.flatMap((i) => i.codes).concat(detail.seriesCodes).filter((c) => c.status === "active");
  return (
    <div className="pcms-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="pcms-modal" role="dialog" aria-modal="true" aria-label="Gestion des codes">
        <div className="pcms-modal-head">
          <div style={serif}>
            <p className="pcms-panel-title" style={{ margin: 0 }}>Codes — {s.snapshot.varietyCode} · {s.snapshot.year} · {ordinalFr(s.snapshot.harvestNumber)} récolte</p>
            <p className="pcms-hint">{s.quantity} références · série {s.status}{s.drift ? " · ÉCART avec la production actuelle" : ""} · créée le {new Date(s.createdAt).toLocaleDateString("fr-FR")}</p>
          </div>
          <button type="button" className="pcms-modal-close" onClick={onClose} aria-label="Fermer">×</button>
        </div>
        <div className="pcms-code-scroll" style={serif}>
          {error && <p className="pcms-error">{error}</p>}
          {plain && (
            <>
              <p className="pcms-notice">Codes générés — affichés UNE SEULE FOIS. Exportez-les maintenant.</p>
              <div className="gm-codes">{plain.map((c) => <div key={c.id}>{c.reference} → {c.code}</div>)}</div>
              <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => downloadCsv(`codes-${s.snapshot.varietyCode}-${s.snapshot.year}-R${s.snapshot.harvestNumber}.csv`, [["Référence", "Code client"], ...plain.map((c) => [c.reference, c.code])])}>Exporter (CSV)</button>
              <button type="button" className="pcms-btn" onClick={() => setPlain(null)}>J&apos;ai exporté les codes</button>
            </>
          )}
          <div className="pcms-actions">
            <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => act("issueCodes", { scopeType: "series", scopeId: s.id, perInstance: true })}>Générer un code client par bocal</button>
            <button type="button" className="pcms-btn" onClick={() => act("issueCodes", { scopeType: "series", scopeId: s.id })}>Un code pour toute la série</button>
            <button type="button" className="pcms-btn" onClick={() => setDanger("reset")}>Réinitialiser</button>
            <button type="button" className="pcms-btn pcms-btn-danger" onClick={() => setDanger("delete")}>Tout supprimer</button>
            <a className="pcms-btn" href={`/api/admin/gestion/export?dataset=${dataset}&type=series&id=${s.id}`}>Exporter les références</a>
          </div>
          {danger === "reset" && (
            <div className="pcms-panel">
              <p>Périmètre : {activeCodes.length} code(s) actif(s) de cette série. Chacun sera révoqué et remplacé par un nouveau code. Les références imprimées NE changent PAS.</p>
              <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => act("resetSeriesCodes", { seriesId: s.id })}>Confirmer la réinitialisation</button>
              <button type="button" className="pcms-btn" onClick={() => setDanger(null)}>Annuler</button>
            </div>
          )}
          {danger === "delete" && (
            <div className="pcms-panel">
              <p>Supprime les codes de CETTE série uniquement. Les codes déjà utilisés sont révoqués et conservés (historique). Produits, récoltes, PDF et autres séries ne sont pas touchés.</p>
              <Field label="Saisissez « je supprime tout »"><input className="pcms-input" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
              <Field label="Mot de passe administrateur"><input className="pcms-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></Field>
              <button type="button" className="pcms-btn pcms-btn-danger" disabled={confirm !== "je supprime tout" || !password} onClick={() => act("deleteSeriesCodes", { seriesId: s.id, confirmation: confirm }, { password })}>Supprimer</button>
              <button type="button" className="pcms-btn" onClick={() => setDanger(null)}>Annuler</button>
            </div>
          )}
          {detail.legacyGrants?.length > 0 && <p className="pcms-hint">{detail.legacyGrants.length} ancien(s) code(s) fiche lié(s) à la fiche produit : conservés et toujours valides.</p>}
          <input className="pcms-input" placeholder="Rechercher une référence ou un indice de code" value={query} onChange={(e) => setQuery(e.target.value)} style={{ margin: "14px 0" }} />
          <div className="gm-scroll">
            <table className="gm-table">
              <thead><tr><th>Référence</th><th>Statut</th><th>Codes clients</th><th>Utilisations</th><th>Dernière utilisation</th><th>Documents</th><th /></tr></thead>
              <tbody>
                {rows.map((i) => {
                  const last = i.codes.map((c) => c.lastUsedAt).filter(Boolean).sort().at(-1);
                  return [
                    <tr key={i.id}>
                      <td className="gm-pill">{i.commercialReference}</td>
                      <td>
                        <select className="pcms-select" value={i.status} disabled={i.status === "annule"} onChange={(e) => act("setInstanceStatus", { id: i.id, status: e.target.value })}>
                          <option value="disponible">disponible</option><option value="distribue">distribué</option><option value="annule">annulé</option>
                        </select>
                      </td>
                      <td>{i.codes.map((c) => <div key={c.id}>{c.hint} · {c.status !== "active" ? "révoqué" : c.usageCount > 0 ? <span className="gm-used">{usedLabel(c.firstUsedAt)}</span> : "actif"}</div>)}</td>
                      <td>{i.codes.reduce((n, c) => n + c.usageCount, 0)}</td>
                      <td>{last ? new Date(last).toLocaleString("fr-FR") : "—"}</td>
                      <td>{i.documentCount}</td>
                      <td><button type="button" className="pcms-btn" onClick={() => setOpen(open === i.id ? null : i.id)}>Voir</button></td>
                    </tr>,
                    open === i.id && (
                      <tr key={`${i.id}-d`}><td colSpan={7} className="pcms-hint">
                        Année {s.snapshot.year} · {ordinalFr(s.snapshot.harvestNumber)} récolte · variété {s.snapshot.varietyCode} · n° {i.serial} · {typeLabel(s.productType)} {s.unitWeightG} g · créé le {new Date(i.createdAt).toLocaleDateString("fr-FR")}
                        {i.codes.map((c) => <div key={c.id}>Code {c.hint} : créé le {new Date(c.createdAt).toLocaleDateString("fr-FR")}{c.maxUses ? `, ${c.maxUses} utilisation(s) max` : ""}{c.expiresAt ? `, expire le ${c.expiresAt}` : ""}{c.status === "active" && <button type="button" className="pcms-btn pcms-btn-danger" style={{ marginLeft: 8 }} onClick={() => act("revokeCode", { id: c.id })}>Révoquer</button>}</div>)}
                      </td></tr>
                    ),
                  ];
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

// ── Générateur d'une récolte : nombre de produits par variété -> GÉNÉRER ──
// ── Météo de la récolte : relevé sur place, ou reconstituée APRÈS la saisie ──
function HarvestWeather({ harvest, snap, dataset, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const reading = (snap.weatherReadings || []).find((r) => r.id === harvest.weatherReadingId);
  const onSite = reading && reading.kind !== "historique";
  const has = harvest.weather || (harvest.temperatureC !== null && harvest.temperatureC !== undefined);
  const origin = onSite ? "relevée sur place" : reading ? `reconstituée · ${reading.source.replace(/^Open-Meteo \((.*)\)$/, "Open-Meteo, $1")} · ${reading.period}` : has ? "saisie à la main" : "";
  const site = (snap.harvestSites || []).find((x) => x.id === harvest.siteId);
  const rucherOk = !!site || (snap.settings?.weatherLat !== null && snap.settings?.weatherLat !== undefined && snap.settings?.weatherLon !== null && snap.settings?.weatherLon !== undefined);
  const reconstruct = async () => {
    if (has && !reading && !window.confirm("Remplacer la météo saisie à la main par la météo réelle reconstituée (archives Open-Meteo) ?")) return;
    setBusy(true); setMsg(null);
    try {
      const res = await fetch("/api/admin/gestion/weather", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dataset, mode: "reconstruct", harvestId: harvest.id }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setMsg({ err: d.error || "Reconstitution impossible." });
      else { setMsg({ ok: `Météo reconstituée : ${d.reading.weather}, ${d.reading.temperatureC} °C, ${d.reading.humidityPct} % HR (${d.reading.period}).` }); await onChanged(); }
    } catch { setMsg({ err: "Reconstitution impossible (réseau)." }); }
    setBusy(false);
  };
  return (
    <div className="gm-hw">
      <span className="gm-hw-label">Météo de la récolte{site ? ` (${site.name})` : ""} :</span>{" "}
      {has ? <span>{harvest.weather}{harvest.temperatureC !== null && harvest.temperatureC !== undefined ? ` · ${harvest.temperatureC} °C` : ""}{harvest.humidityPct !== null && harvest.humidityPct !== undefined ? ` · ${harvest.humidityPct} % HR` : ""} <span className="pcms-hint">({origin})</span></span> : <span className="pcms-hint">non renseignée</span>}
      {!onSite && (
        <button type="button" className="pcms-btn gm-mini" disabled={busy || !harvest.date || !rucherOk} onClick={reconstruct}
          title={!harvest.date ? "Renseignez d'abord la date (Modifier la récolte)" : !rucherOk ? "Choisissez le lieu de récolte (Modifier la récolte)" : `Archives horaires Open-Meteo du jour et des heures de récolte, au point GPS de ${site ? site.name : "la position par défaut"}`}>
          {busy ? "Recherche…" : reading ? "Reconstituer de nouveau" : "Météo reconstituée (après coup)"}
        </button>
      )}
      {!onSite && (!harvest.date || !rucherOk) && <span className="pcms-hint"> — {!harvest.date ? "date de récolte à renseigner" : "lieu de récolte à choisir (Modifier la récolte)"}</span>}
      {msg?.ok && <p className="pcms-notice" style={{ margin: "4px 0 0" }}>{msg.ok}</p>}
      {msg?.err && <p className="pcms-error" style={{ margin: "4px 0 0" }}>{msg.err}</p>}
    </div>
  );
}

function HarvestGenerator({ harvest, snap, run, onCodes, onView, dataset, onChanged }) {
  const varieties = snap.varieties.filter((v) => v.status === "active");
  const lineOf = (vid) => snap.lines.find((l) => l.harvestId === harvest.id && l.varietyId === vid);
  const [qty, setQty] = useState(() => Object.fromEntries(varieties.map((v) => [v.id, lineOf(v.id)?.quantity || ""])));
  const [weight, setWeight] = useState(() => Object.fromEntries(varieties.map((v) => [v.id, lineOf(v.id)?.unitWeightG || 50])));
  const [openList, setOpenList] = useState(false);
  const series = snap.series.filter((s) => s.harvestId === harvest.id && s.status !== "remplacee");
  const locked = series.some((s) => s.status !== "provisoire");
  const total = varieties.reduce((n, v) => n + (Number(qty[v.id]) || 0), 0);
  const y = snap.years.find((x) => x.id === harvest.yearId)?.year;
  const [declared, setDeclared] = useState(() => (total ? String(total) : ""));
  const declaredN = Number(declared) || 0;
  const mismatch = declaredN > 0 && declaredN !== total;
  const firstFilled = varieties.find((v) => Number(qty[v.id]) > 0);
  const pad3 = (n) => String(n).padStart(3, "0");
  const [editing, setEditing] = useState(false);
  const blank = (v) => (v === null || v === undefined ? "" : String(v));
  const [ed, setEd] = useState(() => ({ siteId: harvest.siteId || "", number: blank(harvest.number), title: blank(harvest.title), date: blank(harvest.date).slice(0, 10), startTime: blank(harvest.startTime), endTime: blank(harvest.endTime), weather: blank(harvest.weather), temperatureC: blank(harvest.temperatureC), humidityPct: blank(harvest.humidityPct), period: blank(harvest.period), publicDescription: blank(harvest.publicDescription), hivesVisited: blank(harvest.production?.hivesVisited), hivesProductive: blank(harvest.production?.hivesProductive), rawHoneyKg: blank(harvest.production?.rawHoneyKg), boxesCount: blank(harvest.production?.boxesCount) }));
  const bindEd = (k) => ({ className: "pcms-input", value: ed[k], onChange: (e) => setEd({ ...ed, [k]: e.target.value }) });
  if (!varieties.length) return <p className="pcms-hint">Ajoutez d&apos;abord des variétés (onglet Variétés).</p>;
  const codesList = series.length > 0 ? (
    <table className="gm-table gm-honeys">
      <tbody>
        {series.map((s) => {
          const refs = s.references;
          return (
            <tr key={s.id}>
              <td><VarietyName v={snap.varieties.find((x) => x.id === s.varietyId)} /></td>
              <td className="gm-pill">{refs.length ? `${refs[0]} → ${refs[refs.length - 1]}` : "—"}</td>
              <td>{refs.length} code{refs.length > 1 ? "s" : ""}<div className="pcms-hint">{s.status === "provisoire" ? "provisoires" : "définitifs"}</div></td>
              <td style={{ whiteSpace: "nowrap", textAlign: "right" }}>
                <button type="button" className="pcms-btn pcms-btn-primary gm-mini" onClick={() => onView(s.id)}>Voir</button>
                <button type="button" className="pcms-btn gm-mini" title="Codes d'accès clients, réinitialisation, suppression protégée" onClick={() => onCodes(s.id)}>Accès clients</button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  ) : <p className="pcms-hint">Aucun code pour cette récolte : remplissez le formulaire en haut de page (année, N° de récolte, variétés) puis Valider.</p>;
  return (
    <div style={{ margin: "6px 0 18px" }}>
      {codesList}
      <HarvestWeather harvest={harvest} snap={snap} dataset={dataset} onChanged={onChanged} />
      <button type="button" className="pcms-btn gm-mini" style={{ margin: "8px 0" }} onClick={() => setOpenList(!openList)}>{openList ? "Fermer la modification" : "Modifier cette récolte (détails, quantités)"}</button>
      {openList && (<>
      <div className="gm-harvest-form" style={{ border: "1px solid rgba(212,175,55,.35)", borderRadius: 8, padding: "10px 14px", marginBottom: 10, maxWidth: 560 }}>
        <p style={{ margin: "0 0 6px", fontWeight: 700, letterSpacing: ".04em" }}>RÉCOLTE — {y} · {ordinalFr(harvest.number)} récolte (N° {harvest.number})</p>
        <p className="pcms-hint" style={{ margin: "0 0 8px" }}>
          {harvest.date ? new Date(harvest.date).toLocaleDateString("fr-FR") : "date non renseignée"}
          {harvest.startTime ? ` · ${harvest.startTime}–${harvest.endTime || "?"}` : ""}
          {harvest.durationMinutes !== null && harvest.durationMinutes !== undefined ? ` · ${formatDuration(harvest.durationMinutes)}` : ""}
          {harvest.weather ? ` · ${harvest.weather}` : ""}
          {harvest.temperatureC !== null && harvest.temperatureC !== undefined ? ` · ${harvest.temperatureC} °C` : ""}
          {harvest.humidityPct !== null && harvest.humidityPct !== undefined ? ` · ${harvest.humidityPct} % HR` : ""}
          <button type="button" className="pcms-btn" style={{ marginLeft: 10, fontSize: 13, padding: "3px 10px" }} onClick={() => setEditing(!editing)}>{editing ? "Fermer" : "Modifier la récolte"}</button>
        </p>
        {editing && (
          <div style={{ margin: "0 0 12px" }}>
            <div className="pcms-form-grid">
              <Field label="N° de récolte"><input {...bindEd("number")} inputMode="numeric" disabled={locked} /></Field>
              <Field label="Intitulé"><input {...bindEd("title")} /></Field>
              <Field label="Date"><input {...bindEd("date")} type="date" /></Field>
              <Field label="Lieu de récolte (point GPS)"><select className="pcms-select" value={ed.siteId} onChange={(e) => setEd({ ...ed, siteId: e.target.value })}><option value="">— non précisé —</option>{(snap.harvestSites || []).map((x) => <option key={x.id} value={x.id}>{x.name}{x.altitudeM !== null && x.altitudeM !== undefined ? ` · ${x.altitudeM} m` : ""}</option>)}</select></Field>
              <Field label="Heure de début"><input {...bindEd("startTime")} type="time" /></Field>
              <Field label="Heure de fin"><input {...bindEd("endTime")} type="time" /></Field>
              <Field label="Météo"><input {...bindEd("weather")} /></Field>
              <Field label="Température (°C)"><input {...bindEd("temperatureC")} inputMode="decimal" /></Field>
              <Field label="Humidité relative (%)"><input {...bindEd("humidityPct")} inputMode="decimal" /></Field>
              <Field label="Période de récolte (ex. fin décembre)"><input {...bindEd("period")} /></Field>
              <Field label="Ruches visitées"><input {...bindEd("hivesVisited")} inputMode="numeric" /></Field>
              <Field label="Ruches productrices (si connu)"><input {...bindEd("hivesProductive")} inputMode="numeric" /></Field>
              <Field label="Miel récolté brut (kg)"><input {...bindEd("rawHoneyKg")} inputMode="decimal" /></Field>
              <Field label="Nombre de coffrets"><input {...bindEd("boxesCount")} inputMode="numeric" /></Field>
            </div>
            <Field label="Description de la récolte (montrée au client)"><textarea className="pcms-input" rows={3} value={ed.publicDescription} onChange={(e) => setEd({ ...ed, publicDescription: e.target.value })} /></Field>
            <p className="pcms-hint">Bocaux et kilos conditionnés sont calculés automatiquement à partir des variétés (nombre de bocaux × poids unitaire). Ruches visitées ≠ ruches productrices ; miel brut ≠ miel conditionné.</p>
            {locked && <p className="pcms-hint">Le numéro ne peut plus changer : des codes définitifs l&apos;utilisent.</p>}
            <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => run("updateHarvest", { id: harvest.id, ...ed, number: Number(ed.number), production: { hivesVisited: ed.hivesVisited, hivesProductive: ed.hivesProductive, rawHoneyKg: ed.rawHoneyKg, boxesCount: ed.boxesCount } }, "Récolte modifiée.").then((r) => r && setEditing(false))}>Enregistrer la récolte</button>
          </div>
        )}
        <label style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontWeight: 700 }}>NOMBRE DE PRODUITS RÉCOLTÉS (/xxx)</span>
          <input className="pcms-input" inputMode="numeric" disabled={locked} value={declared} placeholder="ex. 345"
            onChange={(e) => setDeclared(e.target.value.replace(/\D/g, ""))} style={{ maxWidth: 120 }} />
        </label>
        {mismatch && <p className="pcms-error" style={{ margin: "6px 0 0" }}>La somme des variétés ({total}) ne correspond pas au nombre de bocaux récoltés ({declaredN}).</p>}
        {firstFilled && !mismatch && <p className="pcms-hint" style={{ margin: "6px 0 0" }}>Exemple de code : {officialCode(1, Number(qty[firstFilled.id]), total)}</p>}
      </div>
      <table className="gm-table" style={{ maxWidth: 560 }}>
        <thead><tr><th>Variété</th><th>Nombre de bocaux</th><th>Poids unitaire (g)</th></tr></thead>
        <tbody>
          {varieties.map((v) => (
            <tr key={v.id}>
              <td><VarietyName v={v} /></td>
              <td><input className="pcms-input" inputMode="numeric" disabled={locked} value={qty[v.id]} onChange={(e) => setQty({ ...qty, [v.id]: e.target.value.replace(/\D/g, "") })} style={{ maxWidth: 120 }} /></td>
              <td><input className="pcms-input" inputMode="decimal" disabled={locked} value={weight[v.id]} onChange={(e) => setWeight({ ...weight, [v.id]: e.target.value })} style={{ maxWidth: 100 }} /></td>
            </tr>
          ))}
          <tr><td><b>Total récolte (/xxx)</b></td><td><b>{total}</b></td><td /></tr>
        </tbody>
      </table>
      {!locked ? (
        <button type="button" className="pcms-btn pcms-btn-primary" disabled={!total || mismatch}
          onClick={() => run("generateHarvest", { harvestId: harvest.id, items: varieties.map((v) => ({ varietyId: v.id, quantity: Number(qty[v.id]) || 0, unitWeightG: Number(String(weight[v.id]).replace(",", ".")) || 0 })) }, `Codes générés pour ${y} · ${ordinalFr(harvest.number)} récolte.`)}>
          GÉNÉRER LES CODES — {y} · {ordinalFr(harvest.number)} récolte
        </button>
      ) : <p className="pcms-hint">Codes définitifs : pour modifier une quantité, utilisez « Gérer les codes » puis la réédition.</p>}
      </>)}
    </div>
  );
}

// ── Modale « Voir » : tous les codes d'un miel (1 → N) ───────────────────
function CodeListModal({ dataset, seriesId, documents, onClose, onChanged }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [sel, setSel] = useState(() => new Set());
  const [edit, setEdit] = useState(null);
  const [mailFor, setMailFor] = useState(null);
  const [showDeleted, setShowDeleted] = useState(false);
  const [access, setAccess] = useState(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/gestion?dataset=${dataset}&view=series&id=${seriesId}`);
    const data = await res.json();
    if (!res.ok) setError(data.error || "Chargement impossible.");
    else setDetail(data);
  }, [dataset, seriesId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  async function act(action, payload, msg) {
    setError(""); setNotice("");
    try {
      const r = await api(dataset, action, payload);
      if (msg) setNotice(msg);
      await load(); onChanged();
      return r;
    } catch (e) { setError(e.message); return null; }
  }
  if (!detail) return null;
  const s = detail.series;
  const v = detail.variety;
  const all = detail.instances;
  const live = all.filter((i) => i.status !== "annule");
  const rows = all.filter((i) => (showDeleted || i.status !== "annule") && (!query || i.commercialReference.toLowerCase().includes(query.toLowerCase()) || (i.clientName || "").toLowerCase().includes(query.toLowerCase()) || (i.clientEmail || "").toLowerCase().includes(query.toLowerCase())));
  const selectable = rows.filter((i) => i.status !== "annule");
  const allChecked = selectable.length > 0 && selectable.every((i) => sel.has(i.id));
  const toggle = (id) => setSel((o) => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const selected = live.filter((i) => sel.has(i.id));
  // V5 §13-14 : suppressions contrôlées par le serveur (codes remis, ouverts ou attribués protégés).
  const delCtx = { dataset, done: async (m) => { setError(""); setNotice(m); setSel(new Set()); await load(); onChanged(); }, fail: (m) => { setNotice(""); setError(m); } };
  const seriesCtx = { dataset, done: async (m) => { onChanged(); onClose(); window.alert(m); }, fail: (m) => setError(m) };
  const otp = Boolean(detail.otpEnabled);
  // V5.1 §14 : « SUPPRIMER L'ACCÈS CLIENT » ferme aussitôt l'espace, révoque sessions et parcours en cours.
  const block = (list) => {
    if (!list.length || !window.confirm(`Supprimer l'accès client de ${list.map((i) => i.commercialReference).join(", ")} ?\n\nL'espace client se ferme immédiatement, les vérifications en cours sont annulées. L'historique est conservé ; « Débloquer » rétablit l'accès.`)) return;
    act("blockClientAccess", { instanceIds: list.map((i) => i.id) }, "Accès client supprimé : l'espace est fermé.");
  };
  const renew = (list) => {
    if (!list.length || !window.confirm(`Donner accès : ${list.map((i) => i.commercialReference).join(", ")} redevient disponible pour une nouvelle attribution (double vérification). L'historique est conservé. Continuer ?`)) return;
    act("renewClientAccess", { instanceIds: list.map((i) => i.id) }, "Code(s) de nouveau disponible(s).");
  };

  return (
    <div className="pcms-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="pcms-modal" role="dialog" aria-modal="true" aria-label="Liste des codes">
        <div className="pcms-modal-head">
          <div style={serif}>
            <p className="pcms-panel-title" style={{ margin: 0 }}>{v ? <VarietyName v={v} /> : s.snapshot.varietyCode}</p>
            <p className="pcms-hint">{detail.harvest ? `${detail.harvest.year} | ${ordinalFr(detail.harvest.number)} récolte · ` : ""}{live.length} code{live.length > 1 ? "s" : ""} (1 à {s.quantity}){all.length - live.length ? ` · ${all.length - live.length} supprimé(s)` : ""}{live.some((i) => i.usedAt) ? ` · ${live.filter((i) => i.usedAt).length} utilisé(s)` : ""} · {s.status === "provisoire" ? "provisoires" : "définitifs"}</p>
          </div>
          <button type="button" className="pcms-modal-close" onClick={onClose} aria-label="Fermer">×</button>
        </div>
        <div className="pcms-code-scroll" style={serif}>
          <div className="gm-cl-bar">
            <label style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={allChecked} onChange={() => setSel(allChecked ? new Set() : new Set(selectable.map((i) => i.id)))} /> Tout sélectionner</label>
            <input className="pcms-input" style={{ maxWidth: 220 }} placeholder="Rechercher un code, un client…" value={query} onChange={(e) => setQuery(e.target.value)} />
            <span className="pcms-hint">{selected.length} sélectionné(s)</span>
            <button type="button" className="pcms-btn gm-mini" disabled={!selected.length} onClick={() => setMailFor(selected)}>Envoyer la sélection par e-mail</button>
            <button type="button" className="pcms-btn gm-mini" disabled={!selected.length} onClick={() => setSel(new Set())}>Désélectionner</button>
            <DeleteSelectionButton kind="instance" ids={selected.map((i) => i.id)} ctx={delCtx} />
            <DeleteAllButton kind="instance" seriesId={s.id} ctx={delCtx} label="Tout supprimer (codes de ce miel)" />
            <DeleteButton kind="series" id={s.id} ctx={seriesCtx} label="Supprimer la série" />
            {!otp && <button type="button" className="pcms-btn gm-mini" disabled={!selected.length} onClick={async () => { const r = await act("grantClientAccess", { instanceIds: selected.map((i) => i.id) }); if (r) setAccess(r.codes); }}>Donner accès client à la sélection</button>}
            {!otp && <button type="button" className="pcms-btn gm-mini" disabled={!selected.some((i) => i.clientAccess)} onClick={() => act("grantClientAccess", { instanceIds: selected.filter((i) => i.clientAccess).map((i) => i.id), value: false }, "Accès client retiré.")}>Retirer l&apos;accès client</button>}
            <button type="button" className="pcms-btn gm-mini pcms-btn-danger" disabled={!selected.some((i) => ["active", "verification", "herite"].includes(i.state))} onClick={() => block(selected.filter((i) => ["active", "verification", "herite"].includes(i.state)))}>Supprimer l&apos;accès client (sélection)</button>
            <button type="button" className="pcms-btn gm-mini" disabled={!selected.some((i) => i.state === "bloque")} onClick={() => act("unblockClientAccess", { instanceIds: selected.filter((i) => i.state === "bloque").map((i) => i.id) }, "Accès client rétabli.")}>Débloquer la sélection</button>
            <button type="button" className="pcms-btn gm-mini" disabled={!selected.some((i) => i.state === "expire")} onClick={() => renew(selected.filter((i) => i.state === "expire"))}>Donner accès (codes expirés)</button>
            <button type="button" className="pcms-btn gm-mini" disabled={!selected.some((i) => i.usedAt)} onClick={() => act("reactivateCodes", { instanceIds: selected.filter((i) => i.usedAt).map((i) => i.id) }, "Codes réactivés.")}>Réactiver la sélection</button>
            <label className="pcms-hint" style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={showDeleted} onChange={(e) => setShowDeleted(e.target.checked)} /> afficher les supprimés</label>
          </div>
          {error && <p className="pcms-error">{error}</p>}
          {notice && <p className="pcms-notice">{notice}</p>}
          {dataset === "demo" && <p className="pcms-hint">Espace démo : l&apos;espace client ne lit que les données réelles ; les accès créés ici ne s&apos;ouvriront pas côté client.</p>}
          {access && <AccessBox codes={access} onClose={() => setAccess(null)} />}
          {rows.map((i) => {
            const off = i.status === "annule";
            return (
              <div key={i.id} className={`gm-cl-row${off ? " is-off" : ""}`}>
                <input type="checkbox" aria-label={`Sélectionner ${i.commercialReference}`} disabled={off} checked={sel.has(i.id)} onChange={() => toggle(i.id)} />
                <span className="gm-cl-ref">{i.commercialReference}</span>
                <span className="gm-cl-meta">
                  <CodeState i={i} />
                  {i.status === "distribue" ? " · distribué" : ""}
                  {i.clientName || i.clientEmail || i.clientPhone ? ` · ${[i.clientName, i.clientEmail, i.clientPhone].filter(Boolean).join(" — ")}` : ""}
                  {i.lastSentAt ? ` · envoyé le ${new Date(i.lastSentAt).toLocaleDateString("fr-FR")}` : ""}
                  {i.originalReference ? ` · à l'origine ${i.originalReference}` : ""}
                  {!off && i.clientAccess ? " · accès client ✓" : ""}
                  {i.usedAt && <span className="gm-used" title={`Première utilisation le ${new Date(i.usedAt).toLocaleString("fr-FR")} · utilisable 6 mois`}>{usedLabel(i.usedAt)}</span>}
                </span>
                {!off && (
                  <span className="gm-cl-actions">
                    <DeleteButton kind="instance" id={i.id} ctx={delCtx} className="pcms-btn pcms-btn-danger" />
                    <button type="button" className="pcms-btn" onClick={() => setEdit(edit?.id === i.id ? null : { id: i.id, commercialReference: i.commercialReference, clientName: i.clientName || "", clientEmail: i.clientEmail || "", clientDial: "+33", clientPhone: i.clientPhone || "", note: i.note || "" })}>Modifier</button>
                    <button type="button" className="pcms-btn" onClick={() => setMailFor([i])}>Envoyer par e-mail</button>
                    {/* V5.1 : avec la double vérification, un code DISPONIBLE n'a pas besoin d'accès donné. */}
                    {!otp && <button type="button" className="pcms-btn" onClick={async () => { const r = await act("grantClientAccess", { instanceIds: [i.id] }); if (r) setAccess(r.codes); }}>{i.clientAccess ? "Accès client ✓ (lien)" : "Donner accès client"}</button>}
                    {!otp && i.clientAccess && <button type="button" className="pcms-btn" onClick={() => act("grantClientAccess", { instanceIds: [i.id], value: false }, "Accès client retiré.")}>Retirer l&apos;accès</button>}
                    {["active", "verification", "herite"].includes(i.state) && <button type="button" className="pcms-btn pcms-btn-danger" onClick={() => block([i])}>Supprimer l&apos;accès client</button>}
                    {i.state === "bloque" && <button type="button" className="pcms-btn" onClick={() => act("unblockClientAccess", { instanceIds: [i.id] }, "Accès client rétabli.")}>Débloquer</button>}
                    {i.state === "expire" && <button type="button" className="pcms-btn" onClick={() => renew([i])}>Donner accès</button>}
                    {i.state === "active" && <small className="pcms-hint" style={{ flexBasis: "100%" }}>Le bouton « Donner accès » sera disponible à l&apos;expiration de la période de six mois.</small>}
                    {i.usedAt && <button type="button" className="pcms-btn" onClick={() => act("reactivateCodes", { instanceIds: [i.id] }, `${i.commercialReference} réactivé : une nouvelle période de 6 mois commence à sa prochaine utilisation.`)}>Réactiver</button>}
                  </span>
                )}
                {edit?.id === i.id && (
                  <div className="gm-cl-edit">
                    <Field label="Code"><input className="pcms-input" value={edit.commercialReference} onChange={(e) => setEdit({ ...edit, commercialReference: e.target.value })} /></Field>
                    <Field label="Client"><input className="pcms-input" value={edit.clientName} onChange={(e) => setEdit({ ...edit, clientName: e.target.value })} /></Field>
                    <Field label="E-mail du client"><input className="pcms-input" type="email" value={edit.clientEmail} onChange={(e) => setEdit({ ...edit, clientEmail: e.target.value })} /></Field>
                    {/* V5.1 §10 : contact associé au coffret (association préalable) ; un numéro saisi avec « + » garde son indicatif. */}
                    <Field label="Téléphone mobile du client">
                      <span style={{ display: "flex", gap: 6 }}>
                        <select className="pcms-input" style={{ maxWidth: 120 }} value={edit.clientDial} onChange={(e) => setEdit({ ...edit, clientDial: e.target.value })} aria-label="Indicatif">
                          {DIAL_CODES.map((d) => <option key={d.code} value={d.code}>{d.code} {d.label}</option>)}
                        </select>
                        <input className="pcms-input" type="tel" value={edit.clientPhone} onChange={(e) => setEdit({ ...edit, clientPhone: e.target.value })} placeholder="06 12 34 56 78 ou +262 692…" />
                      </span>
                    </Field>
                    <Field label="Note"><input className="pcms-input" value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></Field>
                    <div><button type="button" className="pcms-btn pcms-btn-primary gm-mini" onClick={async () => { const r = await act("updateInstance", edit, "Code modifié."); if (r) setEdit(null); }}>Enregistrer</button>
                      <button type="button" className="pcms-btn gm-mini" onClick={() => setEdit(null)}>Annuler</button></div>
                  </div>
                )}
              </div>
            );
          })}
          {rows.length === 0 && <p className="pcms-hint">Aucun code.</p>}
        </div>
      </section>
      {mailFor && <MailModal dataset={dataset} items={mailFor} variety={v} harvest={detail.harvest} documents={documents} onClose={() => setMailFor(null)} onSent={async (msg) => { setMailFor(null); setSel(new Set()); setNotice(msg); await load(); onChanged(); }} />}
    </div>
  );
}

// V5 §22 / V5.1 §04 : états des codes produit (calculés par le serveur).
const CODE_STATES = {
  disponible: { label: "DISPONIBLE", color: "#5fd38a" },
  verification: { label: "VÉRIFICATION EN COURS", color: "#f0a64a" },
  active: { label: "ACTIVÉ POUR VOTRE CLIENT", color: "#f4c77c" },
  herite: { label: "ACCÈS DONNÉ (ancien parcours)", color: "#7fb3e0" },
  expire: { label: "EXPIRÉ", color: "#b0a090" },
  bloque: { label: "ACCÈS CLIENT SUPPRIMÉ", color: "#e57373" },
  supprime: { label: "SUPPRIMÉ", color: "#777" },
};
const daysLeft = (iso) => Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / 86400000));
function CodeState({ i }) {
  const st = CODE_STATES[i.state] || CODE_STATES.disponible;
  const a = i.attribution;
  const d = (x) => new Date(x).toLocaleDateString("fr-FR");
  return (
    <span className="gm-cl-state">
      <b style={{ color: st.color, borderColor: st.color }}>{st.label}</b>
      {a && (i.state === "active" || i.state === "expire" || i.state === "bloque") && (
        <small>
          activé le {d(a.activatedAt)} · fin le {d(a.expiresAt)}{i.state === "active" ? ` · ${daysLeft(a.expiresAt)} jour(s) restant(s)` : ""}
          {a.email ? ` · e-mail ${a.email} ${a.emailVerifiedAt ? "✓ vérifié" : ""}` : ""}
          {a.phone ? ` · tél. ${a.phone} ${a.phoneVerifiedAt ? "✓ vérifié" : ""}` : ""}
          {a.migratedFromLegacy ? " · repris de l'ancien parcours (six mois conservés)" : ""}
          {` · ${a.consultations || 0} consultation(s)`}
        </small>
      )}
    </span>
  );
}

// ── Accès client : le CODE GRAVÉ (format officiel 001-049/312) + lien vers /client/informations-gestion ──
function AccessBox({ codes, onClose }) {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const link = (c) => `${origin}/client/informations-gestion#code=${encodeURIComponent(c.reference)}`;
  const [copied, setCopied] = useState("");
  const copy = async (text, key) => { try { await navigator.clipboard.writeText(text); setCopied(key); } catch { setCopied(""); } };
  const all = codes.map((c) => `${c.reference} — ${link(c)}`).join("\n");
  return (
    <div className="gm-codes" style={{ fontFamily: "inherit" }}>
      <p style={{ margin: "0 0 6px", color: "#f4c77c" }}><b>Accès client ouvert{codes.length > 1 ? "s" : ""}</b> — le client saisit son code produit (celui de son bocal) sur /client/informations-gestion, ou ouvre le lien.</p>
      <p className="pcms-hint" style={{ margin: "0 0 8px" }}>Il voit uniquement les informations de son miel, jamais l&apos;administration. Un code sans accès donné reste refusé ; « Retirer l&apos;accès » le referme.</p>
      {codes.map((c) => (
        <div key={c.instanceId} className="gm-cl-row">
          <span className="gm-cl-ref" style={{ fontSize: 17 }}>{c.reference}</span>
          <span className="gm-cl-actions">
            <button type="button" className="pcms-btn" onClick={() => copy(c.reference, `c${c.instanceId}`)}>{copied === `c${c.instanceId}` ? "Copié ✓" : "Copier le code"}</button>
            <button type="button" className="pcms-btn" onClick={() => copy(link(c), `l${c.instanceId}`)}>{copied === `l${c.instanceId}` ? "Copié ✓" : "Copier le lien"}</button>
          </span>
        </div>
      ))}
      <p style={{ marginTop: 8 }}>
        {codes.length > 1 && <button type="button" className="pcms-btn gm-mini" onClick={() => copy(all, "all")}>{copied === "all" ? "Copié ✓" : "Tout copier"}</button>}
        <button type="button" className="pcms-btn gm-mini" onClick={onClose}>Fermer</button>
      </p>
    </div>
  );
}

// ── Modale d'envoi par e-mail (codes produit, lien espace client, documents, fichiers) ──
function MailModal({ dataset, items, variety, harvest, documents, onClose, onSent }) {
  const name = variety?.name || "Maya l’abdel®";
  // GO I18N : langue de l'e-mail choisie par les ronds drapeaux (même modèle
  // que le site). Objet et message sont pré-remplis dans cette langue.
  const [lang, setLang] = useState("fr");
  const [to, setTo] = useState(items.length === 1 ? items[0].clientEmail || "" : "");
  const [subject, setSubject] = useState(() => emailText("fr").subject(name, harvest?.year));
  const [message, setMessage] = useState(() => emailText("fr").message(name, items.length > 1, harvest));
  const chooseLang = (l) => {
    setLang(l);
    setSubject(emailText(l).subject(name, harvest?.year));
    setMessage(emailText(l).message(name, items.length > 1, harvest));
  };
  const [markDistributed, setMarkDistributed] = useState(true);
  const [perRecipient, setPerRecipient] = useState(false);
  // V5 §18 : analyse en direct (séparateurs ; , retour à la ligne ; « ; » final accepté) — mêmes règles que le serveur.
  const parsed = parseRecipients(to);
  const recipients = parsed.valid;
  const [docIds, setDocIds] = useState(() => new Set());
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const usable = (documents || []).filter((d) => d.status !== "archive");
  const docBytes = usable.filter((d) => docIds.has(d.id)).reduce((n, d) => n + (d.size || 0), 0);
  const send = async () => {
    setBusy(true); setError("");
    const fd = new FormData();
    fd.append("dataset", dataset);
    fd.append("payload", JSON.stringify({ instanceIds: items.map((i) => i.id), to, perRecipient, subject, message, lang, newAccessCode: false, markDistributed, documentIds: [...docIds] }));
    for (const f of files) fd.append("files", f);
    try {
      const res = await fetch("/api/admin/gestion/mail", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error || "Envoi impossible.");
      else {
        const ok = (data.results || []).filter((r) => r.ok);
        const ko = (data.results || []).filter((r) => !r.ok);
        onSent(`Espace client envoyé à ${ok.length} client${ok.length > 1 ? "s" : ""} : ${ok.map((r) => `${r.to} (${r.codes.join(", ")})`).join(" ; ")}${ko.length ? ` — ÉCHEC pour ${ko.map((r) => `${r.to} (${r.reason || "refus SMTP"})`).join(", ")}` : ""}${data.lang && data.lang !== "fr" ? `, en ${CLIENT_LANGS.find((l) => l.code === data.lang)?.label}` : ""}. Accès client ouvert.`);
      }
    } catch { setError("Envoi impossible (réseau)."); }
    setBusy(false);
  };
  return (
    <div className="pcms-modal-backdrop" style={{ zIndex: 1300 }} onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <section className="pcms-modal" role="dialog" aria-modal="true" aria-label="Envoyer par e-mail" style={{ maxWidth: 720 }}>
        <div className="pcms-modal-head">
          <p className="pcms-panel-title" style={{ ...serif, margin: 0 }}>Envoyer par e-mail — {items.length} code{items.length > 1 ? "s" : ""}</p>
          <button type="button" className="pcms-modal-close" onClick={onClose} aria-label="Fermer" disabled={busy}>×</button>
        </div>
        <div className="pcms-code-scroll" style={serif}>
          <p className="gm-pill" style={{ margin: "0 0 10px" }}>{items.slice(0, 12).map((i) => i.commercialReference).join(" · ")}{items.length > 12 ? ` … (+${items.length - 12})` : ""}</p>
          <div className="gm-langs">
            <span className="pcms-hint">Langue de l&apos;e-mail :</span>
            <FlagLanguagePicker value={lang} onChange={chooseLang} label="Langue de l'e-mail" />
          </div>
          <p className="pcms-hint" style={{ margin: "0 0 12px" }}>{CLIENT_LANGS.find((l) => l.code === lang)?.label} — objet, message, gabarit et lien de l&apos;espace client traduits.</p>
          <div className="pcms-form-grid">
            <Field label="E-mail du client ou des clients (séparés par ; , ou un retour à la ligne)" required><textarea className="pcms-input" rows={3} autoFocus value={to} placeholder="client@exemple.com; autre.client@exemple.com;" onChange={(e) => setTo(e.target.value)} /></Field>
            <div className="gm-rcpt" role="status" aria-live="polite">
              <b>{recipients.length}</b> destinataire{recipients.length > 1 ? "s" : ""} valide{recipients.length > 1 ? "s" : ""}{recipients.length > 20 ? " — 20 au maximum par envoi" : ""}
              {parsed.invalid.length > 0 && <div className="pcms-error" style={{ margin: "4px 0 0" }}>Adresse(s) invalide(s) : {parsed.invalid.join(", ")}</div>}
              {parsed.duplicates.length > 0 && <div className="pcms-hint" style={{ margin: "4px 0 0" }}>Doublon(s) ignoré(s) : {parsed.duplicates.join(", ")}</div>}
            </div>
            {recipients.length > 1 && (
              <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={perRecipient} onChange={(e) => setPerRecipient(e.target.checked)} />
                {perRecipient ? `Un code différent par client, dans l'ordre (${recipients.length} clients, ${items.length} codes choisis)` : `Chacun des ${recipients.length} clients reçoit les ${items.length} code(s) choisi(s)`}</label>
            )}
            {perRecipient && recipients.length > 1 && (
              <ul className="gm-del-list" aria-label="Code attribué à chaque destinataire">
                {recipients.map((r, k) => <li key={r}>{r} → <b>{items[k]?.commercialReference || "aucun code (choisissez plus de codes)"}</b></li>)}
              </ul>
            )}
            <Field label="Objet"><input className="pcms-input" value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
          </div>
          <Field label="Message"><textarea className="pcms-input" rows={6} dir={lang === "ar" ? "rtl" : "ltr"} value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
          <p className="pcms-hint" style={{ margin: "10px 0" }}>L&apos;e-mail contient le code produit et le lien vers l&apos;espace client /client/informations-gestion ; l&apos;accès client de ces codes est ouvert dès que l&apos;envoi réussit.</p>
          <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "0 0 10px" }}><input type="checkbox" checked={markDistributed} onChange={(e) => setMarkDistributed(e.target.checked)} /> Marquer comme distribué après l&apos;envoi</label>
          <p className="pcms-section-title" style={{ marginTop: 12 }}>Joindre aussi</p>
          {usable.length === 0 ? <p className="pcms-hint">Aucun document Eurofins enregistré.</p> : usable.map((d) => (
            <label key={d.id} style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={docIds.has(d.id)} onChange={() => setDocIds((o) => { const n = new Set(o); if (n.has(d.id)) n.delete(d.id); else n.add(d.id); return n; })} /> {d.title} <span className="pcms-hint">(PDF v{d.version})</span></label>
          ))}
          <p className="pcms-label" style={{ marginTop: 10 }}>Autres pièces jointes (PDF, images, documents)</p>
          <FilePicker files={files} onChange={setFiles} disabled={busy} maxTotal={15 * 1024 * 1024 - docBytes} accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.csv,.doc,.docx,.xls,.xlsx"
            hint={`Limite de 15 Mo au total, documents Eurofins cochés compris${docBytes ? ` (${fmtSize(docBytes)} déjà pris par les PDF cochés)` : ""}. Le type réel de chaque fichier est vérifié par le serveur.`} />
          {error && <p className="pcms-error">{error}</p>}
          <button type="button" className="pcms-btn pcms-btn-primary" disabled={busy || !recipients.length || parsed.invalid.length > 0 || recipients.length > 20 || files.reduce((n, f) => n + f.size, 0) + docBytes > 15 * 1024 * 1024 || (perRecipient && items.length < recipients.length)} onClick={send}>{busy ? "Envoi en cours…" : `Envoyer à ${recipients.length} destinataire${recipients.length > 1 ? "s" : ""}`}</button>
          <button type="button" className="pcms-btn" disabled={busy} onClick={onClose}>Annuler</button>
        </div>
      </section>
    </div>
  );
}

// ── Images d'un miel (V2) : vignettes, ajout, suppression ──────────────────
function VarietyImages({ dataset, v, run, onChanged, setError }) {
  const [busy, setBusy] = useState(false);
  const imgs = v.images || [];
  const upload = async (files) => {
    setBusy(true);
    for (const f of files) {
      const fd = new FormData(); fd.append("dataset", dataset); fd.append("varietyId", v.id); fd.append("file", f);
      const res = await fetch("/api/admin/gestion/images", { method: "POST", body: fd });
      if (!res.ok) { const d = await res.json().catch(() => ({})); setError(d.error || "Envoi de l'image impossible."); break; }
    }
    setBusy(false); onChanged();
  };
  return (
    <div className="gm-imgs">
      {imgs.map((x) => (
        <span key={x.id} className="gm-img">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/admin/gestion/images?dataset=${dataset}&f=${encodeURIComponent(x.file)}`} alt={x.alt || v.name} />
          <button type="button" aria-label="Supprimer l'image" onClick={() => { if (window.confirm("Supprimer cette image ?")) run("removeVarietyImage", { varietyId: v.id, imageId: x.id }, "Image supprimée."); }}>×</button>
        </span>
      ))}
      <label className="pcms-btn gm-mini" style={{ cursor: "pointer" }}>{busy ? "Envoi…" : "+ Image"}
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple style={{ display: "none" }} disabled={busy} onChange={(e) => { const f = [...e.target.files]; e.target.value = ""; if (f.length) upload(f); }} />
      </label>
    </div>
  );
}

// ── Nom de variété : pastille couleur + code couleur, nom scientifique dessous ──
function VarietyName({ v, withCode = true }) {
  if (!v) return null;
  return (
    <span style={{ display: "inline-block", verticalAlign: "top" }}>
      <span className="gm-sw" style={{ background: v.color }} title={v.colorCode ? `Couleur ${v.colorCode}` : undefined} />
      {withCode && <>{v.code} — </>}{v.name}
      {v.colorCode && <span className="gm-cc">{v.colorCode}</span>}
      <span className="gm-sci">{v.scientificName || "nom scientifique à renseigner"}</span>
    </span>
  );
}

// ── Météo au moment de la récolte : relevé en direct, consigné et horodaté ──
function fmtReading(r) {
  // Météo d'un moment précis de récolte : on affiche ce moment (heure de La Réunion), pas l'heure du clic.
  if (r.kind === "moment" && r.observedAt) return `${r.observedAt.slice(8, 10)}/${r.observedAt.slice(5, 7)}/${r.observedAt.slice(0, 4)} ${r.observedAt.slice(11, 16)} (récolte)`;
  return new Date(r.takenAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}
/** Contenant (06/12) : « bocal » pour 1, « bocaux » au-delà ; l'ancien « Pot » s'affiche « Bocal ». */
function bocaux(n) {
  const k = Number(n) || 0;
  return `${k} ${k > 1 ? "bocaux" : "bocal"}`;
}
function typeLabel(t) {
  return !t || /^pots?$/i.test(String(t).trim()) ? "Bocal" : t;
}
/** Validité d'un code client : 6 mois après la première utilisation (même règle que le serveur). */
function codeValidUntil(firstUsedAt) {
  const t = Date.parse(firstUsedAt || "");
  if (!Number.isFinite(t)) return null;
  const d = new Date(t);
  d.setUTCMonth(d.getUTCMonth() + 6);
  return d;
}
function usedLabel(firstUsedAt) {
  const u = codeValidUntil(firstUsedAt);
  if (!u) return "Utilisé";
  return u.getTime() > Date.now() ? `Utilisé · valable jusqu'au ${u.toLocaleDateString("fr-FR")}` : `Expiré le ${u.toLocaleDateString("fr-FR")}`;
}
function reunionNow() {
  // « YYYY-MM-DDTHH:MM » à l'heure de La Réunion (UTC+4), quel que soit le fuseau de l'appareil (admin à Paris).
  return new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 16);
}
function readingYear(r) {
  const d = String(r.observedAt || r.takenAt || "");
  return /^\d{4}/.test(d) ? Number(d.slice(0, 4)) : null;
}
function readingSummary(r) {
  return `${fmtReading(r)} — ${r.weather}, ${r.temperatureC} °C, ${r.humidityPct ?? "?"} % HR${r.place ? ` — ${r.place}` : ""}`;
}
function WeatherCapture({ snap, dataset, run, onChanged }) {
  const sites = snap.harvestSites || [];
  const [siteId, setSiteId] = useState(sites[0]?.id || "");
  const [useGps, setUseGps] = useState(!sites.length);
  const [place, setPlace] = useState("");
  const [harvestId, setHarvestId] = useState("");
  const [moment, setMoment] = useState("");   // vide = maintenant (sur place)
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [captured, setCaptured] = useState(null);   // dernier point capté sur les cartes
  const [useCaptured, setUseCaptured] = useState(false);
  const onActive = useCallback((pt) => { setCaptured(pt); setUseCaptured(Boolean(pt && !pt.savedSiteId)); }, []);
  const site = sites.find((x) => x.id === siteId);
  const cLat = site?.lat ?? snap.settings.weatherLat ?? -21.057;
  const cLon = site?.lon ?? snap.settings.weatherLon ?? 55.542;
  const terrainPost = async (body) => {
    const res = await fetch("/api/admin/gestion/terrain", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dataset, mode: "save", ...body }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || "Analyse du point impossible.");
    return d.site;
  };
  const readings = snap.weatherReadings || [];
  const harvestName = (id) => {
    const h = snap.harvests.find((x) => x.id === id);
    const y = h && snap.years.find((x) => x.id === h.yearId);
    return h ? `${y?.year} | ${ordinalFr(h.number)} récolte` : "";
  };
  const send = async (coords, sid = siteId) => {
    const res = await fetch("/api/admin/gestion/weather", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dataset, place, harvestId, at: moment, ...(coords ? coords : sid ? { siteId: sid } : {}) }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || "Relevé impossible.");
    return d.reading;
  };
  const record = async () => {
    setBusy(true); setMsg(null);
    try {
      let coords = null;
      let gpsNote = "";
      let sid = siteId;
      // Point capté sur les cartes : enregistré comme lieu (relief + climat), puis météo à ce point.
      if (useCaptured && captured && !captured.error && Number.isFinite(captured.lat)) {
        const s2 = captured.savedSiteId ? { id: captured.savedSiteId } : await terrainPost({ lat: captured.lat, lon: captured.lon, name: place || "", address: captured.address || captured.label || "" });
        sid = s2.id; setSiteId(s2.id); setUseGps(false); setUseCaptured(false);
        gpsNote = " (point capté sur la carte, enregistré comme lieu de récolte avec son relief et son climat)";
      } else if (!useGps && site && !site.terrain) {
        // Lieu sans analyse : relief et climat ajoutés au passage (sans bloquer la météo).
        await terrainPost({ siteId: site.id, lat: site.lat, lon: site.lon }).catch(() => null);
      }
      if (!useCaptured && useGps && typeof navigator !== "undefined" && navigator.geolocation) {
        coords = await new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
            () => resolve(null),
            { enableHighAccuracy: false, timeout: 15000, maximumAge: 120000 },
          );
        });
        if (!coords) gpsNote = " (position du téléphone indisponible : lieu de récolte choisi utilisé)";
      }
      const r = await send(coords, sid);
      setMsg({ ok: true, text: `Données météo et géologiques enregistrées (visibles dans le Tableau de bord)${gpsNote}${harvestId ? " et rattachée à la récolte" : ""} : ${readingSummary(r)}.` });
      onChanged();
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    }
    setBusy(false);
  };
  return (
    <section className="pcms-panel gm-weather" style={serif}>
      <p className="pcms-panel-title">1. Données GPS-géo-météorologiques du lieu de récolte, le jour de la récolte</p>
      <p className="pcms-section-title">A. Données météo</p>
      <p className="gm-weather-help">Le jour de la récolte, <b>sur place et au moment même de la récolte</b>, cliquez (ou touchez sur le téléphone) le bouton <b>« Enregistrer les informations météo »</b>. La météo est relevée en direct (service Open-Meteo) au point GPS du lieu de récolte, puis <b>consignée avec la date et l&apos;heure</b>. Si la récolte a eu lieu plus tôt, indiquez son <b>moment (date et heure, heure de La Réunion)</b> : la météo enregistrée est alors celle de <b>ce moment même</b> (valeurs horaires interpolées à la minute), pas celle du moment du clic. Choisissez la récolte concernée pour y rattacher directement le relevé.</p>
      <div className="gm-weather-row">
        <Field label="Lieu de récolte (point GPS exact)"><select className="pcms-select" value={siteId} disabled={useGps} onChange={(e) => setSiteId(e.target.value)}><option value="">— position par défaut —</option>{sites.map((x) => <option key={x.id} value={x.id}>{x.name}{x.altitudeM !== null && x.altitudeM !== undefined ? ` · ${x.altitudeM} m` : ""}</option>)}</select></Field>
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={useGps} onChange={(e) => setUseGps(e.target.checked)} /> Utiliser plutôt la position du téléphone</label>
        <input className="pcms-input" style={{ maxWidth: 260 }} value={place} placeholder="Lieu (facultatif), ex. Rucher des Hauts" onChange={(e) => setPlace(e.target.value)} />
      </div>
      {!useGps && site?.terrain && <p className="pcms-hint"><b>Relief :</b> {reliefText(site.terrain.relief)}<br /><b>Climat :</b> {climateText(site.terrain.climate)}</p>}
      {captured && !captured.savedSiteId && !captured.error && Number.isFinite(captured.lat) && (
        <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "0 0 10px" }}><input type="checkbox" checked={useCaptured} onChange={(e) => setUseCaptured(e.target.checked)} /> Utiliser le point capté sur la carte ({captured.lat}, {captured.lon}) : il sera enregistré comme lieu de récolte</label>
      )}
      <div className="gm-weather-row">
        <Field label="Récolte concernée (facultatif)">
          <select className="pcms-select" value={harvestId} onChange={(e) => {
            const id = e.target.value; setHarvestId(id);
            const h = snap.harvests.find((x) => x.id === id);
            // Pré-remplit le moment avec la date et l'heure de début saisies pour cette récolte.
            if (h?.date && /^\d{4}-\d{2}-\d{2}/.test(h.date)) setMoment(`${h.date.slice(0, 10)}T${/^\d{2}:\d{2}/.test(h.startTime || "") ? h.startTime.slice(0, 5) : "09:00"}`);
            if (h?.siteId && sites.some((x) => x.id === h.siteId)) { setSiteId(h.siteId); setUseGps(false); }
          }}>
            <option value="">— ne pas rattacher maintenant —</option>
            {snap.harvests.map((h) => <option key={h.id} value={h.id}>{harvestName(h.id)}{h.date ? ` · ${h.date.slice(0, 10)}` : ""}</option>)}
          </select>
        </Field>
        <Field label="Moment de la récolte (heure de La Réunion)">
          <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <input type="datetime-local" className="pcms-input" style={{ maxWidth: 230 }} value={moment} max={reunionNow()} onChange={(e) => setMoment(e.target.value)} />
            <button type="button" className="pcms-btn gm-mini" onClick={() => setMoment("")}>Maintenant (sur place)</button>
          </span>
        </Field>
      </div>
      <p className="pcms-hint">{moment ? `Météo du ${moment.slice(8, 10)}/${moment.slice(5, 7)}/${moment.slice(0, 4)} à ${moment.slice(11, 16)} (heure de La Réunion).` : "Moment : maintenant — à utiliser sur place, pendant la récolte."}</p>
      <p className="pcms-section-title" style={{ marginTop: 22 }}>B. Données géologiques des récoltes</p>
      <PointCapture dataset={dataset} initialLat={Number(cLat)} initialLon={Number(cLon)} onActive={onActive} onSaved={(st) => { setSiteId(st.id); setUseGps(false); onChanged(); }} />
      <HarvestSites sites={sites} harvests={snap.harvests} run={run} />
      <ApiarySettings st={snap.settings} run={run} />
      <div className="gm-validate">
        <button type="button" className="gm-weather-btn" disabled={busy} onClick={record}>{busy ? "Enregistrement en cours…" : "Valider — enregistrer les données météo et géologiques"}</button>
        <p className="pcms-hint">Les données validées sont enregistrées et apparaissent dans le <b>Tableau de bord</b> (Données terrestres du jour de la récolte), puis dans l&apos;onglet 2 pour la récolte de l&apos;année concernée.</p>
        {msg && <p className={msg.ok ? "pcms-notice" : "pcms-error"}>{msg.text}</p>}
      </div>
      {readings.length > 0 && (
        <div className="gm-scroll" style={{ marginTop: 14 }}>
          <table className="gm-table gm-weather-table">
            <thead><tr><th>Relevé du</th><th>Lieu</th><th>Ciel</th><th>Temp.</th><th>Humidité</th><th>Vent</th><th>Pluie</th><th>Récolte</th><th /></tr></thead>
            <tbody>
              {readings.map((r) => (
                <tr key={r.id}>
                  <td data-label="Relevé du">{fmtReading(r)}</td>
                  <td data-label="Lieu">{r.place || (r.positionSource === "gps" ? "position du téléphone" : "rucher")}<div className="pcms-hint">{r.lat}, {r.lon}{r.altitudeM !== null && r.altitudeM !== undefined ? ` · ${r.altitudeM} m` : ""}{r.kind === "historique" ? " · reconstituée" : ""}</div></td>
                  <td data-label="Ciel">{r.weather}</td>
                  <td data-label="Temp.">{r.temperatureC} °C</td>
                  <td data-label="Humidité">{r.humidityPct ?? "—"} %</td>
                  <td data-label="Vent">{r.windKmh ?? "—"} km/h</td>
                  <td data-label="Pluie">{r.precipitationMm ?? "—"} mm</td>
                  <td data-label="Récolte">{r.harvestId ? <b>{harvestName(r.harvestId)}</b> : (
                    <select className="pcms-select" defaultValue="" onChange={(e) => { if (e.target.value) run("attachWeather", { readingId: r.id, harvestId: e.target.value }, "Météo rattachée à la récolte."); }}>
                      <option value="">Rattacher à…</option>
                      {snap.harvests.map((h) => <option key={h.id} value={h.id}>{harvestName(h.id)}</option>)}
                    </select>
                  )}</td>
                  <td>{!r.harvestId && <button type="button" className="pcms-btn gm-mini" onClick={() => { if (window.confirm("Supprimer ce relevé ?")) run("deleteWeatherReading", { id: r.id }, "Relevé supprimé."); }}>Supprimer</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ── Formulaire unique : année, N° de récolte, variétés (nom, nom scientifique, nombre) -> VALIDER ──
const emptyRow = () => ({ name: "", scientificName: "", quantity: "" });
function HarvestWizard({ snap, run }) {
  const thisYear = new Date().getFullYear();
  const minYear = Math.min(2015, ...snap.years.map((y) => y.year));
  const yearOptions = [];
  for (let y = thisYear + 1; y >= minYear; y -= 1) yearOptions.push(y);
  const [head, setHead] = useState({ year: String(thisYear), number: "", total: "", unitWeightG: "50", siteId: (snap.harvestSites || [])[0]?.id || "" });
  const [readingId, setReadingId] = useState("");   // "" = lien automatique, "none" = sans météo
  const freeReadings = (snap.weatherReadings || []).filter((r) => !r.harvestId);
  // Lien automatique : le dernier relevé (météo + lieu) de l'année concernée, pas encore rattaché.
  const autoReading = freeReadings.find((r) => readingYear(r) === Number(head.year)) || null;
  const linkedId = readingId === "none" ? "" : readingId || autoReading?.id || "";
  const [rows, setRows] = useState([emptyRow()]);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(null);

  const findVariety = (name) => snap.varieties.find((v) => normalizeName(v.name) === normalizeName(name) || v.code === String(name).trim().toUpperCase());
  const setCount = (n) => {
    const k = Math.max(1, Math.min(30, Number(n) || 1));
    setRows((old) => Array.from({ length: k }, (_, i) => old[i] || emptyRow()));
  };
  const setRow = (i, patch) => setRows((old) => old.map((r, j) => {
    if (j !== i) return r;
    const next = { ...r, ...patch };
    // Variété existante : son nom scientifique est repris s'il n'a pas été saisi.
    if (patch.name !== undefined && !r.scientificName) next.scientificName = findVariety(patch.name)?.scientificName || "";
    return next;
  }));
  const sum = rows.reduce((n, r) => n + (Number(r.quantity) || 0), 0);
  const declared = Number(head.total) || 0;
  const total = declared || sum;
  const yearObj = snap.years.find((y) => y.year === Number(head.year));
  const existing = yearObj && snap.harvests.find((h) => h.yearId === yearObj.id && h.number === Number(head.number));
  const existingLocked = existing && snap.series.some((s) => s.harvestId === existing.id && s.status !== "provisoire" && s.status !== "remplacee");
  const label = `${head.year} | ${ordinalFr(Number(head.number) || 1)} récolte`;
  const pad3 = (n) => String(n).padStart(3, "0");

  // Aperçu code + couleur (les variétés nouvelles reçoivent code et couleur automatiques).
  const previews = useMemo(() => {
    const takenColors = snap.varieties.filter((v) => v.status !== "archived").map((v) => v.colorKey);
    const takenCodes = snap.varieties.map((v) => v.code);
    return rows.map((r) => {
      if (!r.name.trim()) return null;
      const v = findVariety(r.name);
      if (v) return { code: v.code, colorCode: v.colorCode, color: v.color, isNew: false };
      const c = suggestColor(r.name, takenColors);
      const code = autoVarietyCode(r.name, takenCodes) || "?";
      takenColors.push(c.key); takenCodes.push(code);
      return { code, colorCode: c.code, color: c.hex, isNew: true };
    });
  }, [rows, snap.varieties]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    if (!(Number(head.number) >= 1)) { setMsg("Précisez l'ordre de récolte (N° de récolte)."); return; }
    if (rows.some((r) => !r.name.trim() || !(Number(r.quantity) >= 1))) { setMsg("Chaque variété doit avoir un nom et un nombre de bocaux."); return; }
    if (declared && declared !== sum) { setMsg(`La somme des variétés (${sum}) ne correspond pas au nombre de bocaux récoltés (${declared}).`); return; }
    if (existingLocked) { setMsg(`La ${label} a déjà des codes définitifs : passez par « Gérer les codes » dans le tableau.`); return; }
    setMsg("");
    const r = await run("createHarvestWithCodes", { ...head, siteId: head.siteId || undefined, total: sum, weatherReadingId: linkedId || undefined, varieties: rows.map((x) => ({ ...x, name: x.name.trim() })) }, `Codes générés : ${label}.`);
    if (r) {
      setDone({ ...r, label });
      setHead({ ...head, number: String(Number(head.number) + 1), total: "" });
      setRows([emptyRow()]);
      setReadingId("");
    }
  };

  return (
    <section className="pcms-panel gm-wizard" style={serif}>
      <p className="pcms-panel-title">2. Description de la récolte : année, ordre, variétés, puis codes</p>
      <Field label="Données terrestres du jour de la récolte (météo et lieu)">
        <select className="pcms-select" value={readingId} onChange={(e) => setReadingId(e.target.value)}>
          <option value="">{autoReading ? `Lien automatique (année ${head.year}) : ${readingSummary(autoReading)}` : `Lien automatique : aucune donnée enregistrée pour ${head.year}`}</option>
          {freeReadings.map((r) => <option key={r.id} value={r.id}>{readingSummary(r)}</option>)}
          <option value="none">Ne pas rattacher de données terrestres</option>
        </select>
      </Field>
      {!linkedId && <p className="pcms-hint">Enregistrez d&apos;abord les données du jour de la récolte dans l&apos;onglet « 1. Données terrestres » : elles se rattachent automatiquement à la récolte de la même année.</p>}
      <div className="pcms-form-grid">
        <Field label="Année"><select className="pcms-select" value={head.year} onChange={(e) => setHead({ ...head, year: e.target.value })}>{yearOptions.map((y) => <option key={y} value={y}>{y}{snap.years.find((x) => x.year === y)?.archived ? " (archivée)" : ""}</option>)}</select></Field>
        <Field label={`Ordre de la récolte dans l'année${head.number ? ` : ${ordinalFr(Number(head.number))} récolte` : " (1re, 2e, 3e…)"}`}><input className="pcms-input" inputMode="numeric" value={head.number} placeholder="ex. 2 pour la 2e récolte" onChange={(e) => setHead({ ...head, number: e.target.value.replace(/\D/g, "") })} /></Field>
        <Field label="Nombre de variétés"><input className="pcms-input" type="number" min={1} max={30} value={rows.length} onChange={(e) => setCount(e.target.value)} /></Field>
        <Field label="Nombre total de bocaux récoltés (contrôle, facultatif)"><input className="pcms-input" inputMode="numeric" value={head.total} placeholder={sum ? String(sum) : "ex. 100"} onChange={(e) => setHead({ ...head, total: e.target.value.replace(/\D/g, "") })} /></Field>
        <Field label="Poids unitaire (g)"><input className="pcms-input" inputMode="decimal" value={head.unitWeightG} onChange={(e) => setHead({ ...head, unitWeightG: e.target.value })} /></Field>
        <Field label="Lieu de récolte (point GPS)"><select className="pcms-select" value={head.siteId} onChange={(e) => setHead({ ...head, siteId: e.target.value })}><option value="">— non précisé —</option>{(snap.harvestSites || []).map((x) => <option key={x.id} value={x.id}>{x.name}{x.altitudeM !== null && x.altitudeM !== undefined ? ` · ${x.altitudeM} m` : ""}</option>)}</select></Field>
      </div>
      {existing && !existingLocked && <p className="pcms-hint">La {label} existe déjà : ses codes provisoires seront remplacés par cette saisie.</p>}

      <div className="gm-scroll"><table className="gm-table gm-varform" style={{ marginTop: 8 }}>
        <thead><tr><th>#</th><th>Nom de la variété</th><th>Nom scientifique</th><th>Nombre de bocaux</th><th>Aperçu du premier code</th></tr></thead>
        <tbody>
          {rows.map((r, i) => {
            const p = previews[i];
            const q = Number(r.quantity) || 0;
            return (
              <tr key={i}>
                <td>{i + 1}</td>
                <td data-label="Nom de la variété"><input className="pcms-input" list="gm-variety-names" value={r.name} placeholder="ex. Fleur jaune" onChange={(e) => setRow(i, { name: e.target.value })} /></td>
                <td data-label="Nom scientifique"><input className="pcms-input" value={r.scientificName} placeholder="ex. Hypericum lanceolatum" style={{ fontStyle: "italic" }} onChange={(e) => setRow(i, { scientificName: e.target.value })} /></td>
                <td data-label="Nombre de bocaux"><input className="pcms-input" inputMode="numeric" value={r.quantity} style={{ maxWidth: 110 }} onChange={(e) => setRow(i, { quantity: e.target.value.replace(/\D/g, "") })} /></td>
                <td data-label="Aperçu du premier code">{p ? <><span className="gm-sw" style={{ background: p.color }} /><span className="gm-pill">{officialCode(rows.slice(0, i).reduce((n, x) => n + (Number(x.quantity) || 0), 0) + 1, rows.slice(0, i + 1).reduce((n, x) => n + (Number(x.quantity) || 0), 0), total)}</span><span className="gm-cc">{p.colorCode}</span>{p.isNew && <span className="pcms-hint"> nouvelle</span>}</> : <span className="pcms-hint">—</span>}</td>
              </tr>
            );
          })}
          <tr><td /><td colSpan={2}><b>Total de la récolte</b></td><td><b>{sum}</b>{declared ? ` / ${declared}` : ""}</td><td /></tr>
        </tbody>
      </table></div>
      <datalist id="gm-variety-names">{snap.varieties.map((v) => <option key={v.id} value={v.name} />)}</datalist>
      {declared > 0 && declared !== sum && <p className="pcms-error">La somme des variétés ({sum}) ne correspond pas au nombre de bocaux récoltés ({declared}).</p>}
      <button type="button" className="pcms-btn pcms-btn-primary" onClick={submit}>Valider — générer les codes {head.number ? `(${label})` : ""}</button>
      {msg && <p className="pcms-error">{msg}</p>}
      {done && <p className="pcms-notice">Codes générés : {done.label} — {done.total} codes, visibles dans le tableau ci-dessous{done.createdVarieties?.length ? ` · nouvelles variétés : ${done.createdVarieties.map((v) => `${v.name} (${v.code}, couleur ${v.colorCode})`).join(", ")}` : ""}.</p>}
    </section>
  );
}

// ── Tableau de bord : données terrestres validées (onglet 1) ──
function TerrestrialData({ snap }) {
  const readings = snap.weatherReadings || [];
  const sites = snap.harvestSites || [];
  const hName = (id) => {
    const h = snap.harvests.find((x) => x.id === id);
    const y = h && snap.years.find((x) => x.id === h.yearId);
    return h ? `${y?.year} · ${ordinalFr(h.number)} récolte` : "";
  };
  return (
    <div style={{ marginTop: 26 }}>
      <p className="pcms-section-title">Données terrestres du jour de la récolte</p>
      {!readings.length && !sites.length && <p className="pcms-hint">Aucune donnée validée : onglet « 1. Données terrestres », bouton « Valider ».</p>}
      {readings.length > 0 && (
        <>
          <p className="pcms-hint"><b>Données météo</b></p>
          <div className="gm-scroll"><table className="gm-table gm-weather-table">
            <thead><tr><th>Relevé du</th><th>Lieu</th><th>Ciel</th><th>Temp.</th><th>Humidité</th><th>Vent</th><th>Pluie</th><th>Récolte</th></tr></thead>
            <tbody>{readings.slice(0, 30).map((r) => (
              <tr key={r.id}>
                <td data-label="Relevé du">{fmtReading(r)}</td>
                <td data-label="Lieu">{r.place || "—"}{r.altitudeM !== null && r.altitudeM !== undefined ? ` · ${r.altitudeM} m` : ""}</td>
                <td data-label="Ciel">{r.weather}</td>
                <td data-label="Temp.">{r.temperatureC} °C</td>
                <td data-label="Humidité">{r.humidityPct ?? "—"} %</td>
                <td data-label="Vent">{r.windKmh ?? "—"} km/h</td>
                <td data-label="Pluie">{r.precipitationMm ?? "—"} mm</td>
                <td data-label="Récolte">{r.harvestId ? hName(r.harvestId) : "non rattaché"}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </>
      )}
      {sites.length > 0 && (
        <>
          <p className="pcms-hint" style={{ marginTop: 14 }}><b>Données géologiques des lieux de récolte</b></p>
          <div className="gm-scroll"><table className="gm-table gm-weather-table">
            <thead><tr><th>Lieu</th><th>Point GPS</th><th>Relief (rayon 1 km)</th><th>Climat (12 mois)</th><th>Récoltes</th></tr></thead>
            <tbody>{sites.map((x) => (
              <tr key={x.id}>
                <td data-label="Lieu">{x.name}{x.address ? <div className="pcms-hint">{x.address}</div> : null}</td>
                <td data-label="Point GPS" dir="ltr">{x.lat}, {x.lon}{x.altitudeM !== null && x.altitudeM !== undefined ? ` · ${x.altitudeM} m` : ""}</td>
                <td data-label="Relief (rayon 1 km)">{reliefText(x.terrain?.relief)}</td>
                <td data-label="Climat (12 mois)">{climateText(x.terrain?.climate)}</td>
                <td data-label="Récoltes">{snap.harvests.filter((h) => h.siteId === x.id).map((h) => hName(h.id)).join(", ") || "—"}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </>
      )}
    </div>
  );
}

// ── Écran principal ───────────────────────────────────────────────────────
export default function GestionModule() {
  // « ?onglet=espace » ouvre directement un onglet (lien « Modifier l'espace » de l'espace client).
  const [tab, setTab] = useState(() => {
    if (typeof window === "undefined") return "dashboard";
    const t = new URLSearchParams(window.location.search).get("onglet");
    const legacy = LEGACY_TABS[t];
    if (legacy && !legacy.startsWith("/")) return legacy;
    return TABS.some(([id]) => id === t) ? t : "dashboard";
  });
  const [editing, setEditing] = useState(null);
  const [dataset, setDataset] = useState("real");
  const [snap, setSnap] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [codesFor, setCodesFor] = useState(null);
  const [viewFor, setViewFor] = useState(null);
  const [preview, setPreview] = useState(null);
  const [filter, setFilter] = useState({ year: "", harvest: "", variety: "", type: "" });
  const [yearView, setYearView] = useState("");

  const reload = useCallback(async () => {
    const res = await fetch(`/api/admin/gestion?dataset=${dataset}`);
    const data = await res.json();
    if (!res.ok) setError(data.error || "Chargement impossible.");
    else setSnap(data);
  }, [dataset]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { reload(); }, [reload]);
  // Anciens liens ?onglet=historique|parametres|espace : redirection vers l'administration.
  useEffect(() => {
    const to = LEGACY_TABS[new URLSearchParams(window.location.search).get("onglet")];
    if (to && to.startsWith("/")) window.location.replace(to);
  }, []);

  // `onError` (facultatif) : affiche aussi l'erreur près du formulaire concerné (ex. sous la carte GPSGM).
  async function run(action, payload, msg, extra, onError) {
    setError(""); setNotice("");
    try {
      const r = await api(dataset, action, payload, extra);
      if (msg) setNotice(msg);
      await reload();
      return r;
    } catch (e) { setError(e.message); onError?.(e.message); return null; }
  }
  // Modifications non enregistrées de l'onglet « Données terrestres » : confirmées avant de changer d'onglet.
  const terrainDirty = useRef(false);
  const setTerrainDirty = useCallback((v) => { terrainDirty.current = Boolean(v); }, []);

  const [yearF, , bindYear] = useForm({ year: "" });
  const [hF, setHF, bindH] = useForm({ yearId: "", number: "", date: "", startTime: "", endTime: "", weather: "", temperatureC: "", humidityPct: "", title: "" });
  const [lF, , bindL] = useForm({ harvestId: "", varietyId: "", productType: "Bocal", quantity: "", unitWeightG: "50" });
  const [vF, setVF, bindV] = useForm({ code: "", name: "", scientificName: "", colorKey: "", description: "", terroir: "" });
  const [vBusy, setVBusy] = useState(false);
  // Fiche enregistrée en français, puis traduite automatiquement (5 langues).
  // Une traduction n'est refaite que si le texte français a changé ou manque.
  async function saveVariety() {
    setVBusy(true);
    const prev = vF.id ? snap.varieties.find((x) => x.id === vF.id) : null;
    const tr = JSON.parse(JSON.stringify(prev?.translations || {}));
    let failed = 0;
    for (const field of ["description", "terroir"]) {
      const fr = String(vF[field] || "").trim();
      const changed = !prev || String(prev[field] || "").trim() !== fr;
      for (const l of TRANSLATED_LANGS) {
        tr[l] = tr[l] || {};
        if (!fr) { tr[l][field] = ""; continue; }
        if (!changed && tr[l][field]) continue;
        try {
          const res = await fetch("/api/admin/gestion/traduire", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: fr, targetLang: l }) });
          const d = await res.json().catch(() => ({}));
          if (res.ok && d.translatedText) tr[l][field] = d.translatedText; else { tr[l][field] = ""; failed++; }
        } catch { tr[l][field] = ""; failed++; }
      }
    }
    const r = await run(vF.id ? "updateVariety" : "createVariety", { ...vF, translations: tr }, failed ? "Variété enregistrée. Les traductions se saisissent dans « 5. Traductions des fiches » (traduction humaine, sans logiciel)." : "Variété enregistrée ; textes couverts par le dictionnaire métier dans les 5 langues.");
    if (r) setVF({ code: "", name: "", scientificName: "", colorKey: "", description: "", terroir: "", translations: {} });
    setVBusy(false);
  }
  const [dF, setDF, bindD] = useForm({ title: "", analysisRef: "", analysisDate: "", laboratory: "Eurofins", docType: "analyse-eurofins" });
  const [resultsDoc, setResultsDoc] = useState(null);
  const [linkF, , bindLink] = useForm({ documentId: "", target: "" });

  const stats = useMemo(() => {
    if (!snap) return null;
    const hIds = new Set(snap.harvests.filter((h) => (!filter.year || h.yearId === filter.year) && (!filter.harvest || h.id === filter.harvest)).map((h) => h.id));
    const lines = snap.lines.filter((l) => hIds.has(l.harvestId) && (!filter.variety || l.varietyId === filter.variety) && (!filter.type || l.productType === filter.type));
    return productionStats(lines, snap.varieties);
  }, [snap, filter]);
  // V5 §14 : sélection multiple des tables variétés et analyses.
  const varSel = useSelection((snap?.varieties || []).map((v) => v.id));
  const docSel = useSelection((snap?.documents || []).map((d) => d.id));
  // V5 §16-17 : plusieurs PDF par envoi, typés ; jamais de remplacement automatique.
  const [pdfFiles, setPdfFiles] = useState([]);
  const [pdfBusy, setPdfBusy] = useState(false);

  if (!snap) return <p style={{ ...serif, color: "#fff", textAlign: "center" }}>{error || "Chargement…"}</p>;

  const yearOf = (id) => snap.years.find((y) => y.id === id);
  const varOf = (id) => snap.varieties.find((v) => v.id === id);
  const harvestLabel = (h) => `${yearOf(h.yearId)?.year} · ${ordinalFr(h.number)} récolte`;
  const types = [...new Set(snap.lines.map((l) => l.productType))];
  // Suppressions (V4) : plan serveur, confirmation, puis rechargement.
  const del = { dataset, done: async (m) => { setError(""); setNotice(m); await reload(); }, fail: (m) => { setNotice(""); setError(m); } };
  // Indicateurs simples du tableau de bord (V4).
  const fichesAll = snap.fiches || [];
  const ficheStates = fichesAll.map((f) => ficheState(f, snap, docsOfFiche(snap, f)).key);
  const codeCount = snap.series.filter((x) => x.status !== "remplacee").reduce((n, x) => n + (x.instanceCount || 0), 0);
  const draftHarvests = snap.harvests.filter((h) => !fichesAll.some((f) => f.harvestId === h.id)).length;
  const noCodes = snap.harvests.filter((h) => fichesAll.some((f) => f.harvestId === h.id) && !snap.series.some((x) => x.harvestId === h.id && x.status !== "remplacee")).length;
  const toPublish = ficheStates.filter((k) => k === "generee").length;
  const unchecked = snap.documents.filter((d) => d.status !== "archive" && !d.resultsValidated).length;
  const kpis = [
    ["Points GPSGM", (snap.harvestSites || []).length, "terrestres"],
    ["Récoltes", snap.harvests.length, "descriptions"],
    ["Variétés", snap.varieties.filter((v) => v.status === "active").length, "varietes"],
    ["Fiches", fichesAll.length, "descriptions"],
    ["Analyses", snap.documents.filter((d) => d.status !== "archive").length, "analyses"],
    ["Codes", codeCount, "descriptions"],
    ["Fiches publiées", ficheStates.filter((k) => k === "publiee").length, "descriptions"],
    ["Éléments incomplets", ficheStates.filter((k) => k === "a-completer").length + draftHarvests, "descriptions"],
    ["Actions en attente", noCodes + toPublish + unchecked, "descriptions"],
  ];
  const hDuration = durationMinutes(hF.startTime, hF.endTime);
  const scopeOptions = [
    ...snap.harvests.map((h) => ({ v: `harvest:${h.id}:`, l: `Récolte ${harvestLabel(h)} (toutes variétés)` })),
    ...snap.lines.map((l) => { const h = snap.harvests.find((x) => x.id === l.harvestId); return { v: `harvest:${l.harvestId}:${l.varietyId}`, l: `Récolte ${harvestLabel(h)} — ${varOf(l.varietyId)?.code}` }; }),
    ...snap.series.filter((s) => s.status !== "remplacee").map((s) => ({ v: `series:${s.id}:`, l: `Série ${s.snapshot.varietyCode} ${s.snapshot.year} R${s.snapshot.harvestNumber} (${s.quantity})` })),
  ];

  return (
    <div className="pcms-container gm-root">
      <style>{pcmsStyleSheet + css + harvestFlowCss + deletionCss + editModeCss + uploadsCss}</style>
      {/* V5 : un seul bouton Retour fixe, celui du layout /admin (BackButton). La récolte ouverte
          se ferme par « ← Retour au tableau des récoltes », en haut et en bas de l'éditeur. */}
      {!(tab === "descriptions" && editing !== null) && (
      <div className="gm-tabs" role="tablist" style={serif}>
        {TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className="gm-tab" onClick={() => {
          if (id !== tab && terrainDirty.current && !window.confirm("Des modifications du point GPSGM ne sont pas enregistrées. Changer d'onglet sans enregistrer ?")) return;
          if (id !== tab) terrainDirty.current = false;
          setTab(id); setEditing(null);
        }}>{label}</button>)}
      </div>
      )}
      {SHOW_DEMO && (
        <div className="pcms-actions" style={{ justifyContent: "center", marginBottom: 20 }}>
          <button type="button" className={`pcms-btn ${dataset === "real" ? "pcms-btn-primary" : ""}`} onClick={() => setDataset("real")}>Données réelles</button>
          <button type="button" className={`pcms-btn ${dataset === "demo" ? "pcms-btn-primary" : ""}`} onClick={() => setDataset("demo")}>Espace démo</button>
        </div>
      )}
      {dataset === "demo" && <p className="pcms-notice" style={serif}>ESPACE DÉMO — données de démonstration, jamais mêlées à la production.</p>}
      {error && <p className="pcms-error" style={serif}>{error}</p>}
      {notice && <p className="pcms-notice" style={serif}>{notice}</p>}

      {tab === "dashboard" && (
        <section className="pcms-panel" style={serif}>
          <p className="pcms-panel-title">Tableau de bord</p>
          <Supervision />
          <div className="pcms-actions" style={{marginBottom:20}}><ResetInformationButton ctx={del} /></div>
          <InformationCollections snap={snap} ctx={del} />
          <div className="gm-kpis">
            {kpis.map(([l, n, t]) => <button key={l} type="button" className="gm-kpi gm-kpi-link" onClick={() => setTab(t)} title={`Ouvrir l'onglet correspondant`}><b>{n}</b><span>{l}</span></button>)}
          </div>
          <p className="pcms-hint" style={{ marginTop: -12, marginBottom: 20 }}>Éléments incomplets : fiches à compléter (nom scientifique, images ou PDF manquants) et récoltes sans fiche. Actions en attente : récoltes sans codes, fiches prêtes non publiées, analyses dont les résultats ne sont pas vérifiés.</p>
          <p className="pcms-section-title">Production conditionnée</p>
          <div className="pcms-form-grid">
            <Field label="Année"><select className="pcms-select" value={filter.year} onChange={(e) => setFilter({ ...filter, year: e.target.value, harvest: "" })}><option value="">Toutes</option>{snap.years.map((y) => <option key={y.id} value={y.id}>{y.year}</option>)}</select></Field>
            <Field label="Récolte"><select className="pcms-select" value={filter.harvest} onChange={(e) => setFilter({ ...filter, harvest: e.target.value })}><option value="">Toutes</option>{snap.harvests.filter((h) => !filter.year || h.yearId === filter.year).map((h) => <option key={h.id} value={h.id}>{harvestLabel(h)}</option>)}</select></Field>
            <Field label="Variété"><select className="pcms-select" value={filter.variety} onChange={(e) => setFilter({ ...filter, variety: e.target.value })}><option value="">Toutes</option>{snap.varieties.map((v) => <option key={v.id} value={v.id}>{v.code} — {v.name}</option>)}</select></Field>
            <Field label="Type de produit"><select className="pcms-select" value={filter.type} onChange={(e) => setFilter({ ...filter, type: e.target.value })}><option value="">Tous</option>{types.map((t) => <option key={t}>{t}</option>)}</select></Field>
          </div>
          <div className="gm-kpis">
            <div className="gm-kpi"><b>{filter.year ? yearOf(filter.year)?.year : filter.harvest ? yearOf(snap.harvests.find((h) => h.id === filter.harvest)?.yearId)?.year : "—"}</b><span>Année de récolte</span></div>
            <div className="gm-kpi"><b>{filter.harvest ? ordinalFr(snap.harvests.find((h) => h.id === filter.harvest)?.number) : "—"}</b><span>Récolte</span></div>
            <div className="gm-kpi"><b>{stats.rows.length}</b><span>Variétés</span></div>
            <div className="gm-kpi"><b>{stats.totalCount}</b><span>Produits</span></div>
            <div className="gm-kpi"><b>{formatKg(stats.totalMassG)}</b><span>Quantité conditionnée</span></div>
          </div>
          <ProductionView stats={stats} />
          <div className="pcms-actions">
            <a className="pcms-btn" href={`/api/admin/gestion/export?dataset=${dataset}&type=production`}>Exporter la production (CSV)</a>
            <a className="pcms-btn" href={`/api/admin/gestion/export?dataset=${dataset}&type=recoltes`}>Exporter les récoltes (CSV)</a>
          </div>
          <p className="pcms-hint">Quantité conditionnée = bocaux × poids unitaire ; elle se distingue de la quantité brute récoltée (fiche récolte).</p>
          <TerrestrialData snap={snap} />
        </section>
      )}

      {tab === "terrestres" && (
        <div style={serif}>
          <TerrainTab snap={snap} run={run} ui={{ Field, ApiarySheet, del, setDirty: setTerrainDirty }} />
        </div>
      )}
      {tab === "descriptions" && (
        <div style={serif}>
          <HarvestFlow snap={snap} dataset={dataset} run={run} reload={reload} setError={setError} setNotice={setNotice} editing={editing} setEditing={setEditing}
            ui={{ Field, VarietyImages, ReportResults, HarvestGenerator, onCodes: setCodesFor, onView: setViewFor, del }} />
        </div>
      )}
      {tab === "descriptions" && editing === null && (
        <details className="pcms-panel" style={serif}>
          <summary className="pcms-section-title" style={{ cursor: "pointer" }}>Codes clients : récapitulatif par année et vue détaillée des codes</summary>
          <section className="pcms-panel" style={serif}>
            <p className="pcms-panel-title">Récapitulatif par année</p>
            <div className="gm-scroll"><table className="gm-table gm-yearsum" style={{ maxWidth: 820 }}>
              <thead><tr><th>Année</th><th>Récoltes réalisées</th><th>Produits</th><th>Codes clients</th><th>Statut</th></tr></thead>
              <tbody>
                {[...snap.years].sort((a, b) => b.year - a.year).map((y) => {
                  const ys = snap.yearStats.find((s) => s.yearId === y.id);
                  return (
                    <tr key={y.id} aria-selected={yearView === y.id} onClick={() => setYearView(yearView === y.id ? "" : y.id)} title="Afficher cette année dans le tableau">
                      <td><b>Année {y.year}</b></td><td>{ys?.harvestCount || 0} récolte{(ys?.harvestCount || 0) > 1 ? "s" : ""}</td><td>{ys?.productCount || 0}</td><td>{ys?.codeCount || 0}</td><td>{y.archived ? "archivée" : "en cours"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
            <div className="pcms-form-grid" style={{ marginTop: 12 }}>
              <Field label="Afficher dans le tableau">
                <select className="pcms-select" value={yearView} onChange={(e) => setYearView(e.target.value)}>
                  <option value="">Années en cours (non archivées)</option>
                  <option value="all">Toutes les années, archives comprises</option>
                  {[...snap.years].sort((a, b) => b.year - a.year).map((y) => <option key={y.id} value={y.id}>{y.year}{y.archived ? " (archivée)" : ""}</option>)}
                </select>
              </Field>
            </div>
            <p className="pcms-hint">Une année archivée reste consultable à tout moment (ex. vérifier une récolte de 2018) : choisissez-la ci-dessus ou cliquez sur sa ligne.</p>
          </section>
          <section className="pcms-panel" style={serif}>
            <p className="pcms-panel-title">Années de récolte, récoltes et codes</p>
            {snap.years.length === 0 && (
              <p className="pcms-analysis-empty">Aucune année. {dataset === "demo" ? <button type="button" className="pcms-btn" onClick={() => run("seedDemo", {}, "Démo chargée.")}>Charger la démo</button> : <button type="button" className="pcms-btn" onClick={() => run("importCommunicatedTanRouge", {}, "Récoltes Tan Rouge 1 et 2 importées (à vérifier).")}>Importer les récoltes Tan Rouge communiquées (à vérifier)</button>}</p>
            )}
            <div className="gm-scroll">
              <table className="gm-table gm-rec">
                <thead><tr><th>Année</th><th>Ordre de récolte</th><th>Date · horaires · durée</th><th>Météo</th><th>Production</th></tr></thead>
                <tbody>
                  {[...snap.years].sort((a, b) => b.year - a.year).filter((y) => (yearView === "all" ? true : yearView ? y.id === yearView : !y.archived)).map((y) => {
                    const ys = snap.yearStats.find((s) => s.yearId === y.id);
                    const hs = snap.harvests.filter((h) => h.yearId === y.id).sort((a, b) => a.number - b.number);
                    return [
                      <tr key={y.id} className="gm-year"><td colSpan={5}>Année {y.year}{y.archived ? " (archivée)" : ""} <span className="pcms-hint"> · {ys?.harvestCount} récolte(s) · {bocaux(ys?.productCount)} · {ys?.codeCount} codes ({ys?.codesUsed} utilisés) · {ys?.documentCount} document(s)</span>
                        <button type="button" className="pcms-btn" style={{ marginLeft: 10, fontSize: 13, padding: "3px 10px" }} onClick={() => run("updateYear", { id: y.id, archived: !y.archived })}>{y.archived ? "Désarchiver" : "Archiver"}</button></td></tr>,
                      ...hs.flatMap((h) => {
                        const hl = snap.lines.filter((l) => l.harvestId === h.id);
                        const hst = snap.harvestStats.find((s) => s.harvestId === h.id);
                        return [
                          <tr key={h.id} className="gm-harvest">
                            <td><b>{y.year}</b></td>
                            <td><b>{ordinalFr(h.number)} récolte = {h.number}</b>{h.title && <div className="pcms-hint">{h.title}</div>}</td>
                            <td>{h.date ? new Date(h.date).toLocaleDateString("fr-FR") : "date non renseignée"}{h.startTime && ` · ${h.startTime}–${h.endTime || "?"}`}{h.durationMinutes !== null && ` · ${formatDuration(h.durationMinutes)}`}</td>
                            <td>{[h.weather, h.temperatureC !== null ? `${h.temperatureC} °C` : "", h.humidityPct !== null ? `${h.humidityPct} % HR` : ""].filter(Boolean).join(" · ") || "non renseignée"}</td>
                            <td>{bocaux(hst?.totalCount || 0)} · {formatKg(hst?.totalMassG || 0)}</td>
                          </tr>,
                          <tr key={`${h.id}-gen`}>
                            <td colSpan={5} style={{ paddingLeft: 24 }}>
                              <HarvestGenerator key={hl.map((l) => `${l.varietyId}:${l.quantity}`).join("|")} harvest={h} snap={snap} run={run} onCodes={setCodesFor} onView={setViewFor} dataset={dataset} onChanged={reload} />
                            </td>
                          </tr>,
                        ];
                      }),
                    ];
                  })}
                </tbody>
              </table>
            </div>
            {preview && (
              <div className="pcms-panel" style={{ marginTop: 16 }}>
                <p className="pcms-section-title">Prévisualisation — {preview.count} références</p>
                <div className="gm-codes">{preview.references.slice(0, 200).map((r) => <div key={r}>{r}</div>)}{preview.count > 200 && <div>… {preview.last.at(-1)}</div>}</div>
                {preview.collisions.length > 0 && <p className="pcms-error">Doublons : {preview.collisions.slice(0, 5).join(", ")}</p>}
                {preview.warnings.map((w) => <p key={w} className="pcms-hint">{w}</p>)}
                <p className="pcms-hint">Total variété : {preview.context.varietyTotal} · total récolte : {preview.context.harvestTotal}. {preview.formatValidated ? "Format validé." : "Format NON validé : génération provisoire uniquement."}</p>
                <button type="button" className="pcms-btn" onClick={() => run("generateSeries", { lineId: preview.lineId, mode: "provisoire" }, "Série provisoire générée.").then(() => setPreview(null))}>Générer (provisoire)</button>
                {preview.formatValidated && <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => run("generateSeries", { lineId: preview.lineId, mode: "definitive" }, "Série définitive générée.").then(() => setPreview(null))}>Valider la série (définitive)</button>}
                <button type="button" className="pcms-btn" onClick={() => setPreview(null)}>Fermer</button>
              </div>
            )}
          </section>

          <details className="pcms-panel" style={serif}>
            <summary className="pcms-section-title" style={{ cursor: "pointer" }}>Saisie avancée (ajout manuel d&apos;une année, d&apos;une récolte détaillée ou d&apos;une ligne de production)</summary>
          <section className="pcms-panel" style={serif}>
            <p className="pcms-section-title">Ajouter une année</p>
            <div className="pcms-form-grid"><Field label="Année"><input {...bindYear("year")} inputMode="numeric" placeholder="2027" /></Field></div>
            <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => run("createYear", { year: Number(yearF.year) }, "Année ajoutée.")}>Ajouter l&apos;année</button>
          </section>

          <section className="pcms-panel" style={serif}>
            <p className="pcms-section-title">Ajouter une récolte</p>
            <div className="pcms-form-grid">
              <Field label="Année"><select {...bindH("yearId")} className="pcms-select"><option value="">—</option>{snap.years.map((y) => <option key={y.id} value={y.id}>{y.year}</option>)}</select></Field>
              <Field label="N° de récolte"><input {...bindH("number")} inputMode="numeric" /></Field>
              <Field label="Intitulé"><input {...bindH("title")} /></Field>
              <Field label="Date"><input {...bindH("date")} type="date" /></Field>
              <Field label="Heure de début"><input {...bindH("startTime")} type="time" /></Field>
              <Field label="Heure de fin"><input {...bindH("endTime")} type="time" /></Field>
              <Field label="Météo"><input {...bindH("weather")} /></Field>
              <Field label="Température (°C)"><input {...bindH("temperatureC")} inputMode="decimal" /></Field>
              <Field label="Humidité relative (%)"><input {...bindH("humidityPct")} inputMode="decimal" /></Field>
            </div>
            <p className="pcms-hint">Durée calculée : {hDuration === null ? "—" : formatDuration(hDuration)}. Les champs vides restent « non renseignés ».</p>
            <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => run("createHarvest", { ...hF, number: Number(hF.number) }, "Récolte ajoutée.").then((r) => r && setHF((o) => ({ ...o, number: "", title: "" })))}>Ajouter la récolte</button>
          </section>

          <section className="pcms-panel" style={serif}>
            <p className="pcms-section-title">Ajouter une production (variété dans une récolte)</p>
            <div className="pcms-form-grid">
              <Field label="Récolte"><select {...bindL("harvestId")} className="pcms-select"><option value="">—</option>{snap.harvests.map((h) => <option key={h.id} value={h.id}>{harvestLabel(h)}</option>)}</select></Field>
              <Field label="Variété"><select {...bindL("varietyId")} className="pcms-select"><option value="">—</option>{snap.varieties.filter((v) => v.status === "active").map((v) => <option key={v.id} value={v.id}>{v.code} — {v.name}</option>)}</select></Field>
              <Field label="Type de produit"><select {...bindL("productType")} className="pcms-select"><option value="Bocal">Bocal (1 bocal, 2 bocaux et plus)</option></select></Field>
              <Field label="Nombre de bocaux"><input {...bindL("quantity")} inputMode="numeric" /></Field>
              <Field label="Poids unitaire (g)"><input {...bindL("unitWeightG")} inputMode="decimal" /></Field>
            </div>
            <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => run("upsertLine", lF, "Production enregistrée.")}>Enregistrer</button>
          </section>
          </details>
        </details>
      )}

      {tab === "varietes" && (
        <section className="pcms-panel" style={serif}>
          <p className="pcms-panel-title">3. Description des miels</p>
          {snap.varieties.length > 0 && (
            <SelectionBar kind="variety" s={varSel} total={snap.varieties.length} ctx={del} allProps={{ label: "Tout supprimer (variétés)" }}>
              {snap.varieties.some((v) => v.status === "archived") && <DeleteAllButton kind="variety" scope="archived" ctx={del} label="Tout supprimer (archivées)" />}
              {snap.varieties.some((v) => (v.images || []).length) && <DeleteAllButton kind="image" ctx={del} label="Tout supprimer (images)" />}
            </SelectionBar>
          )}
          <p className="pcms-hint">Une variété utilisée par une récolte ou des codes ne peut pas être supprimée : archivez-la (elle reste consultable).</p>
          <div className="gm-scroll"><table className="gm-table gm-cards"><thead><tr><th><span className="sr-only">Sélection</span></th><th>Code</th><th>Nom</th><th>Nom scientifique</th><th>Images</th><th>Statut</th><th /></tr></thead><tbody>
            {snap.varieties.map((v) => (
              <tr key={v.id}><td data-label="Sélection"><RowCheck s={varSel} id={v.id} label={v.name} /></td><td data-label="Code"><span className="gm-sw" style={{ background: v.color }} />{v.code}{v.colorCode && <span className="gm-cc">{v.colorCode}</span>}{v.used && <span className="pcms-hint"> (figé)</span>}</td><td data-label="Nom">{v.name}{v.nameHistory?.length > 0 && <div className="pcms-hint">anciens noms : {v.nameHistory.map((n) => n.name).join(", ")}</div>}</td><td data-label="Nom scientifique"><i>{v.scientificName || "—"}</i></td><td data-label="Images" style={{ gridColumn: "1 / -1" }}><VarietyImages dataset={dataset} v={v} run={run} onChanged={reload} setError={setError} /></td><td data-label="Statut">{v.status === "active" ? "active" : "archivée"}</td>
                <td className="hf-row-actions"><button type="button" className="pcms-btn gm-mini" onClick={() => setVF({ id: v.id, code: v.code, name: v.name, scientificName: v.scientificName, colorKey: v.colorKey, description: v.description || "", terroir: v.terroir || "", translations: v.translations || {} })}>Modifier</button>
                  <button type="button" className="pcms-btn gm-mini" onClick={() => run("updateVariety", { id: v.id, status: v.status === "active" ? "archived" : "active" })}>{v.status === "active" ? "Archiver" : "Réactiver"}</button>
                  <DeleteButton kind="variety" id={v.id} ctx={del} /></td></tr>
            ))}
          </tbody></table></div>
          <p className="pcms-section-title" style={{ marginTop: 20 }}>{vF.id ? "Modifier la variété" : "Ajouter une variété"}</p>
          <ModeFieldset mode={vF.id ? "edit" : "create"}>
          <div className="pcms-form-grid">
            <Field label="Code abrégé (vide = automatique)"><input {...bindV("code")} maxLength={6} /></Field>
            <Field label="Nom commercial" required><input {...bindV("name")} required /></Field>
            <Field label="Nom scientifique"><input {...bindV("scientificName")} /></Field>
            <Field label="Terroir (affiché au client)"><input {...bindV("terroir")} /></Field>
            <Field label="Description (affichée au client)"><input {...bindV("description")} /></Field>
            <Field label="Couleur (vide = automatique selon le nom)"><select {...bindV("colorKey")} className="pcms-select"><option value="">Automatique</option>{(snap.colorPalette || []).map((c) => { const owner = snap.varieties.find((x) => x.colorKey === c.key && x.id !== vF.id && x.status !== "archived"); return <option key={c.key} value={c.key} disabled={!!owner}>{c.label} ({c.code}){owner ? ` — prise par ${owner.name}` : ""}</option>; })}</select></Field>
          </div>
          <p className="pcms-hint">Saisissez la fiche en français. Les traductions (anglais, arabe, chinois, japonais, coréen) sont rédigées à la main, sans logiciel de traduction, dans « 5. Traductions des fiches » ; les termes du dictionnaire métier sont traduits d&apos;office. Le nom du miel et le nom scientifique ne se traduisent pas.</p>
          </ModeFieldset>
          <ModeBar mode={vF.id ? "edit" : "create"} busy={vBusy} onSave={saveVariety} saveLabel="Enregistrer"
            onCancel={() => setVF({ code: "", name: "", scientificName: "", colorKey: "", description: "", terroir: "", translations: {} })}
            onReset={() => setVF({ code: "", name: "", scientificName: "", colorKey: "", description: "", terroir: "", translations: {} })} />
          {vBusy && <p className="pcms-hint" role="status">Enregistrement et traduction…</p>}
        </section>
      )}

      {tab === "analyses" && (
        <section className="pcms-panel" style={serif}>
          <p className="pcms-panel-title">4. Documents des analyses Eurofins (PDF, stockage privé)</p>
          <div className="pcms-form-grid">
            <Field label="Nom du document"><input {...bindD("title")} /></Field>
            <Field label="Référence d'analyse"><input {...bindD("analysisRef")} /></Field>
            <Field label="Date d'analyse"><input {...bindD("analysisDate")} type="date" /></Field>
            <Field label="Laboratoire"><input {...bindD("laboratory")} /></Field>
            <Field label="Type de document"><select className="pcms-select" value={dF.docType || "analyse-eurofins"} onChange={(e) => setDF({ ...dF, docType: e.target.value })}>
              <option value="analyse-eurofins">Analyse principale Eurofins</option><option value="rapport-complementaire">Rapport complémentaire</option><option value="analyse-pollinique">Analyse pollinique</option><option value="certificat">Certificat</option><option value="fiche-technique">Fiche technique</option><option value="autre">Autre document</option>
            </select></Field>
          </div>
          <FilePicker files={pdfFiles} onChange={setPdfFiles} disabled={pdfBusy} accept="application/pdf,.pdf" maxTotal={100 * 1024 * 1024} label="Choisir un ou plusieurs PDF" hint="25 Mo au plus par PDF. Plusieurs PDF : chacun devient un document distinct (nom du document + nom du fichier). Aucun document existant n'est remplacé." />
          <button type="button" className="pcms-btn pcms-btn-primary" disabled={pdfBusy || !pdfFiles.length} onClick={async () => {
            setPdfBusy(true); setError("");
            let okN = 0;
            for (const file of pdfFiles) {
              const base = file.name.replace(/\.pdf$/i, "");
              const title = pdfFiles.length === 1 ? (dF.title || base) : `${dF.title ? `${dF.title} — ` : ""}${base}`;
              const fd = new FormData(); fd.append("file", file); fd.append("dataset", dataset); fd.append("meta", JSON.stringify({ ...dF, title: title.slice(0, 190) }));
              const res = await fetch("/api/admin/gestion/documents", { method: "POST", body: fd });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) { setError(`${file.name} : ${data.error || "envoi impossible"}`); break; }
              okN++;
            }
            setPdfFiles((l) => l.slice(okN)); setPdfBusy(false);
            if (okN) { setNotice(`${okN} document${okN > 1 ? "s" : ""} ajouté${okN > 1 ? "s" : ""}.`); reload(); }
          }}>{pdfBusy ? "Envoi…" : `Ajouter ${pdfFiles.length > 1 ? `les ${pdfFiles.length} PDF` : "le PDF"}`}</button>
          {snap.documents.length > 0 && <div style={{ marginTop: 20 }}><SelectionBar kind="document" s={docSel} total={snap.documents.length} ctx={del} allProps={{ label: "Tout supprimer (analyses et PDF)" }} /></div>}
          <div className="gm-scroll" style={{ marginTop: 12 }}><table className="gm-table gm-cards"><thead><tr><th><span className="sr-only">Sélection</span></th><th>Document</th><th>Version</th><th>Associé à</th><th>Statut</th><th /></tr></thead><tbody>
            {snap.documents.map((d) => (
              <tr key={d.id}><td data-label="Sélection"><RowCheck s={docSel} id={d.id} label={d.title} /></td><td data-label="Document">{d.title}<div className="pcms-hint">{d.analysisRef} {d.analysisDate}</div></td><td data-label="Version">v{d.version}</td>
                <td data-label="Associé à">{d.links.length === 0 ? <span className="pcms-hint">aucun périmètre</span> : d.links.map((l) => <div key={l.id}>{scopeOptions.find((o) => o.v === `${l.scopeType}:${l.scopeId}:${l.varietyId || ""}`)?.l || l.scopeType} <button type="button" className="pcms-btn" style={{ fontSize: 12, padding: "2px 8px" }} onClick={() => run("unlinkDocument", { id: l.id })}>retirer</button></div>)}</td>
                <td data-label="Statut">{d.status}</td>
                <td className="hf-row-actions" style={{ whiteSpace: "normal" }}><DeleteButton kind="document" id={d.id} ctx={del} /> <a className="pcms-btn" href={`/api/admin/gestion/file?dataset=${dataset}&id=${d.id}`} target="_blank" rel="noreferrer">Consulter</a>
                  <button type="button" className="pcms-btn" onClick={() => setResultsDoc(resultsDoc === d.id ? null : d.id)}>{d.resultsValidated ? `Résultats (${(d.results || []).length}, validés)` : "Lire et valider les résultats"}</button>
                  <button type="button" className="pcms-btn" onClick={() => run("updateDocument", { id: d.id, status: d.status === "archive" ? "actif" : "archive" })}>{d.status === "archive" ? "Réactiver" : "Archiver"}</button>
                  <label className="pcms-btn" style={{ cursor: "pointer" }}>Remplacer le PDF (v{d.version + 1})
                    <input type="file" accept="application/pdf" style={{ display: "none" }} onChange={async (e) => {
                      const file = e.target.files[0]; e.target.value = "";
                      if (!file || !window.confirm(`Remplacer « ${d.title} » par ${file.name} ? L'ancienne version est conservée.`)) return;
                      const fd = new FormData(); fd.append("file", file); fd.append("dataset", dataset); fd.append("replaceId", d.id);
                      const res = await fetch("/api/admin/gestion/documents", { method: "POST", body: fd });
                      const data = await res.json();
                      if (!res.ok) setError(data.error); else { setNotice(`Nouvelle version enregistrée (v${data.document?.version ?? d.version + 1}).`); reload(); }
                    }} />
                  </label></td></tr>
            ))}
          </tbody></table></div>
          {resultsDoc && snap.documents.find((x) => x.id === resultsDoc) && <ReportResults key={resultsDoc} doc={snap.documents.find((x) => x.id === resultsDoc)} run={run} onClose={() => setResultsDoc(null)} />}
          <p className="pcms-section-title" style={{ marginTop: 20 }}>Associer un document (jamais automatique)</p>
          <div className="pcms-form-grid">
            <Field label="Document"><select {...bindLink("documentId")} className="pcms-select"><option value="">—</option>{snap.documents.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</select></Field>
            <Field label="Périmètre réellement couvert"><select {...bindLink("target")} className="pcms-select"><option value="">—</option>{scopeOptions.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Field>
          </div>
          <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => { const [scopeType, scopeId, varietyId] = linkF.target.split(":"); run("linkDocument", { documentId: linkF.documentId, scopeType, scopeId, varietyId: varietyId || null }, "Document associé."); }}>Associer</button>
        </section>
      )}

      {tab === "traductions" && <TranslationsAdmin dataset={dataset} />}

      {codesFor && <CodesModal dataset={dataset} seriesId={codesFor} onClose={() => setCodesFor(null)} onChanged={reload} />}
      {viewFor && <CodeListModal dataset={dataset} seriesId={viewFor} documents={snap.documents} onClose={() => setViewFor(null)} onChanged={reload} />}
    </div>
  );
}

// ── Sections d'ADMINISTRATION reprises du module (V4) ─────────────────────
// Historique, Paramètres et administration de l'espace client quittent la
// navigation GESTION : mêmes fonctions, mêmes données, même sécurité (routes
// /api/admin/gestion protégées par la session administrateur).
export function GestionAdminSection({ section }) {
  const [snap, setSnap] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [spaceMail, setSpaceMail] = useState(null);
  const [q, setQ] = useState("");
  const dataset = "real";
  const reload = useCallback(async () => {
    const res = await fetch(`/api/admin/gestion?dataset=${dataset}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) setError(data.error || "Chargement impossible."); else setSnap(data);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { reload(); }, [reload]);
  async function run(action, payload, msg, extra) {
    setError(""); setNotice("");
    try { const r = await api(dataset, action, payload, extra); if (msg) setNotice(msg); await reload(); return r; } catch (e) { setError(e.message); return null; }
  }
  // 11/12 — contexte de suppression (blocs et images de l'espace client) : il manquait ici,
  // ce qui faisait planter /admin/espace-client (« del is not defined »).
  const del = { dataset, done: async (m) => { setError(""); setNotice(m); await reload(); }, fail: (m) => { setNotice(""); setError(m); } };
  if (!snap) return <p style={{ ...serif, color: "#fff", textAlign: "center" }}>{error || "Chargement…"}</p>;
  const audit = q ? snap.audit.filter((a) => `${a.action} ${a.target} ${a.details}`.toLowerCase().includes(q.toLowerCase())) : snap.audit;
  return (
    <div className="pcms-container gm-root">
      <style>{pcmsStyleSheet + css + deletionCss + editModeCss + uploadsCss}</style>
      <nav className="gm-tabs" style={serif} aria-label="Administration">
        <Link className="gm-tab" href="/admin/gestion">Gestion</Link>
        <Link className="gm-tab" href="/admin/historique" aria-current={section === "historique" ? "page" : undefined}>Historique</Link>
        <Link className="gm-tab" href="/admin/parametres" aria-current={section === "parametres" ? "page" : undefined}>Paramètres</Link>
        <Link className="gm-tab" href="/admin/espace-client" aria-current={section === "espace" ? "page" : undefined}>Espace client</Link>
      </nav>
      {error && <p className="pcms-error" style={serif}>{error}</p>}
      {notice && <p className="pcms-notice" style={serif}>{notice}</p>}
      {section === "historique" && (
        <section className="pcms-panel" style={serif}>
          <p className="pcms-panel-title">Historique ({snap.audit.length} dernières opérations)</p>
          <div className="pcms-form-grid"><Field label="Rechercher"><input className="pcms-input" value={q} placeholder="ex. suppression, récolte, code" onChange={(e) => setQ(e.target.value)} /></Field></div>
          <div className="gm-scroll"><table className="gm-table gm-cards"><thead><tr><th>Date</th><th>Par</th><th>Opération</th><th>Objet</th><th>Détail</th></tr></thead><tbody>
            {audit.map((a) => <tr key={a.id}><td data-label="Date">{new Date(a.at).toLocaleString("fr-FR")}</td><td data-label="Par">{a.actor}</td><td data-label="Opération">{a.action}</td><td data-label="Objet">{a.target}</td><td data-label="Détail" className="pcms-hint">{a.details}</td></tr>)}
          </tbody></table></div>
        </section>
      )}
      {section === "parametres" && <div style={serif}><Settings snap={snap} run={run} dataset={dataset} /></div>}
      {section === "espace" && (
        <div style={serif}>
          <ClientSpaceAdmin snap={snap} dataset={dataset} run={run} del={del} openMail={(items, detail) => setSpaceMail({ items, detail })} />
          <p className="pcms-hint" style={{ textAlign: "center" }}>La publication des fiches se fait dans Gestion → 2. Descriptions des récoltes, fiches/codes produits → 4. Fiches de miel.</p>
        </div>
      )}
      {spaceMail && <MailModal dataset={dataset} items={spaceMail.items} variety={spaceMail.detail?.variety} harvest={spaceMail.detail?.harvest} documents={snap.documents} onClose={() => setSpaceMail(null)} onSent={async (m) => { setSpaceMail(null); setNotice(m); await reload(); }} />}
    </div>
  );
}

// ── Lieux de récolte : adresse + point GPS exact (+ altitude) ──
function HarvestSites({ sites, harvests, run }) {
  const empty = { id: "", name: "", address: "", lat: "", lon: "", altitudeM: "", note: "", apiary: {} };
  const [f, setF] = useState(empty);
  const [sheet, setSheet] = useState(false);
  const bind = (k) => ({ className: "pcms-input", value: f[k] ?? "", onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const pasteGps = (txt) => {
    const m = String(txt).match(/(-?\d+(?:[.,]\d+)?)\s*[,; ]\s*(-?\d+(?:[.,]\d+)?)/);
    if (m) setF((o) => ({ ...o, lat: m[1].replace(",", "."), lon: m[2].replace(",", ".") }));
  };
  return (
    <div style={{ marginTop: 24 }}>
      <p className="pcms-section-title">Lieux de récolte (adresse et point GPS)</p>
      <p className="pcms-hint">La météo — relevé en direct ou météo reconstituée après coup — est demandée au <b>point GPS exact</b> du lieu où le miel est récolté (service Open-Meteo). Indiquez aussi l&apos;<b>altitude</b> : à La Réunion, quelques centaines de mètres changent fortement température et humidité. Ces informations restent dans l&apos;administration : jamais montrées aux clients.</p>
      {sites.length > 0 && (
        <div className="gm-scroll"><table className="gm-table"><thead><tr><th>Lieu</th><th>Adresse</th><th>Point GPS</th><th>Altitude</th><th>Récoltes</th><th /></tr></thead><tbody>
          {sites.map((x) => (
            <tr key={x.id}><td>{x.name}</td><td>{x.address}</td><td className="gm-num">{x.lat}, {x.lon} <a className="pcms-hint" href={`https://www.openstreetmap.org/?mlat=${x.lat}&mlon=${x.lon}#map=15/${x.lat}/${x.lon}`} target="_blank" rel="noopener noreferrer">carte ↗</a></td><td>{x.altitudeM ?? "—"}{x.altitudeM !== null && x.altitudeM !== undefined ? " m" : ""}</td><td>{harvests.filter((h) => h.siteId === x.id).length}</td>
              <td><button type="button" className="pcms-btn gm-mini" onClick={() => { setF({ ...empty, ...x, altitudeM: x.altitudeM ?? "", apiary: x.apiary || {} }); setSheet(true); }}>Modifier</button>
                <button type="button" className="pcms-btn gm-mini" onClick={() => { if (window.confirm(`Supprimer le lieu « ${x.name} » ?`)) run("deleteHarvestSite", { id: x.id }, "Lieu supprimé."); }}>Supprimer</button></td></tr>
          ))}
        </tbody></table></div>
      )}
      <div className="pcms-form-grid">
        <Field label="Nom du lieu"><input {...bind("name")} placeholder="ex. Rucher de la Plaine" /></Field>
        <Field label="Adresse"><input {...bind("address")} placeholder="ex. chemin, commune, code postal" /></Field>
        <Field label="Point GPS (coller « latitude, longitude »)"><input className="pcms-input" placeholder="ex. -21.123456, 55.543210" onChange={(e) => pasteGps(e.target.value)} /></Field>
        <Field label="Latitude"><input {...bind("lat")} inputMode="decimal" placeholder="ex. -21.123456" /></Field>
        <Field label="Longitude"><input {...bind("lon")} inputMode="decimal" placeholder="ex. 55.543210" /></Field>
        <Field label="Altitude (m)"><input {...bind("altitudeM")} inputMode="numeric" placeholder="ex. 1200" /></Field>
      </div>
      <button type="button" className="pcms-btn gm-mini" style={{ margin: "8px 0" }} onClick={() => setSheet(!sheet)}>{sheet ? "Fermer la fiche rucher" : "Fiche rucher (montrée au client) : nom, localisation, relief, environnement, accès"}</button>
      {sheet && <ApiarySheet value={f.apiary || {}} onChange={(apiary) => setF((o) => ({ ...o, apiary }))} />}
      <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => run("saveHarvestSite", { ...f, id: f.id || undefined }, f.id ? "Lieu modifié." : "Lieu ajouté.").then((r) => r && setF(empty))}>{f.id ? "Enregistrer le lieu" : "Ajouter le lieu"}</button>
      {f.id && <button type="button" className="pcms-btn" onClick={() => setF(empty)}>Annuler</button>}
    </div>
  );
}

// Résultats d'un rapport (MAY-02) : le texte copié depuis le PDF est lu
// localement (aucun envoi externe) ; tout reste modifiable ; rien n'est
// montré au client avant « Résultats vérifiés ». Le PDF original fait foi.
function ReportResults({ doc, run, onClose }) {
  const [text, setText] = useState("");
  const [warnings, setWarnings] = useState([]);
  const [f, setF] = useState({ analysisRef: doc.analysisRef || "", sampleReference: doc.sampleReference || "", product: doc.product || "", laboratory: doc.laboratory || "", receivedDate: doc.receivedDate || "", analysisDate: doc.analysisDate || "", issuedDate: doc.issuedDate || "" });
  const [rows, setRows] = useState(() => (doc.results || []).map((r) => ({ ...r })));
  const [ok, setOk] = useState(Boolean(doc.resultsValidated));
  const read = () => {
    const r = parseReportText(text);
    setWarnings(r.warnings);
    const x = r.fields;
    setF((o) => ({ analysisRef: x.reportReference || o.analysisRef, sampleReference: x.sampleReference || o.sampleReference, product: x.product || x.lot || o.product, laboratory: x.laboratory || o.laboratory, receivedDate: x.receivedDate || o.receivedDate, analysisDate: x.analysisDate || o.analysisDate, issuedDate: x.issuedDate || o.issuedDate }));
    setRows(r.results.map((y) => ({ name: y.name, sign: y.sign, value: y.value, uncertainty: y.uncertainty, unit: y.unit, detail: y.detail || "", page: y.page, status: y.status })));
    setOk(false);
  };
  const setRow = (i, k, v) => setRows((list) => list.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const bind = (k) => ({ className: "pcms-input", value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  return (
    <div className="gm-box" style={{ marginTop: 16 }}>
      <p className="pcms-section-title">Résultats du rapport — {doc.title}</p>
      <p className="pcms-hint">Ouvrez le PDF (Consulter), sélectionnez tout (Ctrl+A), copiez (Ctrl+C) et collez ici. La lecture se fait sur ce serveur, sans intelligence artificielle ni service externe. Aucune valeur n&apos;est inventée : les signes &lt; &gt;, les incertitudes et les unités sont repris tels quels ; une analyse sans valeur reste vide. Vérifiez chaque ligne avec le PDF, qui fait foi.</p>
      <textarea className="pcms-input" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Coller ici le texte du rapport" />
      <button type="button" className="pcms-btn" disabled={!text.trim()} onClick={read}>Lire le texte et préremplir</button>
      {warnings.map((w, i) => <p key={i} className="pcms-hint" style={{ color: "#d9a35f" }}>{w}</p>)}
      <div className="pcms-form-grid" style={{ marginTop: 10 }}>
        <Field label="Référence du rapport"><input {...bind("analysisRef")} /></Field>
        <Field label="Référence de l'échantillon"><input {...bind("sampleReference")} /></Field>
        <Field label="Produit / lot"><input {...bind("product")} /></Field>
        <Field label="Laboratoire"><input {...bind("laboratory")} /></Field>
        <Field label="Date de réception"><input {...bind("receivedDate")} type="date" /></Field>
        <Field label="Date d'analyse"><input {...bind("analysisDate")} type="date" /></Field>
        <Field label="Date d'émission"><input {...bind("issuedDate")} type="date" /></Field>
      </div>
      <div className="gm-scroll"><table className="gm-table"><thead><tr><th>Analyse</th><th>Signe</th><th>Valeur</th><th>±</th><th>Unité</th><th>Précision</th><th>Page</th><th /></tr></thead><tbody>
        {rows.map((r, i) => (
          <tr key={i} style={r.status === "absente" ? { opacity: 0.6 } : undefined}>
            <td><input className="pcms-input" value={r.name} onChange={(e) => setRow(i, "name", e.target.value)} /></td>
            <td><select className="pcms-select" value={r.sign || ""} onChange={(e) => setRow(i, "sign", e.target.value)}><option value="" /><option>&lt;</option><option>&gt;</option><option>≤</option><option>≥</option></select></td>
            <td><input className="pcms-input" style={{ maxWidth: 90 }} value={r.value} placeholder={r.status === "absente" ? "absente" : ""} onChange={(e) => setRow(i, "value", e.target.value)} /></td>
            <td><input className="pcms-input" style={{ maxWidth: 70 }} value={r.uncertainty || ""} onChange={(e) => setRow(i, "uncertainty", e.target.value)} /></td>
            <td><input className="pcms-input" style={{ maxWidth: 90 }} value={r.unit || ""} onChange={(e) => setRow(i, "unit", e.target.value)} /></td>
            <td><input className="pcms-input" value={r.detail || ""} onChange={(e) => setRow(i, "detail", e.target.value)} /></td>
            <td>{r.page || ""}</td>
            <td><button type="button" className="pcms-btn gm-mini" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Retirer</button></td>
          </tr>
        ))}
      </tbody></table></div>
      <button type="button" className="pcms-btn gm-mini" onClick={() => setRows([...rows, { name: "", sign: "", value: "", uncertainty: "", unit: "", detail: "", page: null }])}>Ajouter une ligne</button>
      <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "10px 0" }}><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />Résultats vérifiés avec le PDF original : les montrer au client</label>
      <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => run("updateDocument", { id: doc.id, ...f, results: rows, resultsValidated: ok }, ok ? "Résultats enregistrés et publiés dans l'espace client." : "Résultats enregistrés (non publiés).").then((r) => r && onClose())}>Enregistrer</button>
      <button type="button" className="pcms-btn" onClick={onClose}>Fermer</button>
    </div>
  );
}

// Fiche rucher (MAY-07/08/09) : tout est facultatif ; un champ vide est masqué
// côté client. Jamais de GPS ni d'adresse côté client ; l'accès motorisé reste interne.
// 11/12 — `omit` : champs déjà présents dans le formulaire qui englobe la fiche (point GPSGM) : pas de doublon.
function ApiarySheet({ value, onChange, omit = [] }) {
  const v = value || {};
  const shown = (k) => !omit.includes(k);
  const a = v.access || {};
  const set = (k, x) => onChange({ ...v, [k]: x });
  const setA = (k, x) => onChange({ ...v, access: { ...a, [k]: x } });
  const txt = (k, label, ph = "") => !shown(k) ? null : <Field label={label}><input className="pcms-input" value={v[k] || ""} placeholder={ph} onChange={(e) => set(k, e.target.value)} /></Field>;
  const area = (k, label) => <Field label={label}><textarea className="pcms-input" rows={2} value={v[k] || ""} onChange={(e) => set(k, e.target.value)} /></Field>;
  const multi = (list, dict, onToggle) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px", margin: "4px 0 10px" }}>
      {Object.entries(dict).map(([k, l]) => (
        <label key={k} style={{ display: "flex", gap: 6, alignItems: "center", minHeight: 32 }}><input type="checkbox" checked={(list || []).includes(k)} onChange={() => onToggle(k)} />{l.fr}</label>
      ))}
    </div>
  );
  const toggle = (list, k) => ((list || []).includes(k) ? list.filter((x) => x !== k) : [...(list || []), k]);
  return (
    <div className="gm-box" style={{ marginBottom: 12 }}>
      <p className="pcms-hint">Rien n&apos;est inventé : ne remplissez que ce qui est réel. Les champs vides n&apos;apparaissent pas dans l&apos;espace client. Le point GPS et l&apos;adresse ne sont jamais montrés au client.</p>
      <p className="pcms-section-title">Identité</p>
      <div className="pcms-form-grid">
        {txt("displayName", "Nom du rucher affiché au client", "ex. Rucher des Hauts")}
        <Field label="Statut"><select className="pcms-select" value={v.status || "actif"} onChange={(e) => set("status", e.target.value)}><option value="actif">Actif</option><option value="archive">Archivé</option></select></Field>
      </div>
      {area("description", "Description générale")}
      <p className="pcms-section-title">Localisation (sans point GPS)</p>
      <div className="pcms-form-grid">
        {txt("country", "Pays", "ex. France")}
        {txt("territory", "Île ou territoire", "ex. La Réunion")}
        {shown("sector") && <Field label="Secteur"><select className="pcms-select" value={v.sector || ""} onChange={(e) => set("sector", e.target.value)}><option value="">—</option>{Object.entries(APIARY_SECTORS).map(([k, l]) => <option key={k} value={k}>{l.fr}</option>)}</select></Field>}
        {txt("commune", "Commune")}
        {txt("city", "Ville")}
        {txt("place", "Lieu-dit")}
        {txt("area", "Localisation approximative", "ex. au-dessus de la forêt de Bébour")}
      </div>
      {area("geoDescription", "Description géographique")}
      <p className="pcms-section-title">Relief (plusieurs choix possibles)</p>
      {multi(v.reliefs, APIARY_RELIEFS, (k) => set("reliefs", toggle(v.reliefs, k)))}
      {txt("reliefOther", "Autre relief")}
      <p className="pcms-section-title">Environnement naturel (plusieurs choix possibles)</p>
      {multi(v.environments, APIARY_ENVIRONMENTS, (k) => set("environments", toggle(v.environments, k)))}
      {txt("environmentOther", "Autre environnement")}
      <p className="pcms-section-title">Botanique et écologie</p>
      <div className="pcms-form-grid">
        {txt("botanicalOrigin", "Origine botanique du miel")}
      </div>
      {area("flora", "Flore environnante / essences présentes")}
      {area("melliferous", "Espèces mellifères")}
      {area("terroir", "Description du terroir")}
      {area("ecology", "Particularités écologiques")}
      {area("natureDescription", "Description de l'environnement naturel")}
      <p className="pcms-section-title">Accès au rucher</p>
      {multi(a.modes, APIARY_ACCESS, (k) => setA("modes", toggle(a.modes, k)))}
      <div className="pcms-form-grid">
        <Field label="Autre mode d'accès"><input className="pcms-input" value={a.modeOther || ""} onChange={(e) => setA("modeOther", e.target.value)} /></Field>
        <Field label="Temps de marche (min)"><input className="pcms-input" inputMode="numeric" value={a.walkMinutes ?? ""} onChange={(e) => setA("walkMinutes", e.target.value)} /></Field>
        <Field label="Distance à pied (km, facultatif)"><input className="pcms-input" inputMode="decimal" value={a.distanceKm ?? ""} onChange={(e) => setA("distanceKm", e.target.value)} /></Field>
        <Field label="Dénivelé (m, facultatif)"><input className="pcms-input" inputMode="numeric" value={a.dropM ?? ""} onChange={(e) => setA("dropM", e.target.value)} /></Field>
        <Field label="Difficulté"><select className="pcms-select" value={a.difficulty || ""} onChange={(e) => setA("difficulty", e.target.value)}><option value="">—</option>{Object.entries(APIARY_DIFFICULTIES).map(([k, l]) => <option key={k} value={k}>{l.fr}</option>)}</select></Field>
        <Field label="Nature du terrain"><input className="pcms-input" value={a.terrain || ""} onChange={(e) => setA("terrain", e.target.value)} /></Field>
        <Field label="Accès motorisé (interne, jamais affiché)"><select className="pcms-select" value={a.motorized || ""} onChange={(e) => setA("motorized", e.target.value)}><option value="">—</option><option value="possible">Possible</option><option value="limitee">Limité</option><option value="impossible">Impossible</option></select></Field>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", margin: "4px 0 10px" }}>
        {[["slopes", "Pentes"], ["ravines", "Ravines"], ["ramparts", "Remparts"]].map(([k, l]) => <label key={k} style={{ display: "flex", gap: 6, alignItems: "center", minHeight: 32 }}><input type="checkbox" checked={Boolean(a[k])} onChange={(e) => setA(k, e.target.checked)} />{l}</label>)}
      </div>
      <Field label="Description des conditions d'accès"><textarea className="pcms-input" rows={2} value={a.description || ""} onChange={(e) => setA("description", e.target.value)} /></Field>
      <p className="pcms-hint">« Héliportage » n&apos;apparaît chez le client que s&apos;il est coché.</p>
      <p className="pcms-section-title">Chemins et accès détaillés (internes)</p>
      <div className="pcms-form-grid">
        <Field label="Type de chemin"><input className="pcms-input" value={a.pathType || ""} placeholder="ex. sentier forestier" onChange={(e) => setA("pathType", e.target.value)} /></Field>
        <Field label="État du chemin"><input className="pcms-input" value={a.pathState || ""} placeholder="ex. glissant après la pluie" onChange={(e) => setA("pathState", e.target.value)} /></Field>
        <Field label="Durée d'accès"><input className="pcms-input" value={a.durationText || ""} placeholder="ex. 45 min à pied" onChange={(e) => setA("durationText", e.target.value)} /></Field>
      </div>
      {[["footText", "Accès à pied"], ["carText", "Accès en voiture"], ["heliText", "Accès en hélicoptère"], ["pathDescription", "Description du chemin"], ["difficultiesText", "Difficultés rencontrées"], ["observations", "Observations sur l'accès"]].map(([k, l]) => (
        <Field key={k} label={l}><textarea className="pcms-input" rows={2} value={a[k] || ""} onChange={(e) => setA(k, e.target.value)} /></Field>
      ))}
      {area("extra", "Informations complémentaires (internes)")}
    </div>
  );
}

function ApiarySettings({ st, run }) {
  const [f, setF] = useState({ weatherPlace: st.weatherPlace || "", weatherLat: st.weatherLat ?? "", weatherLon: st.weatherLon ?? "" });
  return (
    <div style={{ marginTop: 24 }}>
      <p className="pcms-section-title">Position par défaut (si aucun lieu de récolte n&apos;est choisi)</p>
      <p className="pcms-hint">Utilisée seulement quand ni lieu de récolte ni position du téléphone ne sont disponibles. Préférez les lieux de récolte ci-dessus.</p>
      <div className="pcms-form-grid">
        <Field label="Nom du lieu"><input className="pcms-input" value={f.weatherPlace} placeholder="ex. Rucher des Hauts" onChange={(e) => setF({ ...f, weatherPlace: e.target.value })} /></Field>
        <Field label="Latitude"><input className="pcms-input" inputMode="decimal" value={f.weatherLat} placeholder="ex. -21.11" onChange={(e) => setF({ ...f, weatherLat: e.target.value })} /></Field>
        <Field label="Longitude"><input className="pcms-input" inputMode="decimal" value={f.weatherLon} placeholder="ex. 55.53" onChange={(e) => setF({ ...f, weatherLon: e.target.value })} /></Field>
      </div>
      <button type="button" className="pcms-btn" onClick={() => run("updateSettings", f, "Position du rucher enregistrée.")}>Enregistrer la position</button>
    </div>
  );
}

function ValiditySetting({ months, run }) {
  const [m, setM] = useState(String(months));
  return (
    <div style={{ marginBottom: 18 }}>
      <Field label="Durée d'accès à compter de la première connexion (mois)"><input className="pcms-input" inputMode="numeric" value={m} onChange={(e) => setM(e.target.value.replace(/\D/g, ""))} style={{ maxWidth: 120 }} /></Field>
      <p className="pcms-hint">6 mois par défaut. S&apos;applique aux PROCHAINES premières connexions : un client déjà connecté garde la durée en vigueur lors de sa première connexion (jamais rétroactif). Les connexions suivantes ne prolongent jamais la durée.</p>
      <button type="button" className="pcms-btn" onClick={() => run("updateSettings", { codeValidityMonths: Number(m) }, "Durée de validité enregistrée.")}>Enregistrer la durée</button>
    </div>
  );
}

// V5.1 §28 : double vérification e-mail + SMS — désactivée par défaut ; activable seulement avec un
// fournisseur de SMS opérationnel et la phrase confirmant que la réception réelle a été validée.
function DoubleVerifySetting({ st, smsOk, run }) {
  const [phrase, setPhrase] = useState("");
  const [pre, setPre] = useState("");
  return (
    <div style={{ marginBottom: 18 }}>
      <p>Statut : <b>{st.clientOtp ? "ACTIVE — le code gravé seul n'ouvre plus l'espace client" : "désactivée — ancien parcours (accès donné par l'administration)"}</b></p>
      <p className="pcms-hint">Fournisseur de SMS : {smsOk ? "opérationnel" : "aucun fournisseur opérationnel (choix et autorisation du propriétaire requis)"}. Première activation : code gravé, e-mail, téléphone, code e-mail (XXX-123-E1) et code SMS (6 chiffres), puis « Activer mon espace client ». Connexions suivantes : code e-mail seul.</p>
      {!st.clientOtp ? (
        <>
          <Field label="Saisissez « réception des e-mails et des sms validée »"><input className="pcms-input" value={phrase} onChange={(e) => setPhrase(e.target.value)} /></Field>
          <button type="button" className="pcms-btn pcms-btn-primary" disabled={!smsOk} onClick={() => run("updateSettings", { clientOtp: true, confirmation: phrase }, "Double vérification activée.")}>Activer la double vérification</button>
        </>
      ) : (
        <button type="button" className="pcms-btn" onClick={() => window.confirm("Désactiver la double vérification ? L'ancien parcours reprend.") && run("updateSettings", { clientOtp: false }, "Double vérification désactivée.")}>Désactiver</button>
      )}
      <p style={{ marginTop: 14 }}>Association préalable : <b>{st.clientPreassociation !== false ? "exigée" : "non exigée"}</b></p>
      <p className="pcms-hint">Le code gravé est prévisible : la double vérification prouve la maîtrise d&apos;une adresse et d&apos;un numéro, pas la possession du coffret. Exigée, l&apos;association préalable n&apos;autorise l&apos;activation que si l&apos;e-mail ou le téléphone du client a été enregistré sur le code (bouton « Modifier » de la liste des codes) ; un contact enregistré ne peut pas être remplacé par le client.</p>
      {st.clientPreassociation !== false ? (
        <>
          <Field label="Saisissez « attribution sans contact préalable acceptée »"><input className="pcms-input" value={pre} onChange={(e) => setPre(e.target.value)} /></Field>
          <button type="button" className="pcms-btn" onClick={() => run("updateSettings", { clientPreassociation: false, confirmation: pre }, "Association préalable non exigée.")}>Ne plus exiger l&apos;association préalable</button>
        </>
      ) : (
        <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => run("updateSettings", { clientPreassociation: true }, "Association préalable exigée.")}>Exiger l&apos;association préalable</button>
      )}
    </div>
  );
}

function Settings({ snap, run, dataset }) {
  const st = snap.settings;
  const [tpl, setTpl] = useState(st.referenceTemplate);
  const [phrase, setPhrase] = useState("");
  const [fmt, setFmt] = useState(st.clientCodeFormat);
  return (
    <section className="pcms-panel" style={serif}>
      <p className="pcms-panel-title">Paramètres</p>
      <p className="pcms-section-title">Validité des codes clients</p>
      <ValiditySetting months={st.codeValidityMonths || 6} run={run} />
      <p className="pcms-section-title">Accès client : double vérification e-mail + SMS</p>
      <DoubleVerifySetting st={st} smsOk={Boolean(snap.smsReady)} run={run} />
      <p className="pcms-section-title">Format de la référence commerciale</p>
      <Field label="Gabarit"><input className="pcms-input" value={tpl} onChange={(e) => setTpl(e.target.value)} disabled={st.referenceFormatValidated} /></Field>
      <p className="pcms-hint">Format officiel validé par Dimitri (06/12/2026) : <b>001-049/312</b> = gabarit {"{NUM_RECOLTE:3}-{FIN_SERIE:3}/{TOTAL_RECOLTE:3}"} (n° de la pièce dans la récolte – dernier n° de la plage de la variété / total de la récolte). Autres jetons : {"{ANNEE} {RECOLTE:2} {VARIETE} {NUM:3} {TOTAL_VARIETE:3} {DEBUT_SERIE:3}"}. Les codes déjà générés ne changent jamais.</p>
      {tpl !== "{NUM_RECOLTE:3}-{FIN_SERIE:3}/{TOTAL_RECOLTE:3}" && !st.referenceFormatValidated && <button type="button" className="pcms-btn" onClick={() => setTpl("{NUM_RECOLTE:3}-{FIN_SERIE:3}/{TOTAL_RECOLTE:3}")}>Revenir au format officiel 001-049/312</button>}
      <button type="button" className="pcms-btn" disabled={st.referenceFormatValidated} onClick={() => run("updateSettings", { referenceTemplate: tpl }, "Gabarit enregistré.")}>Enregistrer le gabarit</button>
      <p style={{ marginTop: 16 }}>Statut : {st.referenceFormatValidated ? "VALIDÉ — séries définitives autorisées" : "non validé — séries provisoires uniquement"}</p>
      {!st.referenceFormatValidated ? (
        <>
          <Field label="Saisissez « format valide par Abdel »"><input className="pcms-input" value={phrase} onChange={(e) => setPhrase(e.target.value)} /></Field>
          <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => run("updateSettings", { referenceFormatValidated: true, confirmation: phrase }, "Format validé.")}>Valider le format</button>
        </>
      ) : (
        <button type="button" className="pcms-btn" onClick={() => run("updateSettings", { referenceFormatValidated: false }, "Format dévalidé.")}>Dévalider</button>
      )}
      <p className="pcms-section-title" style={{ marginTop: 24 }}>Code client (proposition, décision 4 en attente)</p>
      <div className="pcms-form-grid">
        <Field label="Préfixe"><input className="pcms-input" value={fmt.prefix} onChange={(e) => setFmt({ ...fmt, prefix: e.target.value })} /></Field>
        <Field label="Groupes"><input className="pcms-input" value={fmt.groups} onChange={(e) => setFmt({ ...fmt, groups: e.target.value })} /></Field>
        <Field label="Caractères par groupe"><input className="pcms-input" value={fmt.groupSize} onChange={(e) => setFmt({ ...fmt, groupSize: e.target.value })} /></Field>
      </div>
      <p className="pcms-hint">Entropie : {Math.floor(Number(fmt.groups) * Number(fmt.groupSize) * 5)} bits (alphabet de 32 caractères). Les codes sont stockés sous forme d&apos;empreinte et ne peuvent plus être réaffichés après génération.</p>
      <button type="button" className="pcms-btn" onClick={() => run("updateSettings", { clientCodeFormat: fmt }, "Format du code client enregistré.")}>Enregistrer</button>
      <p className="pcms-section-title" style={{ marginTop: 24 }}>PDF côté client (décision 8)</p>
      <label className="pcms-checkbox-label"><input type="checkbox" checked={st.allowDownload} onChange={(e) => run("updateSettings", { allowDownload: e.target.checked })} /> Autoriser le téléchargement (sinon consultation seule)</label>
      <p className="pcms-hint" style={{ marginTop: 16 }}>Lieux de récolte et position par défaut : onglet « 1. Données terrestres », partie B. Données géologiques des récoltes.</p>
      {dataset === "demo" && <p className="pcms-hint" style={{ marginTop: 16 }}>Espace démo : réinitialisation possible via « Historique » après validation du mot de passe (action protégée).</p>}
    </section>
  );
}
