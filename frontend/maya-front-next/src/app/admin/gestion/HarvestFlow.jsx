"use client";
// Parcours simplifié du module Gestion (08/12/2026, référentiel V2) — design
// des sections numérotées de maya_contact.jpg (styles pcms-* du formulaire produit).
//
//   Tableau des récoltes -> 1. Récolte -> 2. Variétés de miel (répartition des
//   bocaux) -> 3. Carte GPSGM (une seule carte) + météo de la récolte saisie à
//   la main -> 4. Fiches de miel (GÉNÉRER LA/LES FICHE(S)) -> 5. Codes clients
//   (GÉNÉRER LES CODES, allumé après les fiches) -> 6. Envoi vers l'espace client.
//
// Aucune API météo ni relief n'est requise : tout est saisi par le propriétaire.
// Les composants déjà validés (fiche rucher, images, codes, lecture des
// rapports Eurofins) sont reçus de GestionModule via `ui` et réutilisés tels quels.
import { useEffect, useMemo, useRef, useState } from "react";
import { ordinalFr } from "@/lib/gestion/calc.mjs";
import { TRANSLATED_LANGS } from "@/lib/gestion/i18n.mjs";
import { SECTORS } from "@/lib/gestion/apiary.mjs";
import { DeleteButton, DeleteAllButton, DeleteSelectionButton, SelectionBar, RowCheck, useSelection } from "./Deletion";
import { ModeBar, ModeFieldset, useEditMode } from "./EditMode";
import { FilePicker } from "./Uploads";
import { parseGpsQuery, searchSites, inReunion } from "./gpsgmPoint.mjs";
import { HarvestHives } from "./HiveTools";

const COMPLEMENT_TYPES = [["rapport-complementaire", "Rapport complémentaire"], ["analyse-pollinique", "Analyse pollinique"], ["certificat", "Certificat"], ["fiche-technique", "Fiche technique"], ["autre", "Autre document"]];
const DOC_TYPE_LABEL = Object.fromEntries([["analyse-eurofins", "Analyse principale Eurofins"], ...COMPLEMENT_TYPES]);

const officialCode = (start, end, total) => { const w = Math.max(3, String(Math.max(total || 0, end || 0)).length); const pad = (n) => String(Math.max(0, n || 0)).padStart(w, "0"); return `${pad(start)}-${pad(end)}/${pad(total)}`; };
const blank = (v) => (v === null || v === undefined ? "" : String(v));
const onlyDigits = (v) => String(v).replace(/\D/g, "");
const emptyVariety = () => ({ name: "", scientificName: "", botanicalOrigin: "", quantity: "", unitWeightG: "", siteId: "", info: "" });
const TERRAIN_KINDS = { plat: "Terrain plat", vallonne: "Terrain vallonné", montagneux: "Terrain montagneux", pentu: "Pente", escarpe: "Terrain escarpé" };
const EXPOSURES = { N: "Nord", NE: "Nord-est", E: "Est", SE: "Sud-est", S: "Sud", SO: "Sud-ouest", O: "Ouest", NO: "Nord-ouest" };
export const CONDITIONS = ["Ensoleillé", "Ciel dégagé", "Partiellement nuageux", "Nuageux", "Couvert", "Brouillard", "Bruine", "Averses", "Pluie faible", "Pluie", "Pluie forte", "Orage"];
export const SEASONS = ["Saison sèche (hiver austral)", "Saison des pluies (été austral)", "Intersaison"];

// ── Carte GPSGM — une seule carte (Google Maps, calque météo Windy superposé) ──
const TILE = 256;
const MIN_Z = 3, MAX_Z = 18, WINDY_MAX_Z = 11;
const REUNION = { lat: -21.115, lon: 55.536 };
function project(lat, lon, z) {
  const s = TILE * 2 ** z;
  const sin = Math.min(Math.max(Math.sin((lat * Math.PI) / 180), -0.9999), 0.9999);
  return { x: ((lon + 180) / 360) * s, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * s };
}
function unproject(x, y, z) {
  const s = TILE * 2 ** z;
  const n = Math.PI - (2 * Math.PI * y) / s;
  return { lat: (180 / Math.PI) * Math.atan(Math.sinh(n)), lon: (x / s) * 360 - 180 };
}
const r6 = (n) => Math.round(n * 1e6) / 1e6;
const googleSrc = (c, z, layer) => `https://maps.google.com/maps?ll=${r6(c.lat)},${r6(c.lon)}&z=${z}&t=${layer}&output=embed`;
const windySrc = (c, z) => `https://embed.windy.com/embed.html?${new URLSearchParams({ type: "map", location: "coordinates", metricRain: "mm", metricTemp: "°C", metricWind: "km/h", zoom: String(z), overlay: "wind", product: "ecmwf", level: "surface", lat: String(r6(c.lat)), lon: String(r6(c.lon)) })}`;

export function GpsgmMap({ sites, selectedId, draft, onPick, onSelect, hives = [], focus = null }) {
  const box = useRef(null);
  const drag = useRef(null);
  const wheelAt = useRef(0);
  const [center, setCenter] = useState(REUNION);
  const [zoom, setZoom] = useState(10);
  const [layer, setLayer] = useState("k");
  const [windy, setWindy] = useState(0);
  const [capture, setCapture] = useState(true);
  const [nonce, setNonce] = useState(0);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = box.current; if (!el) return undefined;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el); setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  const viewKey = `${center.lat},${center.lon},${zoom}`;
  const [offKey, setOffKey] = useState(viewKey);
  if (offKey !== viewKey) { setOffKey(viewKey); setOff({ x: 0, y: 0 }); }
  // Recentre sur le point choisi dans la liste.
  const sel = sites.find((s) => s.id === selectedId);
  const [seenSel, setSeenSel] = useState(selectedId);
  if (seenSel !== selectedId) { setSeenSel(selectedId); if (sel) { setCenter({ lat: sel.lat, lon: sel.lon }); setZoom((z) => Math.max(z, 14)); } }
  // V9.1-04 : recentrage demandé de l'extérieur (point capté sur place, « Voir sur la carte » d'une ruche).
  const focusKey = focus && Number.isFinite(focus.lat) ? `${focus.lat},${focus.lon},${focus.n || 0}` : "";
  const [seenFocus, setSeenFocus] = useState(focusKey);
  if (seenFocus !== focusKey) { setSeenFocus(focusKey); if (focusKey) { setCenter({ lat: focus.lat, lon: focus.lon }); setZoom((z) => Math.max(z, focus.zoom || 18)); setCapture(true); } }
  const c = project(center.lat, center.lon, zoom);
  const toPx = (p) => { const q = project(p.lat, p.lon, zoom); return { x: q.x - c.x + size.w / 2 + off.x, y: q.y - c.y + size.h / 2 + off.y }; };
  const zoomBy = (d) => setZoom((z) => Math.min(MAX_Z, Math.max(MIN_Z, z + d)));
  // V5 — interactions de la carte (couche de captage) :
  //  - molette : écouteur natif NON passif + preventDefault → seule la carte zoome, la page ne défile pas ;
  //    hors de la carte, le défilement normal reprend (aucun écouteur global) ;
  //  - un doigt / souris : glisser déplace la carte, toucher ou cliquer place un point ;
  //  - deux doigts : pincer pour zoomer (touch-action:none sur la couche seulement) ;
  //  - clavier : flèches = déplacer, + / − = zoomer, Entrée = placer un point au centre.
  // Les iframes Google et Windy ne sont jamais pilotées de l'intérieur (impossible entre domaines) :
  // la couche transparente reçoit les gestes et recalcule centre et zoom des deux calques.
  const pointers = useRef(new Map());
  const pinch = useRef(null);
  const layerRef = useRef(null);
  useEffect(() => {
    const el = layerRef.current; if (!el || !capture) return undefined;
    const onWheelNative = (e) => {
      e.preventDefault();
      const t = Date.now(); if (t - wheelAt.current < 250) return; wheelAt.current = t;
      setZoom((z) => Math.min(MAX_Z, Math.max(MIN_Z, z + (e.deltaY < 0 ? 1 : -1))));
    };
    el.addEventListener("wheel", onWheelNative, { passive: false });
    return () => el.removeEventListener("wheel", onWheelNative);
  }, [capture]);
  const down = (e) => {
    if (!capture) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
      drag.current = null; setOff({ x: 0, y: 0 });
      return;
    }
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
  };
  const move = (e) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const ratio = Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.dist;
      if (ratio > 1.4 || ratio < 0.7) { zoomBy(ratio > 1 ? 1 : -1); pinch.current.dist = Math.hypot(a.x - b.x, a.y - b.y) || 1; }
      return;
    }
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) > 6) d.moved = true;
    if (d.moved) setOff({ x: dx, y: dy });
  };
  const up = (e) => {
    pointers.current.delete(e.pointerId);
    if (pinch.current) { if (pointers.current.size < 2) pinch.current = null; drag.current = null; return; }
    const d = drag.current; drag.current = null; if (!d) return;
    const rect = box.current.getBoundingClientRect();
    if (d.moved) { setCenter(unproject(c.x - (e.clientX - d.x), c.y - (e.clientY - d.y), zoom)); return; }
    const p = unproject(c.x + e.clientX - rect.left - rect.width / 2, c.y + e.clientY - rect.top - rect.height / 2, zoom);
    onPick({ lat: r6(p.lat), lon: r6(p.lon) });
  };
  const STEP = 120;
  const onKey = (e) => {
    const k = e.key;
    if (k === "+" || k === "=") { e.preventDefault(); zoomBy(1); return; }
    if (k === "-" || k === "_") { e.preventDefault(); zoomBy(-1); return; }
    if (k === "Enter") { e.preventDefault(); onPick({ lat: r6(center.lat), lon: r6(center.lon) }); return; }
    const mv = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] }[k];
    if (mv) { e.preventDefault(); setCenter(unproject(c.x + mv[0], c.y + mv[1], zoom)); }
  };
  // Le repère suit les coordonnées saisies dans la fiche du point (latitude et longitude modifiables).
  const dLat = Number(String(draft?.lat ?? "").replace(",", ".")), dLon = Number(String(draft?.lon ?? "").replace(",", "."));
  const draftOk = draft && String(draft.lat ?? "") !== "" && String(draft.lon ?? "") !== "" && Number.isFinite(dLat) && Number.isFinite(dLon) && Math.abs(dLat) <= 90 && Math.abs(dLon) <= 180;
  // V5.4.34.8 — coordonnées saisies dans le formulaire : si le repère sort du cadre, la carte se recentre
  // sur lui (le zoom est conservé). Un clic sur la carte place le repère dans le cadre : pas de saut.
  const draftKey = draftOk ? `${dLat},${dLon}` : "";
  const [seenDraft, setSeenDraft] = useState(draftKey);
  if (seenDraft !== draftKey) {
    setSeenDraft(draftKey);
    if (draftKey && size.w > 0) {
      const q = toPx({ lat: dLat, lon: dLon });
      if (q.x < 12 || q.y < 12 || q.x > size.w - 12 || q.y > size.h - 12) setCenter({ lat: dLat, lon: dLon });
    }
  }
  const pins = [...sites.filter((s) => Number.isFinite(s.lat)).map((s) => (draftOk && s.id === draft.id ? { ...s, lat: dLat, lon: dLon } : s)), ...(draftOk && !draft.id ? [{ ...draft, lat: dLat, lon: dLon, id: "__new" }] : [])];
  // Synchronisation : les deux calques suivent le même centre et le même zoom, pilotés par la couche
  // de captage. En navigation libre, la carte Google se déplace seule (aucune API de synchronisation
  // gratuite) : le calque Windy est alors masqué pour ne jamais afficher deux vues décalées.
  // 11/12 — barre « Rechercher un point de récolte » : la carte se centre directement sur la région
  // cherchée (zoom 15, captage activé), prête pour le clic qui place le point. Ordre : coordonnées GPS
  // saisies (aucun appel réseau), points GPSGM enregistrés (nom, rucher, commune, lieu-dit), puis adresse.
  const [query, setQuery] = useState("");
  const [found, setFound] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState("");
  const goTo = (r) => {
    setCenter({ lat: r.lat, lon: r.lon });
    setZoom(r.kind === "point" ? 16 : 15);
    setCapture(true);
    setFound([]);
    setSearchMsg(r.kind === "point" ? `Carte centrée sur le point « ${r.label} ».` : `Carte centrée sur ${r.label}. Cliquez sur la carte pour placer le point de récolte.`);
    if (r.kind === "point" && onSelect) onSelect(r.siteId);
    requestAnimationFrame(() => { box.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); layerRef.current?.focus?.({ preventScroll: true }); });
  };
  const runSearch = async (e) => {
    e?.preventDefault();
    const text = query.trim();
    setFound([]); setSearchMsg("");
    if (!text) { setSearchMsg("Saisissez une commune, un lieu-dit, le nom d'un point GPSGM ou des coordonnées GPS (ex. -21.1386, 55.6297)."); return; }
    const gps = parseGpsQuery(text);
    if (gps && !inReunion(gps.lat, gps.lon)) { setSearchMsg(`Le point ${gps.lat}, ${gps.lon} est en dehors de l'île de La Réunion : la recherche est limitée à l'île.`); return; }
    if (gps) { goTo({ kind: "gps", lat: gps.lat, lon: gps.lon, label: `le point GPS ${gps.lat}, ${gps.lon}` }); return; }
    const local = searchSites(sites, text);
    let places = [], err = "";
    setSearching(true);
    try {
      const res = await fetch("/api/admin/gestion/terrain", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "search", q: text }) });
      const j = await res.json().catch(() => ({}));
      if (res.ok) places = (Array.isArray(j.results) ? j.results : []).filter((x) => Number.isFinite(x?.lat) && Number.isFinite(x?.lon)).map((x) => ({ kind: "lieu", lat: x.lat, lon: x.lon, label: x.label || `${x.lat}, ${x.lon}`, matched: x.matched || "" }));
      else err = j.error || "Recherche d'adresse indisponible.";
    } catch { err = "Recherche d'adresse indisponible (connexion)."; }
    finally { setSearching(false); }
    const all = [...local, ...places];
    if (!all.length) { setSearchMsg(err ? `${err} Aucun point GPSGM enregistré ne correspond à « ${text} ».` : `Aucun résultat à La Réunion pour « ${text} », ni pour ses combinaisons de mots.`); return; }
    if (all.length === 1) { goTo(all[0]); return; }
    setFound(all);
    setSearchMsg(`${all.length} résultats à La Réunion : choisissez la région récoltée.${err ? ` (${err})` : ""}`);
  };
  const windyOn = windy > 0 && zoom <= WINDY_MAX_Z && capture;
  const windyBlocked = windy > 0 && !windyOn ? (zoom > WINDY_MAX_Z ? `Calque météo indisponible au zoom ${zoom} (maximum ${WINDY_MAX_Z}) : dézoomez pour l'afficher.` : "Calque météo masqué en navigation libre.") : "";
  return (
    <div className="hf-map">
      <form className="hf-search" role="search" onSubmit={runSearch}>
        <label className="hf-search-label" htmlFor="hf-search-q">Rechercher un point de récolte</label>
        <div className="hf-search-row">
          <input id="hf-search-q" type="search" className="pcms-input" value={query} placeholder="Rechercher un point de récolte à La Réunion : ex. ruche Saint-Pierre, lieu-dit, point GPSGM ou « -21.14, 55.63 »"
            autoComplete="off" aria-describedby="hf-search-msg" onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") { setFound([]); setSearchMsg(""); } }} />
          <button type="submit" className="pcms-btn pcms-btn-primary" disabled={searching}>{searching ? "Recherche…" : "Rechercher"}</button>
        </div>
        <p id="hf-search-msg" className="pcms-hint" role="status" aria-live="polite">{searchMsg}</p>
        {found.length > 0 && (
          <ul className="hf-found" aria-label="Résultats de la recherche">
            {found.map((r, i) => (
              <li key={`${r.kind}-${r.siteId || i}`}>
                <button type="button" onClick={() => goTo(r)}>
                  <span className="hf-found-kind">{r.kind === "point" ? "Point GPSGM" : "Lieu"}</span>
                  <span className="hf-found-label">{r.label}{r.matched && r.matched.toLowerCase() !== query.trim().toLowerCase() ? <span className="hf-found-match"> — trouvé avec « {r.matched} »</span> : null}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>
      <div className="hf-map-tools">
        <span className="hf-zoom"><button type="button" className="pcms-btn gm-mini" aria-label="Dézoomer" onClick={() => zoomBy(-1)}>−</button><span>Zoom {zoom}</span><button type="button" className="pcms-btn gm-mini" aria-label="Zoomer" onClick={() => zoomBy(1)}>+</button></span>
        {[["k", "Satellite"], ["p", "Relief"], ["m", "Plan"]].map(([k, l]) => <button key={k} type="button" className={`pcms-btn gm-mini${layer === k ? " is-on" : ""}`} onClick={() => setLayer(k)}>{l}</button>)}
        <button type="button" className="pcms-btn gm-mini" onClick={() => { setCenter(REUNION); setZoom(10); }}>La Réunion</button>
        <label className="hf-windy">Calque météo (Windy) <input type="range" min={0} max={80} step={10} value={windy} aria-describedby="hf-windy-state" onChange={(e) => setWindy(Number(e.target.value))} /> <span id="hf-windy-state">{!windy ? "masqué" : windyOn ? `${windy} %` : "indisponible"}</span></label>
        <button type="button" className={`pcms-btn gm-mini${capture ? " is-on" : ""}`} onClick={() => { setCapture((v) => !v); if (!capture) setNonce((n) => n + 1); }}>{capture ? "Captage GPS activé" : "Navigation libre"}</button>
      </div>
      <p className="pcms-hint">{capture ? "Cliquez ou touchez la carte pour placer un point GPSGM ; glisser déplace la carte ; molette, pincement à deux doigts ou − / + pour zoomer (la page ne défile pas tant que le pointeur est sur la carte). Au clavier : flèches, + / −, Entrée. Cliquez un point numéroté pour le consulter." : "Navigation libre : la carte Google réagit seule (molette et clics gérés par Google, la page peut défiler). Réactivez le captage pour placer un point."}</p>
      <div ref={box} className="hf-map-box">
        <iframe key={`g|${googleSrc(center, zoom, layer)}|${nonce}`} title="Carte GPSGM — Google Maps" src={googleSrc(center, zoom, layer)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" style={{ transform: `translate(${off.x}px, ${off.y}px)` }} />
        {windyOn && <iframe key={`w|${windySrc(center, zoom)}|${nonce}`} title="Calque météo Windy" src={windySrc(center, zoom)} loading="lazy" className="hf-windy-layer" style={{ opacity: windy / 100, transform: `translate(${off.x}px, ${off.y}px)` }} />}
        {windyBlocked && <div className="hf-windy-badge" role="status">{windyBlocked}</div>}
        <div ref={layerRef} className={`gm-capmap-layer${capture ? " is-on" : ""}`} tabIndex={capture ? 0 : -1} role="application" aria-label="Carte GPSGM : flèches pour déplacer, plus et moins pour zoomer, Entrée pour placer un point au centre" onKeyDown={capture ? onKey : undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => { pointers.current.delete(e.pointerId); pinch.current = null; drag.current = null; setOff({ x: 0, y: 0 }); }}>
          {capture && size.w > 0 && pins.map((p, i) => {
            const q = toPx(p);
            if (q.x < -20 || q.y < -20 || q.x > size.w + 20 || q.y > size.h + 20) return null;
            const on = p.id === selectedId || p.id === "__new";
            return <button key={p.id} type="button" className={`hf-pin${on ? " is-active" : ""}`} style={{ left: q.x, top: q.y }} title={`${p.name || "Nouveau point"} — ${p.lat}, ${p.lon}`} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); if (p.id !== "__new") onSelect(p.id); }}>{p.id === "__new" ? "+" : i + 1}</button>;
          })}
          {capture && size.w > 0 && hives.filter((h) => Number.isFinite(h.lat)).map((h) => {
            const q = toPx(h);
            if (q.x < -20 || q.y < -20 || q.x > size.w + 20 || q.y > size.h + 20) return null;
            // Repère vert GPSR (non cliquable : un clic à cet endroit reste un captage de carte).
            return <span key={h.id} className={`hf-pin-gpsr${h.status === "retiree" ? " is-retired" : ""}`} style={{ left: q.x, top: q.y }} title={`${h.code}${h.name ? ` — ${h.name}` : ""}`} aria-hidden="true">{String(h.code).slice(-3).replace(/^0+/, "")}</span>;
          })}
        </div>
      </div>
    </div>
  );
}

// ── Fiche d'un point GPSGM : point exact (interne), point publié, relief, fiche rucher ──
// Champs de la fiche rucher déjà saisis dans le bloc GPS du point : masqués dans la fiche (pas de doublon).
export const APIARY_IN_POINT = ["displayName", "commune", "sector", "place"];
export function GpsgmPointForm({ value, onChange, ApiarySheet, Field }) {
  const v = value;
  const g = v.geo || {};
  const setG = (k, x) => onChange({ ...v, geo: { ...g, [k]: x } });
  const ap = v.apiary || {};
  const setAp = (k, x) => onChange({ ...v, apiary: { ...ap, [k]: x } });
  return (
    <div className="gm-box">
      <p className="pcms-section-title">{v.id ? `Point GPSGM « ${v.name || "sans nom"} »` : "Nouveau point GPSGM"}</p>
      <div className="pcms-form-grid">
        <Field label="Nom du lieu (interne)"><input className="pcms-input" value={v.name || ""} placeholder="ex. Rucher des Hauts" onChange={(e) => onChange({ ...v, name: e.target.value })} /></Field>
        <Field label="Latitude (exacte, interne)" required><input className="pcms-input" inputMode="decimal" dir="ltr" value={blank(v.lat)} onChange={(e) => onChange({ ...v, lat: e.target.value })} /></Field>
        <Field label="Longitude (exacte, interne)" required><input className="pcms-input" inputMode="decimal" dir="ltr" value={blank(v.lon)} onChange={(e) => onChange({ ...v, lon: e.target.value })} /></Field>
        <Field label="Altitude (m)"><input className="pcms-input" inputMode="numeric" value={blank(v.altitudeM)} onChange={(e) => onChange({ ...v, altitudeM: onlyDigits(e.target.value) })} /></Field>
        <Field label="Nom du rucher (affiché au client)"><input className="pcms-input" value={ap.displayName || ""} placeholder="ex. Rucher des Hauts" onChange={(e) => setAp("displayName", e.target.value)} /></Field>
        <Field label="Commune"><input className="pcms-input" value={ap.commune || ""} onChange={(e) => setAp("commune", e.target.value)} /></Field>
        <Field label="Secteur"><select className="pcms-select" value={ap.sector || ""} onChange={(e) => setAp("sector", e.target.value)}><option value="">—</option>{Object.entries(SECTORS).map(([k, l]) => <option key={k} value={k}>{l.fr}</option>)}</select></Field>
        <Field label="Lieu-dit"><input className="pcms-input" value={ap.place || ""} onChange={(e) => setAp("place", e.target.value)} /></Field>
      </div>
      <Field label="Informations sur le point (internes)"><textarea className="pcms-input" rows={2} value={v.note || ""} onChange={(e) => onChange({ ...v, note: e.target.value })} /></Field>
      <p className="pcms-hint">Modifier la latitude ou la longitude déplace le repère sur la carte ; le point exact reste interne.</p>
      <p className="pcms-section-title">Données géologiques — relief (remplies par le captage, modifiables)</p>
      <div className="pcms-form-grid">
        <Field label="Type de terrain"><select className="pcms-select" value={g.terrainKind || ""} onChange={(e) => setG("terrainKind", e.target.value)}><option value="">—</option>{Object.entries(TERRAIN_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Pente (%)"><input className="pcms-input" inputMode="decimal" value={blank(g.slopePct)} onChange={(e) => setG("slopePct", e.target.value)} /></Field>
        <Field label="Versant (orientation)"><select className="pcms-select" value={g.exposure || ""} onChange={(e) => setG("exposure", e.target.value)}><option value="">—</option>{Object.entries(EXPOSURES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Distance à la mer (km)"><input className="pcms-input" inputMode="decimal" value={blank(g.seaDistanceKm)} onChange={(e) => setG("seaDistanceKm", e.target.value)} /></Field>
      </div>
      <Field label="Description du relief"><textarea className="pcms-input" rows={2} value={g.reliefNotes || ""} onChange={(e) => setG("reliefNotes", e.target.value)} /></Field>
      <label className="pcms-checkbox-label" style={{ margin: "10px 0" }}><input type="checkbox" checked={Boolean(g.unesco)} onChange={(e) => setG("unesco", e.target.checked)} />Lieu situé dans le bien inscrit au patrimoine mondial de l&apos;UNESCO (à confirmer par le propriétaire)</label>
      <p className="pcms-section-title">Relief, forêt et environnement, chemins et accès (fiche rucher complète)</p>
      <ApiarySheet value={v.apiary} onChange={(apiary) => onChange({ ...v, apiary })} omit={APIARY_IN_POINT} />
      <p className="pcms-section-title">Point montré au client (bouton « Lieu de récolte »)</p>
      <div className="pcms-form-grid">
        <Field label="Publication du point"><select className="pcms-select" value={g.publish || "approx"} onChange={(e) => onChange({ ...v, geo: { ...g, publish: e.target.value, publishExactConfirmed: false } })}>
          <option value="approx">Point approché (environ 1 km) — recommandé</option>
          <option value="exact">Point GPS exact (validation requise)</option>
          <option value="none">Aucun point montré au client</option>
        </select></Field>
      </div>
      {g.publish === "exact" && <label className="pcms-checkbox-label" style={{ margin: "0 0 10px" }}><input type="checkbox" checked={Boolean(g.publishExactConfirmed)} onChange={(e) => setG("publishExactConfirmed", e.target.checked)} />Je valide la publication du point GPS exact de ce rucher aux clients détenteurs d&apos;un code.</label>}
      <p className="pcms-hint">Le filtrage est fait par le serveur : sans validation, seul le point approché est transmis au navigateur du client. L&apos;adresse, l&apos;accès motorisé et les notes internes ne sont jamais transmis.</p>
      {/* V5 : « Enregistrer le point GPSGM » et « Fermer » sont rendus directement sous la carte (TerrainTab). */}
    </div>
  );
}

// ── Formulaire de récolte (sections 1 à 3) ──
function formOf(h, snap) {
  if (h?.form) return { ...h.form, varieties: h.form.varieties?.length ? h.form.varieties : [emptyVariety()], weather: h.form.weather || {}, weatherObs: h.form.weatherObs || {} };
  const y = h && snap.years.find((x) => x.id === h.yearId);
  if (h) {
    const ls = snap.lines.filter((l) => l.harvestId === h.id);
    return {
      year: String(y?.year || ""), number: String(h.number), total: String(ls.reduce((n, l) => n + l.quantity, 0) || ""), date: blank(h.date).slice(0, 10), period: blank(h.period),
      unitWeightG: String(ls[0]?.unitWeightG || 50), rawHoneyKg: blank(h.production?.rawHoneyKg), hivesVisited: blank(h.production?.hivesVisited), hivesProductive: blank(h.production?.hivesProductive),
      observations: blank(h.observations), siteId: blank(h.siteId),
      varieties: ls.length ? ls.map((l) => { const v = snap.varieties.find((x) => x.id === l.varietyId); const f = (snap.fiches || []).find((x) => x.harvestId === h.id && x.varietyId === l.varietyId); return { name: v?.name || "", scientificName: v?.scientificName || "", botanicalOrigin: v?.botanicalOrigin || "", quantity: String(l.quantity), unitWeightG: String(l.unitWeightG || ""), siteId: f?.siteId || "", info: "" }; }) : [emptyVariety()],
      weather: h.gpsgmWeather ? Object.fromEntries(Object.entries(h.gpsgmWeather).map(([k, w]) => [k, Object.fromEntries(Object.entries(w).map(([a, b]) => [a, blank(b)]))])) : {},
    };
  }
  return { year: String(new Date().getFullYear()), number: "", total: "", date: "", period: "", unitWeightG: "50", rawHoneyKg: "", hivesVisited: "", hivesProductive: "", observations: "", siteId: "", varieties: [emptyVariety()], weather: {}, weatherObs: {} };
}

// ── Fiche générée (section 4) ──
export function ficheState(f, snap, docs) {
  const v = snap.varieties.find((x) => x.id === f.varietyId);
  if (f.published) return { key: "publiee", label: "Publiée", color: "#a8d8a8" };
  const missing = [!v?.scientificName && "nom scientifique", !(v?.images || []).length && "images", !docs.length && "PDF Eurofins"].filter(Boolean);
  if (f.unpublishedAt) return { key: "depubliee", label: "Dépubliée", color: "#e0a080", missing };
  if (missing.length) return { key: "a-completer", label: "À compléter", color: "#f4c77c", missing };
  return { key: "generee", label: "Générée", color: "#d9a35f", missing };
}
export function docsOfFiche(snap, f) {
  return snap.documents.filter((d) => d.status !== "archive" && d.links.some((l) => (l.scopeType === "line" && l.scopeId === f.lineId) || (l.scopeType === "harvest" && l.scopeId === f.harvestId && l.varietyId === f.varietyId)));
}

function FicheCard({ f, snap, dataset, run, reload, setError, selected, onSelect, ui }) {
  const { Field, VarietyImages, ReportResults } = ui;
  const v = snap.varieties.find((x) => x.id === f.varietyId);
  const l = snap.lines.find((x) => x.id === f.lineId);
  const h = snap.harvests.find((x) => x.id === f.harvestId);
  const site = (snap.harvestSites || []).find((x) => x.id === f.siteId);
  const docs = docsOfFiche(snap, f);
  const st = ficheState(f, snap, docs);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resultsOf, setResultsOf] = useState(null);
  const d0 = f.details || {};
  const initialEd = () => ({ collection: blank(d0.collection), essence: blank(d0.essence), boxEssence: blank(d0.boxEssence), origin: blank(d0.origin), vintage: blank(d0.vintage), description: blank(d0.description), characteristics: blank(d0.characteristics), botanical: blank(d0.botanical), extra: blank(d0.extra), scientificName: blank(v?.scientificName), botanicalOrigin: blank(v?.botanicalOrigin), siteId: blank(f.siteId) });
  const [ed, setEd] = useState(initialEd);
  // V5 : la fiche s'ouvre en consultation (valeurs enregistrées, fond noir) ; « Modifier » passe en édition.
  const ficheMode = useEditMode(false);
  const ficheDirty = JSON.stringify(ed) !== JSON.stringify(initialEd());
  const bind = (k) => ({ className: "pcms-input", value: ed[k], onChange: (e) => setEd({ ...ed, [k]: e.target.value }) });
  const save = async () => {
    setBusy(true);
    // Textes de présentation traduits automatiquement (5 langues), comme les variétés.
    const tr = JSON.parse(JSON.stringify(d0.translations || {}));
    let failed = 0;
    for (const k of ["description", "characteristics", "extra"]) {
      const fr = ed[k].trim();
      if (fr === blank(d0[k]).trim() && TRANSLATED_LANGS.every((lg) => !fr || tr[lg]?.[k])) continue;
      for (const lg of TRANSLATED_LANGS) {
        tr[lg] = tr[lg] || {};
        if (!fr) { tr[lg][k] = ""; continue; }
        try {
          const res = await fetch("/api/admin/gestion/traduire", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: fr, targetLang: lg }) });
          const d = await res.json().catch(() => ({}));
          if (res.ok && d.translatedText) tr[lg][k] = d.translatedText; else { tr[lg][k] = ""; failed++; }
        } catch { tr[lg][k] = ""; failed++; }
      }
    }
    const { scientificName, botanicalOrigin, siteId, ...details } = ed;
    const r = await run("updateFiche", { id: f.id, siteId, scientificName, botanicalOrigin, details: { ...details, translations: tr } }, failed ? "Fiche enregistrée. Les traductions se saisissent dans « 5. Traductions des fiches » (traduction humaine, sans logiciel)." : "Fiche enregistrée ; textes couverts par le dictionnaire métier.");
    setBusy(false);
    if (r) ficheMode.view();
  };
  // V5 §17 : documents complémentaires — plusieurs PDF typés, envoyés un par un, jamais en remplacement.
  const [extra, setExtra] = useState([]);
  const [extraType, setExtraType] = useState("rapport-complementaire");
  const uploadExtra = async () => {
    if (!extra.length) return;
    setBusy(true);
    let okN = 0;
    for (const file of extra) {
      try {
        const fd = new FormData(); fd.append("file", file); fd.append("dataset", dataset);
        fd.append("meta", JSON.stringify({ title: `${DOC_TYPE_LABEL[extraType]} — ${file.name.replace(/\.pdf$/i, "")}`.slice(0, 190), laboratory: "Eurofins", docType: extraType }));
        const res = await fetch("/api/admin/gestion/documents", { method: "POST", body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) { setError(`${file.name} : ${data.error || "import impossible"}`); break; }
        await run("linkDocument", { documentId: data.document.id, scopeType: "line", scopeId: f.lineId });
        okN++;
      } catch { setError(`${file.name} : import impossible (réseau).`); break; }
    }
    setBusy(false);
    setExtra((list) => list.slice(okN));
    await reload();
  };
  const uploadPdf = async (file, replaceId) => {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData(); fd.append("file", file); fd.append("dataset", dataset);
      if (replaceId) fd.append("replaceId", replaceId);
      else fd.append("meta", JSON.stringify({ title: `Analyse Eurofins — ${v?.name || ""} ${snap.years.find((y) => y.id === h?.yearId)?.year || ""} R${h?.number || ""}`.trim(), laboratory: "Eurofins", docType: "analyse-eurofins" }));
      const res = await fetch("/api/admin/gestion/documents", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error || "Import du PDF impossible."); setBusy(false); return; }
      if (!replaceId && data.document?.id) await run("linkDocument", { documentId: data.document.id, scopeType: "line", scopeId: f.lineId }, "PDF Eurofins importé et associé à cette fiche.");
      else await reload();
    } catch { setError("Import du PDF impossible (réseau)."); }
    setBusy(false);
  };
  return (
    <div className={`hf-fiche${selected ? " is-selected" : ""}`}>
      <div className="hf-fiche-head">
        <label className="pcms-checkbox-label"><input type="checkbox" checked={selected} onChange={(e) => onSelect(e.target.checked)} /><span className="gm-sw" style={{ background: v?.color }} /><b className="hf-fiche-name">{v?.name}</b></label>
        <span className="pcms-badge" style={{ color: st.color, borderColor: st.color }}>{st.label}</span>
      </div>
      <p className="hf-sci">{v?.scientificName || <span className="pcms-error" style={{ fontStyle: "normal" }}>nom scientifique à saisir par le propriétaire</span>}</p>
      <div className="hf-facts">
        <span><b>Bocaux</b> {l?.quantity ?? "—"} / {snap.lines.filter((x) => x.harvestId === f.harvestId).reduce((n, x) => n + x.quantity, 0)}</span>
        <span><b>Poids</b> {l?.unitWeightG ? `${l.unitWeightG} g` : "—"}</span>
        <span><b>Point GPSGM</b> {site ? site.name : "—"}</span>
        <span><b>Analyse</b> {docs.length ? docs.map((d) => d.title).join(", ") : "aucune"}</span>
      </div>
      {st.missing?.length > 0 && <p className="pcms-hint">À compléter : {st.missing.join(", ")}.</p>}
      <div className="pcms-actions">
        <button type="button" className="pcms-btn gm-mini" onClick={() => { if (open && ficheDirty && !window.confirm("Fermer la fiche sans enregistrer les modifications ?")) return; if (open) { setEd(initialEd()); ficheMode.view(); } setOpen(!open); }}>{open ? "Fermer" : "Consulter / modifier"}</button>
        <a className="pcms-btn gm-mini" href={`/client/informations-gestion?apercu=1#fiche-${f.id}`} target="_blank" rel="noopener noreferrer">Prévisualiser (rendu client)</a>
        {ui.del && <DeleteButton kind="fiche" id={f.id} ctx={ui.del} />}
      </div>
      {open && (
        <div style={{ marginTop: 14 }}>
          <ModeFieldset mode={ficheMode.mode}>
          <p className="pcms-section-title">Identification</p>
          <div className="pcms-form-grid">
            <Field label="Nom scientifique (saisi ou validé par le propriétaire)"><input {...bind("scientificName")} style={{ fontStyle: "italic" }} /></Field>
            <Field label="Origine botanique"><input {...bind("botanicalOrigin")} /></Field>
            <Field label="Collection"><input {...bind("collection")} /></Field>
            <Field label="Essence de miel"><input {...bind("essence")} /></Field>
            <Field label="Essence du coffret"><input {...bind("boxEssence")} /></Field>
            <Field label="Origine"><input {...bind("origin")} /></Field>
            <Field label="Millésime"><input {...bind("vintage")} placeholder={String(snap.years.find((y) => y.id === h?.yearId)?.year || "")} /></Field>
            <Field label="Point GPSGM du lieu de récolte"><select className="pcms-select" value={ed.siteId} onChange={(e) => setEd({ ...ed, siteId: e.target.value })}><option value="">— point de la récolte —</option>{(snap.harvestSites || []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
          </div>
          <p className="pcms-section-title">Présentation (traduite automatiquement)</p>
          <Field label="Description du miel"><textarea {...bind("description")} rows={3} placeholder={v?.description || ""} /></Field>
          <Field label="Caractéristiques"><textarea {...bind("characteristics")} rows={2} /></Field>
          <Field label="Informations botaniques"><textarea {...bind("botanical")} rows={2} /></Field>
          <Field label="Informations complémentaires"><textarea {...bind("extra")} rows={2} /></Field>
          </ModeFieldset>
          <ModeBar mode={ficheMode.mode} busy={busy} dirty={ficheDirty} onEdit={ficheMode.edit} editLabel="Modifier la fiche" onSave={save} saveLabel="Enregistrer la fiche"
            onCancel={() => { if (ficheDirty && !window.confirm("Annuler les modifications non enregistrées de la fiche ?")) return; setEd(initialEd()); ficheMode.view(); }}
            deleteSlot={ui.del ? <DeleteButton kind="fiche" id={f.id} ctx={ui.del} /> : null} />
          <p className="pcms-section-title" style={{ marginTop: 18 }}>Images illustratrices (galerie du miel)</p>
          {v && <VarietyImages dataset={dataset} v={v} run={run} onChanged={reload} setError={setError} />}
          <p className="pcms-section-title" style={{ marginTop: 18 }}>Analyse Eurofins (une par miel et par récolte)</p>
          {docs.map((d) => (
            <div key={d.id} className="hf-doc">
              <span><span className="gm-doctype">{DOC_TYPE_LABEL[d.docType] || "Document"}</span> {d.title} <span className="pcms-hint">v{d.version}{d.resultsValidated ? ` · ${(d.results || []).length} résultat(s) validé(s)` : " · résultats à vérifier"}</span></span>
              <span className="pcms-actions" style={{ marginTop: 0 }}>
                <a className="pcms-btn gm-mini" href={`/api/admin/gestion/file?dataset=${dataset}&id=${d.id}`} target="_blank" rel="noreferrer">Consulter le PDF</a>
                <button type="button" className="pcms-btn gm-mini" onClick={() => setResultsOf(resultsOf === d.id ? null : d.id)}>{d.resultsValidated ? "Résultats" : "Lire et valider les résultats"}</button>
                <label className="pcms-btn gm-mini" style={{ cursor: "pointer" }}>Remplacer le PDF<input type="file" accept="application/pdf" style={{ display: "none" }} onChange={(e) => { const file = e.target.files[0]; e.target.value = ""; if (file && window.confirm(`Remplacer « ${d.title} » ? L'ancienne version est conservée.`)) uploadPdf(file, d.id); }} /></label>
              </span>
              {resultsOf === d.id && <ReportResults key={d.id} doc={d} run={run} onClose={() => setResultsOf(null)} />}
            </div>
          ))}
          {!docs.some((d) => d.docType === "analyse-eurofins") && <label className="pcms-btn" style={{ cursor: "pointer", display: "inline-block" }}>{busy ? "Import…" : "Importer le PDF Eurofins de ce miel"}<input type="file" accept="application/pdf" style={{ display: "none" }} disabled={busy} onChange={(e) => { const file = e.target.files[0]; e.target.value = ""; uploadPdf(file); }} /></label>}
          <p className="pcms-section-title" style={{ marginTop: 18 }}>Documents complémentaires (plusieurs PDF)</p>
          <div className="pcms-form-grid">
            <Field label="Type des documents à ajouter"><select className="pcms-select" value={extraType} onChange={(e) => setExtraType(e.target.value)}>{COMPLEMENT_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          </div>
          <FilePicker files={extra} onChange={setExtra} disabled={busy} accept="application/pdf,.pdf" maxTotal={50 * 1024 * 1024} label="Choisir des PDF" hint="Chaque PDF devient un document distinct associé à cette fiche ; aucun document existant n'est remplacé. Le serveur vérifie qu'il s'agit bien de PDF." />
          {extra.length > 0 && <button type="button" className="pcms-btn pcms-btn-primary gm-mini" disabled={busy || extra.reduce((n, x) => n + x.size, 0) > 50 * 1024 * 1024} onClick={uploadExtra}>{busy ? "Envoi…" : `Envoyer ${extra.length} document${extra.length > 1 ? "s" : ""}`}</button>}
        </div>
      )}
    </div>
  );
}

// ── Champ numérique libre (V4) ──
// Cause du bogue « 1 → 4 donne 14 » : l'ancien champ type="number" était lié à
// varieties.length et la saisie vide était aussitôt remplacée par 1
// (Number("") || 1) : effacer « 1 » laissait « 1 », taper 4 donnait « 14 ».
// Ici la saisie est un brouillon texte, libre et temporairement vide ; elle
// n'est appliquée qu'à la sortie du champ (ou Entrée), bornée et confirmée.
function CountField({ value, onCommit, min = 1, max = 60, label }) {
  const [draft, setDraft] = useState(String(value));
  const [seen, setSeen] = useState(value);
  if (seen !== value) { setSeen(value); setDraft(String(value)); }
  const commit = () => {
    const n = parseInt(draft, 10);
    if (!Number.isFinite(n) || n < min) { setDraft(String(value)); return; }
    const k = Math.min(max, n);
    if (k === value) { setDraft(String(k)); return; }
    if (onCommit(k) === false) setDraft(String(value));
  };
  return <input className="pcms-input" inputMode="numeric" aria-label={label} value={draft} placeholder={`${min} à ${max}`} onChange={(e) => setDraft(onlyDigits(e.target.value).slice(0, String(max).length))} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } }} />;
}
const rowHasData = (r) => Object.values(r).some((x) => String(x || "").trim());

// ── Éditeur d'une récolte ──
function HarvestEditor({ harvest, snap, dataset, run, reload, setError, setNotice, onClose, ui }) {
  const { Field, HarvestGenerator, onCodes, onView } = ui;
  const [form, setForm] = useState(() => formOf(harvest, snap));
  const [harvestId, setHarvestId] = useState(harvest?.id || null);
  const [sel, setSel] = useState([]);
  // V5 : récolte existante = consultation (sections 1 et 2 en lecture seule, fond noir) ; « Modifier » ouvre l'édition.
  const hMode = useEditMode(!harvestId);
  const [formBase, setFormBase] = useState(() => JSON.stringify(formOf(harvest, snap)));
  const formDirty = JSON.stringify(form) !== formBase;
  const sites = snap.harvestSites || [];
  const set = (k, x) => setForm((o) => ({ ...o, [k]: x }));
  const setRow = (i, patch) => setForm((o) => ({ ...o, varieties: o.varieties.map((r, j) => {
    if (j !== i) return r;
    const next = { ...r, ...patch };
    if (patch.name !== undefined && !r.scientificName) next.scientificName = snap.varieties.find((v) => v.name.toLowerCase() === patch.name.trim().toLowerCase())?.scientificName || "";
    return next;
  }) }));
  const setCount = (k) => {
    const lost = form.varieties.slice(k).filter(rowHasData);
    if (lost.length && !window.confirm(`Passer à ${k} variété${k > 1 ? "s" : ""} retire ${lost.length} variété(s) déjà renseignée(s) : ${lost.map((r) => r.name || "sans nom").join(", ")}. Continuer ?`)) return false;
    setForm((o) => ({ ...o, varieties: Array.from({ length: k }, (_, i) => o.varieties[i] || emptyVariety()) }));
    return true;
  };
  const total = Number(form.total) || 0;
  const assigned = form.varieties.reduce((n, r) => n + (Number(r.quantity) || 0), 0);
  const rest = total - assigned;
  const balanced = total > 0 && rest === 0;
  const named = form.varieties.every((r) => r.name.trim() && Number(r.quantity) > 0);
  const canGenerate = Number(form.year) >= 2000 && Number(form.number) >= 1 && balanced && named;
  const h = snap.harvests.find((x) => x.id === harvestId);
  const fiches = (snap.fiches || []).filter((f) => f.harvestId === harvestId);
  const series = snap.series.filter((s) => s.harvestId === harvestId && s.status !== "remplacee");
  const definitive = series.some((s) => s.status !== "provisoire");
  const usedSites = [...new Set([form.siteId, ...form.varieties.map((r) => r.siteId)].filter(Boolean))].map((id) => sites.find((s) => s.id === id)).filter(Boolean);
  const label = `${form.year || "…"} · ${form.number ? `${ordinalFr(Number(form.number))} récolte` : "ordre à préciser"}`;
  const payload = () => ({ ...form, varieties: form.varieties.map((r) => ({ ...r, name: r.name.trim() })) });

  const saveDraft = async () => {
    const r = await run("saveHarvestDraft", payload(), `Brouillon enregistré : ${label}. Vous pourrez reprendre la saisie depuis le tableau des récoltes.`);
    if (r) { setHarvestId(r.harvestId); setFormBase(JSON.stringify(form)); hMode.view(); }
  };
  const generate = async () => {
    if (fiches.length && !window.confirm(`Régénérer les fiches de la ${label} ? Les compléments déjà saisis dans les fiches sont conservés${series.length ? " ; les codes provisoires seront retirés et à régénérer" : ""}.`)) return;
    const r = await run("generateFiches", payload(), `${form.varieties.length > 1 ? `${form.varieties.length} fiches générées` : "Fiche générée"} : ${label}. Le bouton GÉNÉRER LES CODES est maintenant actif.`);
    if (r) { setHarvestId(r.harvestId); setFormBase(JSON.stringify(form)); hMode.view(); }
  };
  const genCodes = () => run("generateFicheCodes", { harvestId }, `Codes générés : ${label}.`);
  const obsLabel = (o) => [o.date ? new Date(`${o.date}T12:00`).toLocaleDateString("fr-FR") : "sans date", o.time, o.conditions, o.temperatureC != null ? `${o.temperatureC} °C` : ""].filter(Boolean).join(" · ");
  // Choix explicite d'une observation ; si la récolte existe déjà, la copie est enregistrée tout de suite
  // (modifiable ou retirable à tout moment, même après les codes).
  const chooseObs = async (siteId, observationId) => {
    const nextObs = { ...(form.weatherObs || {}), [siteId]: observationId || undefined };
    set("weatherObs", nextObs);
    // Enregistré immédiatement côté serveur : la référence « non modifié » suit.
    if (harvestId) setFormBase((b) => JSON.stringify({ ...JSON.parse(b), weatherObs: nextObs }));
    if (harvestId) await run("linkObservation", { harvestId, siteId, observationId }, observationId ? "Observation météo associée à la récolte." : "Observation météo retirée de la récolte.");
  };
  const publish = async (value) => {
    if (!sel.length) return;
    const names = sel.map((id) => snap.varieties.find((v) => v.id === fiches.find((f) => f.id === id)?.varietyId)?.name).join(", ");
    if (value && !window.confirm(`Envoyer vers l'espace client : ${names} ?\n\nLes fiches restent protégées : seuls les détenteurs d'un code de ces miels les verront.`)) return;
    const r = await run("publishFiches", { ids: sel, value }, value ? `Fiche(s) envoyée(s) vers l'espace client : ${names}.` : `Fiche(s) retirée(s) de l'espace client (conservées dans Gestion) : ${names}.`);
    if (r) setSel([]);
  };
  // Code de la première pièce de chaque variété (format validé 001-049/312).
  const qty = form.varieties.map((r) => Number(r.quantity) || 0);
  const previews = qty.map((q, i) => { const start = qty.slice(0, i).reduce((n, x) => n + x, 0); return q > 0 && total ? officialCode(start + 1, start + q, total) : ""; });

  return (
    <>
      <div className="pcms-actions" style={{ marginBottom: 16 }}>
        <button type="button" className="pcms-btn" onClick={onClose}>← Retour au tableau des récoltes</button>
      </div>
      <ModeBar mode={hMode.mode} dirty={formDirty} editLabel="Modifier la récolte" saveLabel="Enregistrer la récolte (brouillon)"
        onEdit={hMode.edit} onSave={saveDraft}
        onCancel={() => {
          if (formDirty && !window.confirm("Annuler les modifications non enregistrées de la récolte ?")) return;
          if (hMode.mode === "create") { onClose(); return; }
          setForm(JSON.parse(formBase)); hMode.view();
        }}
        onReset={() => { if (formDirty && !window.confirm("Réinitialiser toute la saisie de cette nouvelle récolte ?")) return; setForm(formOf(null, snap)); }} />
      <ModeFieldset mode={hMode.mode}>
      <section className="pcms-panel">
        <p className="pcms-panel-title">1. Récolte</p>
        <div className="pcms-form-grid">
          <Field label="Année de la récolte" required><input className="pcms-input" inputMode="numeric" value={form.year} onChange={(e) => set("year", onlyDigits(e.target.value).slice(0, 4))} /></Field>
          <Field required label={`Ordre de la récolte${form.number ? ` : ${ordinalFr(Number(form.number))} récolte` : ""}`}><input className="pcms-input" inputMode="numeric" value={form.number} placeholder="1 = première, 2 = deuxième…" onChange={(e) => set("number", onlyDigits(e.target.value).slice(0, 3))} /></Field>
          <Field label="Nombre total de bocaux récoltés" required><input className="pcms-input" inputMode="numeric" value={form.total} onChange={(e) => set("total", onlyDigits(e.target.value))} /></Field>
          <Field label="Date de récolte"><input className="pcms-input" type="date" value={form.date} onChange={(e) => set("date", e.target.value)} /></Field>
          <Field label="Période de récolte"><input className="pcms-input" value={form.period} placeholder="ex. fin décembre" onChange={(e) => set("period", e.target.value)} /></Field>
          <Field label="Poids d'un bocal (g)"><input className="pcms-input" inputMode="decimal" value={form.unitWeightG} onChange={(e) => set("unitWeightG", e.target.value)} /></Field>
          <Field label="Miel récolté brut (kg)"><input className="pcms-input" inputMode="decimal" value={form.rawHoneyKg} onChange={(e) => set("rawHoneyKg", e.target.value)} /></Field>
          <Field label="Ruches visitées"><input className="pcms-input" inputMode="numeric" value={form.hivesVisited} onChange={(e) => set("hivesVisited", onlyDigits(e.target.value))} /></Field>
          <Field label="Ruches productives"><input className="pcms-input" inputMode="numeric" value={form.hivesProductive} onChange={(e) => set("hivesProductive", onlyDigits(e.target.value))} /></Field>
          <Field label="Point GPSGM de la récolte"><select className="pcms-select" value={form.siteId} onChange={(e) => set("siteId", e.target.value)}><option value="">—</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        </div>
        <Field label="Observations du propriétaire"><textarea className="pcms-input" rows={2} value={form.observations} onChange={(e) => set("observations", e.target.value)} /></Field>
        <p className="pcms-hint">Quantité conditionnée = bocaux × poids d&apos;un bocal (calculée) ; elle se distingue du miel récolté brut.</p>
      </section>

      <section className="pcms-panel">
        <p className="pcms-panel-title">2. Variétés de miel</p>
        <div className="pcms-form-grid">
          <Field label="Nombre de variétés dans la récolte (1 à 60)"><CountField value={form.varieties.length} onCommit={setCount} label="Nombre de variétés" /></Field>
        </div>
        {form.varieties.map((r, i) => (
          <div key={i} className="gm-box">
            <p className="pcms-section-title">Variété {i + 1}{previews[i] ? <span className="gm-pill" style={{ marginLeft: 12, letterSpacing: 0 }}>1er code : {previews[i]}</span> : null}
              {form.varieties.length > 1 && <button type="button" className="pcms-btn pcms-btn-danger gm-mini" style={{ marginLeft: 12 }} onClick={() => { if (!rowHasData(r) || window.confirm(`Retirer la variété ${i + 1}${r.name ? ` « ${r.name} »` : ""} de cette saisie ?`)) setForm((o) => ({ ...o, varieties: o.varieties.filter((_, j) => j !== i) })); }}>Retirer</button>}</p>
            <div className="pcms-form-grid">
              <Field label="Nom du miel" required><input className="pcms-input" list="hf-variety-names" value={r.name} onChange={(e) => setRow(i, { name: e.target.value })} /></Field>
              <Field label="Nom scientifique (saisi par le propriétaire)"><input className="pcms-input" style={{ fontStyle: "italic" }} value={r.scientificName} onChange={(e) => setRow(i, { scientificName: e.target.value })} /></Field>
              <Field label="Origine botanique (si connue)"><input className="pcms-input" value={r.botanicalOrigin} onChange={(e) => setRow(i, { botanicalOrigin: e.target.value })} /></Field>
              <Field label="Nombre de bocaux de cette variété" required><input className="pcms-input" inputMode="numeric" value={r.quantity} onChange={(e) => setRow(i, { quantity: onlyDigits(e.target.value) })} /></Field>
              <Field label="Poids par bocal (g, si différent)"><input className="pcms-input" inputMode="decimal" value={r.unitWeightG} placeholder={form.unitWeightG} onChange={(e) => setRow(i, { unitWeightG: e.target.value })} /></Field>
              <Field label="Point GPSGM associé"><select className="pcms-select" value={r.siteId} onChange={(e) => setRow(i, { siteId: e.target.value })}><option value="">— point de la récolte —</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            </div>
            <Field label="Informations complémentaires"><textarea className="pcms-input" rows={2} value={r.info} onChange={(e) => setRow(i, { info: e.target.value })} /></Field>
          </div>
        ))}
        <datalist id="hf-variety-names">{snap.varieties.map((v) => <option key={v.id} value={v.name} />)}</datalist>
        <div className={`hf-balance${balanced ? " is-ok" : total ? " is-ko" : ""}`} role="status">
          <span><b>{total || "—"}</b> bocaux récoltés</span>
          <span><b>{assigned}</b> attribués</span>
          <span><b>{rest > 0 ? rest : 0}</b> restant à attribuer</span>
          {rest < 0 && <span className="pcms-error" style={{ margin: 0 }}>Dépassement de {-rest} bocal(x)</span>}
          {balanced && <span className="pcms-notice" style={{ margin: 0 }}>Répartition exacte ✓</span>}
        </div>
        {total > 0 && !balanced && <p className="pcms-error">La somme des bocaux des variétés doit être strictement égale au nombre total de bocaux récoltés. Génération des fiches et des codes bloquée ; l&apos;enregistrement en brouillon reste possible.</p>}
      </section>
      </ModeFieldset>

      <section className="pcms-panel">
        <p className="pcms-panel-title">3. Point GPSGM et météo de la récolte</p>
        <p className="pcms-hint">Les points GPSGM et leurs observations météo se créent dans l&apos;onglet « 1. Données terrestres ». Ici, choisissez explicitement l&apos;observation de chaque point (aucune association automatique par année). Une copie datée est figée dans la récolte : modifier plus tard l&apos;observation ne réécrit jamais l&apos;historique.</p>
        {usedSites.length > 0 ? usedSites.map((s) => {
          const list = (snap.observations || []).filter((o) => o.siteId === s.id);
          const chosen = form.weatherObs?.[s.id] || "";
          const saved = h?.gpsgmWeather?.[s.id];
          return (
            <div key={s.id} className="gm-box">
              <p className="pcms-section-title">{s.name}</p>
              <Field label="Observation météo de cette récolte">
                <select className="pcms-select" value={chosen} onChange={(e) => chooseObs(s.id, e.target.value)}>
                  <option value="">— aucune —</option>
                  {list.map((o) => <option key={o.id} value={o.id}>{obsLabel(o)}</option>)}
                </select>
              </Field>
              {!list.length && <p className="pcms-hint">Aucune observation pour ce point : ajoutez-en une dans « 1. Données terrestres ».</p>}
              {saved && <p className="pcms-hint">Météo enregistrée dans la récolte : {[saved.date, saved.conditions, saved.temperatureC != null ? `${saved.temperatureC} °C` : "", saved.humidityPct != null ? `${saved.humidityPct} %` : "", saved.wind].filter(Boolean).join(" · ") || "saisie manuelle antérieure"}{saved.observationId ? "" : " (saisie manuelle antérieure, conservée)"}</p>}
            </div>
          );
        }) : <p className="pcms-hint">Associez un point GPSGM à la récolte ou aux variétés (sections 1 et 2) pour choisir sa météo.</p>}
        {usedSites.length > 0 && <HarvestHives key={`${harvestId}|${(h?.hives?.updatedAt) || ""}`} harvest={h} sites={usedSites} hives={snap.hives || []} run={run}
          onCounts={(v, r) => { set("hivesVisited", String(v)); set("hivesProductive", String(r)); if (hMode.isView) hMode.edit(); }} />}
      </section>

      <section className="pcms-panel">
        <p className="pcms-panel-title">4. Fiches de miel</p>
        <div className="pcms-actions">
          <button type="button" className="pcms-btn" onClick={saveDraft}>Enregistrer le brouillon</button>
          <button type="button" className="pcms-btn pcms-btn-primary hf-big" disabled={!canGenerate || definitive} onClick={generate}>{form.varieties.length > 1 ? "Générer les fiches" : "Générer la fiche"}</button>
        </div>
        {definitive && <p className="pcms-hint">Codes définitifs : les fiches ne peuvent plus être régénérées (elles restent modifiables ci-dessous).</p>}
        {!canGenerate && !definitive && <p className="pcms-hint">Pour générer : année, ordre, nombre total de bocaux, un nom et un nombre de bocaux par variété, répartition exacte.</p>}
        {fiches.length > 0 && (
          <>
            <div className="hf-select-bar">
              <label className="pcms-checkbox-label"><input type="checkbox" checked={sel.length === fiches.length} onChange={(e) => setSel(e.target.checked ? fiches.map((f) => f.id) : [])} />Tout sélectionner ({fiches.length} fiche{fiches.length > 1 ? "s" : ""})</label>
              <button type="button" className="pcms-btn pcms-btn-primary gm-mini" disabled={!sel.length} onClick={() => publish(true)}>Envoyer vers l&apos;espace client</button>
              <button type="button" className="pcms-btn gm-mini" disabled={!sel.length} onClick={() => publish(false)}>Retirer de l&apos;espace client</button>
              <button type="button" className="pcms-btn gm-mini" disabled={!sel.length} onClick={() => setSel([])}>Désélectionner</button>
              <span className="gm-selcount" role="status">{sel.length} fiche{sel.length > 1 ? "s" : ""} sélectionnée{sel.length > 1 ? "s" : ""} sur {fiches.length}</span>
              {ui.del && <DeleteSelectionButton kind="fiche" ids={sel} ctx={{ ...ui.del, done: (m) => { setSel([]); ui.del.done(m); } }} />}
              <a className="pcms-btn gm-mini" href="/client/informations-gestion?apercu=1" target="_blank" rel="noopener noreferrer">Prévisualiser l&apos;espace client</a>
            </div>
            <div className="hf-fiches">
              {fiches.map((f) => <FicheCard key={`${f.id}|${f.updatedAt}`} f={f} snap={snap} dataset={dataset} run={run} reload={reload} setError={setError} selected={sel.includes(f.id)} onSelect={(on) => setSel((s) => (on ? [...s, f.id] : s.filter((x) => x !== f.id)))} ui={ui} />)}
            </div>
          </>
        )}
      </section>

      <section className="pcms-panel">
        <p className="pcms-panel-title">5. Codes clients</p>
        <button type="button" className={`pcms-btn hf-big hf-codes-btn${fiches.length && !definitive ? " is-lit" : ""}`} disabled={!fiches.length || definitive} onClick={genCodes}>Générer les codes</button>
        <p className="pcms-hint">{!fiches.length ? "Bouton inactif : générez d'abord la ou les fiches." : definitive ? "Codes définitifs générés : ils ne changent plus jamais (codes gravés)." : series.length ? "Codes provisoires présents : régénérer remplace les codes provisoires (jamais les codes définitifs)." : "Format validé : 001-049/312 (numéro de la pièce - fin de la plage de la variété / total de la récolte)."}</p>
        {h && series.length > 0 && <HarvestGenerator key={snap.lines.filter((l) => l.harvestId === h.id).map((l) => `${l.varietyId}:${l.quantity}`).join("|")} harvest={h} snap={snap} run={run} onCodes={onCodes} onView={onView} dataset={dataset} onChanged={reload} />}
      </section>

      <div className="pcms-actions" style={{ justifyContent: "center", marginBottom: 32 }}>
        <button type="button" className="pcms-btn" onClick={onClose}>← Retour au tableau des récoltes</button>
      </div>
    </>
  );
}

// ── Tableau principal des récoltes ──
export default function HarvestFlow({ snap, dataset, run, reload, setError, setNotice, ui, editing, setEditing }) {
  // editing : null (tableau) | "new" | id de la récolte ouverte — tenu par GestionModule.
  const rows = useMemo(() => [...snap.harvests].map((h) => {
    const y = snap.years.find((x) => x.id === h.yearId);
    const ls = snap.lines.filter((l) => l.harvestId === h.id);
    const fs = (snap.fiches || []).filter((f) => f.harvestId === h.id);
    const ss = snap.series.filter((s) => s.harvestId === h.id && s.status !== "remplacee");
    const total = ls.reduce((n, l) => n + l.quantity, 0) || Number(h.form?.total) || 0;
    const varieties = ls.length || h.form?.varieties?.filter((r) => r.name).length || 0;
    const codes = ss.length === 0 ? "non générés" : ss.some((s) => s.status !== "provisoire") ? "définitifs" : "provisoires";
    const pub = fs.filter((f) => f.published).length;
    const stage = !fs.length ? (h.form || h.draftSavedAt ? "Brouillon" : ls.length ? "Ancienne saisie" : "Brouillon") : ss.length ? "Codes générés" : "Fiches générées";
    return { h, year: y?.year || 0, archived: y?.archived, total, varieties, fiches: fs.length, codes, pub, stage };
  }).sort((a, b) => b.year - a.year || b.h.number - a.h.number), [snap]);
  const hSel = useSelection(rows.map((r) => r.h.id));
  if (editing !== null) {
    const h = editing === "new" ? null : snap.harvests.find((x) => x.id === editing);
    return <HarvestEditor key={editing} harvest={h} snap={snap} dataset={dataset} run={run} reload={reload} setError={setError} setNotice={setNotice} onClose={() => setEditing(null)} ui={ui} />;
  }
  return (
    <section className="pcms-panel">
      <p className="pcms-panel-title">2. Descriptions des récoltes, fiches/codes produits</p>
      <div className="pcms-actions" style={{ marginBottom: 18 }}>
        <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => setEditing("new")}>+ Créer une récolte</button>
        <a className="pcms-btn" href="/client/informations-gestion?apercu=1" target="_blank" rel="noopener noreferrer">Espace client (aperçu administrateur)</a>
      </div>
      {ui.del && rows.length > 0 && <SelectionBar kind="harvest" s={hSel} total={rows.length} ctx={ui.del} />}
      {!rows.length && <p className="pcms-analysis-empty">Aucune récolte. Commencez par « Créer une récolte ».</p>}
      {rows.length > 0 && (
        <div className="gm-scroll">
          <table className="gm-table hf-table">
            <thead><tr><th><span className="sr-only">Sélection</span></th><th>Année</th><th>Ordre</th><th>Bocaux</th><th>Variétés</th><th>Fiches</th><th>Codes</th><th>Espace client</th><th>État</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.h.id}>
                  <td data-label="Sélection"><RowCheck s={hSel} id={r.h.id} label={`récolte ${r.year} ${ordinalFr(r.h.number)}`} /></td>
                  <td data-label="Année"><b>{r.year}</b>{r.archived ? <div className="pcms-hint">archivée</div> : null}</td>
                  <td data-label="Ordre">{ordinalFr(r.h.number)} récolte</td>
                  <td data-label="Bocaux">{r.total || "—"}</td>
                  <td data-label="Variétés">{r.varieties || "—"}</td>
                  <td data-label="Fiches">{r.fiches || "—"}</td>
                  <td data-label="Codes">{r.codes}</td>
                  <td data-label="Espace client">{r.fiches ? `${r.pub} / ${r.fiches} publiée${r.pub > 1 ? "s" : ""}` : "—"}</td>
                  <td data-label="État">{r.stage}</td>
                  <td className="hf-row-actions"><button type="button" className="pcms-btn gm-mini" onClick={() => setEditing(r.h.id)}>{r.stage === "Brouillon" ? "Reprendre" : "Ouvrir"}</button>
                    {ui.del && <DeleteButton kind="harvest" id={r.h.id} ctx={ui.del} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export const harvestFlowCss = `
  .tt-capture { margin:0 0 12px; }
  .tt-capture[data-state=loading] { border-color:#d9a35f; }
  .tt-captured { display:grid; grid-template-columns:minmax(150px,230px) 1fr; gap:6px 14px; margin:8px 0 0; padding:10px 12px; background:#000; color:#fff; border:1px solid rgba(217,163,95,.35); }
  .tt-captured dt { margin:0; color:#fff; font-weight:700; }
  .tt-captured dd { margin:0; color:#fff; overflow-wrap:anywhere; }
  @media (max-width:640px) { .tt-captured { grid-template-columns:1fr; } .tt-captured dd { margin-bottom:6px; } }
  .hf-found-match { opacity:.75; font-style:italic; }
  .hf-search { margin:0 0 10px; }
  .hf-search-label { display:block; margin:0 0 6px; font-size:12px; letter-spacing:.12em; text-transform:uppercase; color:#fff; font-weight:700; }
  .hf-search-row { display:flex; flex-wrap:wrap; gap:8px; }
  .hf-search-row input { flex:1 1 240px; min-width:0; min-height:44px; font-size:16px; }
  .hf-search-row button { min-height:44px; }
  .hf-search .pcms-hint:empty { display:none; }
  .hf-found { list-style:none; margin:6px 0 0; padding:0; border:1px solid rgba(217,163,95,.45); max-height:260px; overflow:auto; }
  .hf-found li + li { border-top:1px solid rgba(217,163,95,.18); }
  .hf-found button { display:flex; gap:10px; align-items:baseline; width:100%; min-height:44px; padding:8px 12px; background:transparent; border:0; color:#fff; text-align:left; cursor:pointer; font:inherit; font-size:16px; }
  .hf-found button:hover, .hf-found button:focus-visible { background:rgba(217,163,95,.16); outline:none; }
  .hf-found-kind { flex:0 0 auto; font-size:11px; letter-spacing:.1em; text-transform:uppercase; color:#d9a35f; }
  .hf-found-label { flex:1 1 auto; min-width:0; overflow-wrap:anywhere; }
  .hf-map-tools { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:0 0 8px; }
  .hf-map-tools #hf-windy-state { white-space:nowrap; }
  .hf-map-tools .is-on, .pcms-actions .is-on { background:rgba(217,163,95,.22); border-color:#d9a35f; color:#f4c77c; }
  .hf-zoom { display:inline-flex; gap:6px; align-items:center; color:rgba(255,255,255,.7); font-size:14px; }
  .hf-zoom .gm-mini { margin-left:0; min-width:38px; min-height:38px; font-size:18px; }
  .hf-windy { display:inline-flex; gap:8px; align-items:center; font-size:13px; color:rgba(255,255,255,.7); }
  .hf-windy input { accent-color:#d9a35f; width:110px; }
  .hf-map-box { position:relative; overflow:hidden; height:min(62vh, 520px); min-height:300px; border:1px solid rgba(217,163,95,.35); background:#0b0b0b; }
  .hf-map-box iframe { position:absolute; inset:0; width:100%; height:100%; border:0; }
  .hf-windy-layer { pointer-events:none; mix-blend-mode:screen; }
  .hf-windy-badge { position:absolute; top:8px; left:50%; transform:translateX(-50%); z-index:3; background:rgba(0,0,0,.85); border:1px solid #d9a35f; color:#fff; font-size:13px; padding:5px 10px; pointer-events:none; max-width:92%; text-align:center; }
  .gm-capmap-layer.is-on { touch-action:none; overscroll-behavior:contain; }
  .gm-capmap-layer:focus-visible { outline:3px solid #d9a35f; outline-offset:-3px; }
  .hf-pin { position:absolute; transform:translate(-50%,-50%); width:28px; height:28px; border-radius:50%; background:rgba(0,0,0,.8); border:2px solid #d9a35f; color:#f4c77c; font-size:12px; line-height:22px; text-align:center; padding:0; cursor:pointer; }
  .hf-pin-gpsr { position:absolute; transform:translate(-50%,-50%); min-width:20px; height:20px; border-radius:50%; background:#2e7d32; border:2px solid #b9f6ca; color:#fff; font-size:10px; line-height:16px; text-align:center; padding:0 2px; pointer-events:none; box-shadow:0 0 0 2px rgba(0,0,0,.55); }
  .hf-pin-gpsr.is-retired { background:#555; border-color:#999; }
  .hf-pin.is-active { background:#d9a35f; color:#000; box-shadow:0 0 0 5px rgba(217,163,95,.35); }
  .hf-balance { display:flex; flex-wrap:wrap; gap:10px 26px; align-items:center; padding:14px 16px; border:1px solid rgba(217,163,95,.3); margin:8px 0 12px; color:rgba(255,255,255,.8); }
  .hf-balance b { color:#f4c77c; font-size:22px; font-weight:400; margin-right:4px; }
  .hf-balance.is-ok { border-color:rgba(168,216,168,.6); } .hf-balance.is-ko { border-color:rgba(239,154,154,.6); }
  .hf-big { font-size:17px; letter-spacing:.08em; text-transform:uppercase; padding:12px 26px; font-style:normal; }
  .hf-codes-btn { color:rgba(255,255,255,.35); border-color:rgba(255,255,255,.2); }
  .hf-codes-btn.is-lit { background:#d9a35f; border-color:#d9a35f; color:#0a0a0a; box-shadow:0 0 18px rgba(217,163,95,.45); }
  .hf-select-bar { display:flex; flex-wrap:wrap; gap:10px 14px; align-items:center; margin:18px 0 12px; }
  .hf-select-bar .gm-mini { margin-left:0; }
  .hf-fiches { display:grid; gap:14px; }
  .hf-fiche { border:1px solid rgba(217,163,95,.25); padding:16px 18px; }
  .hf-fiche.is-selected { border-color:#d9a35f; background:rgba(217,163,95,.05); }
  .hf-fiche-head { display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px; align-items:center; }
  .hf-fiche-name { color:#f4c77c; font-size:20px; font-weight:400; }
  .hf-sci { font-style:italic; color:rgba(255,255,255,.6); margin:4px 0 8px 30px; }
  .hf-facts { display:flex; flex-wrap:wrap; gap:6px 22px; font-size:15px; color:rgba(255,255,255,.8); }
  .hf-facts b { color:rgba(217,163,95,.8); font-weight:400; font-size:12px; letter-spacing:.1em; text-transform:uppercase; margin-right:6px; }
  .hf-doc { display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px; align-items:center; padding:8px 0; border-top:1px solid rgba(217,163,95,.12); }
  .hf-doc .gm-mini { margin-left:0; }
  .gm-doctype { display:inline-block; font-size:11px; letter-spacing:.1em; text-transform:uppercase; border:1px solid #d9a35f; color:#fff; background:#000; padding:1px 6px; margin-right:6px; }
  .hf-table td .gm-mini { margin-left:0; }
  .pcms-actions .gm-mini { margin-left:0; }
  @media (max-width:640px) {
    .hf-table thead { display:none; } .hf-table, .hf-table tbody { display:block; }
    .hf-table tr { display:grid; grid-template-columns:1fr 1fr; gap:6px 12px; padding:12px 0; border-bottom:1px solid rgba(217,163,95,.25); }
    .hf-table td { display:block; border:0; padding:0 !important; }
    .hf-table td[data-label]::before { content:attr(data-label); display:block; font-size:10px; letter-spacing:.1em; text-transform:uppercase; color:rgba(217,163,95,.8); }
    .hf-map-box { height:58vh; } .hf-big { width:100%; }
  }
`;
