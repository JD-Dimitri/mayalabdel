"use client";
// Onglet « 1. Données terrestres » (V4, 08/12/2026).
//
// Une seule carte GPSGM (géographie Google + calque météo Windy superposés et
// synchronisés : même centre, même zoom). Un clic = un point. Chaque point
// porte trois ensembles d'informations :
//   1. GPS (point exact interne, nom du point, nom du rucher, commune, secteur, lieu-dit) ;
//   2. données géologiques (relief, forêt et environnement, chemins et accès) ;
//   3. observations météo (entités datées, modifiables, supprimables ; une
//      récolte en choisit une explicitement dans « 2. Descriptions des récoltes, fiches/codes produits »).
import { useEffect, useMemo, useRef, useState } from "react";
import { GpsgmMap, GpsgmPointForm, GpsgmSynthesisForm, CONDITIONS, SEASONS } from "./HarvestFlow";
import { DeleteButton, DeleteAllButton, SelectionBar, RowCheck, useSelection } from "./Deletion";
import { ModeBar, ModeFieldset, useEditMode } from "./EditMode";
import { climateText } from "./PointCapture";
import { HivePanel, HarvestHives, phonePosition, accuracyText, LOW_ACCURACY_M } from "./HiveTools";
import { emptyPoint, editablePoint, checkPoint, needsExactConfirm, parseCoord, applyCapture, samePlace, reliefSummary, weatherSummary, observationFromWeather, gpsPart, synthesisPart, joinParts, samePart } from "./gpsgmPoint.mjs";

// 22/12 — deux parties, deux enregistrements qui ne se mélangent jamais (garanti par le serveur) :
//   I.  captage : A. point GPSGM du rucher (et liste des points) ; B. ruches une par une (GPSR) ;
//   II. synthèse du rucher : relief, environnement, accès, point montré au client.
// Un seul état `point` ; chaque bouton n'envoie que sa partie, l'autre reste « non enregistrée ».

// V5.4.34.8 — une seule carte (GpsgmMap), un seul formulaire (GpsgmPointForm), un seul état `point`.
// L'ancien formulaire « saisie manuelle » (champ `Field` hors de portée : ReferenceError au clic
// sur la carte, MAYA-BUG-015) et la seconde carte statique sont retirés : la latitude et la
// longitude se saisissent dans GpsgmPointForm et déplacent le repère de la carte unique.

const SAVE_POINT = "Enregistrer la localisation globale du rucher (point GPSGM)";
const SAVE_INFO = "Enregistrer les informations relatives au rucher";
const blank = (v) => (v === null || v === undefined ? "" : String(v));
const fmtDate = (d) => (d ? new Date(`${d}T12:00`).toLocaleDateString("fr-FR") : "—");
const DIRECTIONS = ["N", "NE", "E", "SE", "S", "SO", "O", "NO", "Variable"];
const INTENSITIES = ["Calme", "Faible", "Modéré", "Fort", "Très fort", "Rafales"];
const PERIODS = ["Matin", "Midi", "Après-midi", "Soir", "Nuit", "Journée entière"];
const emptyObs = (siteId) => ({ siteId, date: "", time: "", period: "", conditions: "", temperatureC: "", humidityPct: "", rainMm: "", sunshine: "", windKmh: "", windDir: "", intensity: "", season: "", description: "", notes: "" });
const editable = editablePoint;

// 22/12 — point GPSGM et météo d'une récolte : choisis ici, plus dans la page des récoltes.
// La météo choisie est copiée et datée dans la récolte : modifier l'observation ne réécrit pas l'historique.
// La météo relevée au captage du point est proposée d'office ; choisie, elle devient une observation du point.
const CAPTAGE = "captage";
function HarvestWeatherForm({ snap, siteId, run, Field }) {
  const sites = snap.harvestSites || [];
  const [harvestId, setHarvestId] = useState("");
  const [site, setSite] = useState(siteId);
  const [obsId, setObsId] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const h = snap.harvests.find((x) => x.id === harvestId);
  const pointOf = (x) => x?.form?.siteId || x?.siteId || "";
  const ownSites = (h?.form?.varieties || []).map((r) => r.siteId).filter(Boolean);
  const linked = (x, sid) => x?.gpsgmWeather?.[sid]?.observationId || x?.form?.weatherObs?.[sid] || "";
  const list = (snap.observations || []).filter((o) => o.siteId === site);
  const saved = h?.gpsgmWeather?.[site];
  const nameOf = (id) => sites.find((x) => x.id === id)?.name || "—";
  const label = (x) => `${x.form?.year || snap.years.find((y) => y.id === x.yearId)?.year || "…"} · récolte n° ${x.number}`;
  const obsLabel = (o) => [o.date ? fmtDate(o.date) : "sans date", o.time, o.conditions, o.temperatureC != null ? `${o.temperatureC} °C` : ""].filter(Boolean).join(" · ");
  // Météo du captage de ce point, sauf si elle existe déjà parmi ses observations.
  const captureOf = (sid) => {
    const o = observationFromWeather(sid, sites.find((x) => x.id === sid)?.terrain?.weather);
    return o && (o.date || o.conditions || o.temperatureC) ? o : null;
  };
  const sameCapture = (sid) => { const c = captureOf(sid); return c && (snap.observations || []).find((o) => o.siteId === sid && o.date === c.date && o.time === c.time && o.description === c.description); };
  const suggested = (x, sid) => linked(x, sid) || sameCapture(sid)?.id || (captureOf(sid) ? CAPTAGE : "");
  const capture = sameCapture(site) ? null : captureOf(site);
  const pick = (id) => { const x = snap.harvests.find((y) => y.id === id); setHarvestId(id); setObsId(x ? suggested(x, site) : ""); setMsg(null); };
  const pickSite = (id) => { setSite(id); setObsId(h ? suggested(h, id) : ""); setMsg(null); };
  const save = async () => {
    const before = pointOf(h);
    if (before && before !== site && !ownSites.includes(site) && !window.confirm(`Le point GPSGM de cette récolte est « ${nameOf(before)} ». Le remplacer par « ${nameOf(site)} » ?`)) return;
    setBusy(true); setMsg(null);
    let observationId = obsId;
    if (obsId === CAPTAGE) {
      const o = await run("saveObservation", capture, "Météo du captage ajoutée aux observations du point.", undefined, (m) => setMsg({ ok: false, text: `Enregistrement refusé : ${m}` }));
      if (!o) { setBusy(false); return; }
      observationId = o.id; setObsId(o.id);
    }
    const r = await run("setHarvestWeather", { harvestId, siteId: site, observationId }, "Point GPSGM et météo de la récolte enregistrés.", undefined, (m) => setMsg({ ok: false, text: `Enregistrement refusé : ${m}` }));
    setBusy(false);
    if (r) setMsg({ ok: true, text: obsId ? "Point GPSGM et météo de la récolte enregistrés." : "Point GPSGM de la récolte enregistré, sans météo." });
  };
  const harvestSites = h ? [...new Set([pointOf(h), ...ownSites].filter(Boolean))].map((id) => sites.find((x) => x.id === id)).filter(Boolean) : [];
  return (
    <div className="gm-box" data-testid="recolte-meteo">
      <p className="pcms-section-title">Observation météo de la récolte</p>
      {!snap.harvests.length ? <p className="pcms-hint">Aucune récolte : créez-la d&apos;abord dans l&apos;onglet 2.</p> : (
        <>
          <div className="pcms-form-grid">
            <Field label="Récolte" required><select className="pcms-select" value={harvestId} onChange={(e) => pick(e.target.value)}><option value="">— choisir —</option>{snap.harvests.map((x) => <option key={x.id} value={x.id}>{label(x)}</option>)}</select></Field>
            <Field label="Point GPSGM de la récolte" required><select className="pcms-select" value={site} onChange={(e) => pickSite(e.target.value)}>{sites.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
            <Field label="Météo de la récolte"><select className="pcms-select" value={(obsId === CAPTAGE && capture) || list.some((o) => o.id === obsId) ? obsId : ""} onChange={(e) => { setObsId(e.target.value); setMsg(null); }}><option value="">— aucune —</option>{capture && <option value={CAPTAGE}>Au captage du point : {obsLabel(capture)}</option>}{list.map((o) => <option key={o.id} value={o.id}>{obsLabel(o)}</option>)}</select></Field>
          </div>
          {!list.length && !capture && <p className="pcms-hint">Aucune météo pour ce point : captez-le ou ajoutez une observation ci-dessus.</p>}
          {saved && <p className="pcms-hint">Déjà enregistrée dans la récolte : {[saved.date ? fmtDate(saved.date) : "", saved.conditions, saved.temperatureC != null ? `${saved.temperatureC} °C` : "", saved.humidityPct != null ? `${saved.humidityPct} %` : "", saved.wind].filter(Boolean).join(" · ") || "saisie manuelle antérieure"}</p>}
          <div className="pcms-actions">
            <button type="button" className="pcms-btn pcms-btn-primary" disabled={busy || !harvestId || !site} onClick={save}>{busy ? "Enregistrement…" : "Enregistrer le point et la météo de la récolte"}</button>
          </div>
          {msg && <p className={msg.ok ? "pcms-notice" : "pcms-error"} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
          {h && harvestSites.length > 0 && <HarvestHives key={`${h.id}|${h.hives?.updatedAt || ""}`} harvest={h} sites={harvestSites} hives={snap.hives || []} run={run} />}
        </>
      )}
    </div>
  );
}

function ObservationForm({ value, onChange, onSave, onCancel, busy, Field }) {
  const o = value;
  const bind = (k, extra = {}) => ({ className: "pcms-input", value: o[k] ?? "", onChange: (e) => onChange({ ...o, [k]: e.target.value }), ...extra });
  return (
    <div className="gm-box">
      <p className="pcms-section-title">{o.id ? "Modifier l'observation météo" : "Nouvelle observation météo"}</p>
      <ModeFieldset mode={o.id ? "edit" : "create"}>
      <div className="pcms-form-grid">
        <Field label="Date" required><input {...bind("date")} type="date" required /></Field>
        <Field label="Heure"><input {...bind("time")} type="time" /></Field>
        <Field label="Période"><select className="pcms-select" value={o.period} onChange={(e) => onChange({ ...o, period: e.target.value })}><option value="">—</option>{PERIODS.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Conditions"><input {...bind("conditions")} list="tt-conditions" placeholder="ex. Ensoleillé" /></Field>
        <Field label="Température (°C)"><input {...bind("temperatureC")} inputMode="decimal" placeholder="ex. 22,5" /></Field>
        <Field label="Humidité (%)"><input {...bind("humidityPct")} inputMode="decimal" placeholder="ex. 70" /></Field>
        <Field label="Précipitations (mm)"><input {...bind("rainMm")} inputMode="decimal" placeholder="ex. 0" /></Field>
        <Field label="Ensoleillement"><input {...bind("sunshine")} placeholder="ex. plein soleil" /></Field>
        <Field label="Vent (km/h)"><input {...bind("windKmh")} inputMode="decimal" placeholder="ex. 15" /></Field>
        <Field label="Direction du vent"><select className="pcms-select" value={o.windDir} onChange={(e) => onChange({ ...o, windDir: e.target.value })}><option value="">—</option>{DIRECTIONS.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Intensité du vent"><select className="pcms-select" value={o.intensity} onChange={(e) => onChange({ ...o, intensity: e.target.value })}><option value="">—</option>{INTENSITIES.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Saison"><input {...bind("season")} list="tt-seasons" placeholder="ex. Saison sèche" /></Field>
      </div>
      <Field label="Description"><textarea {...bind("description")} rows={2} /></Field>
      <Field label="Observations libres"><textarea {...bind("notes")} rows={2} /></Field>
      <datalist id="tt-conditions">{CONDITIONS.map((c) => <option key={c} value={c} />)}</datalist>
      <datalist id="tt-seasons">{SEASONS.map((c) => <option key={c} value={c} />)}</datalist>
      <p className="pcms-hint">Les nombres se saisissent librement (virgule ou point) ; ils sont vérifiés à l&apos;enregistrement.</p>
      </ModeFieldset>
      <ModeBar mode={o.id ? "edit" : "create"} busy={busy} onSave={onSave} onCancel={onCancel} onReset={() => onChange(emptyObs(o.siteId))} saveLabel="Enregistrer l'observation" />
    </div>
  );
}

export default function TerrainTab({ snap, run, ui }) {
  const { Field, ApiarySheet, del, setDirty } = ui;
  const sites = snap.harvestSites || [];
  const observations = snap.observations || [];
  const readings = snap.weatherReadings || [];
  // Un seul état métier : `point` (formulaire, repère de la carte et enregistrement en dépendent).
  const [point, setPoint] = useState(null);
  // Instantané de référence du point ouvert : détecte les modifications non enregistrées.
  const [pointBase, setPointBase] = useState("");
  const [pointMsg, setPointMsg] = useState(null);
  const [synthMsg, setSynthMsg] = useState(null);
  const pointMode = useEditMode(!point?.id);
  const synthEdit = useEditMode(false);
  // 11/12 — captage automatique après le clic : altitude, relief 1 km, climat, météo du moment, adresse.
  // Il tourne en arrière-plan : le formulaire reste ouvert et modifiable pendant le captage, et seuls
  // les champs encore vides sont remplis à l'arrivée (applyCapture). Un captage dépassé est ignoré.
  const [capture, setCapture] = useState(null);
  const captureSeq = useRef(0);
  const pointRef = useRef(point);
  useEffect(() => { pointRef.current = point; }, [point]);
  const stopCapture = () => { captureSeq.current += 1; setCapture(null); };
  const capturePoint = async (lat, lon) => {
    const seq = ++captureSeq.current;
    setCapture({ state: "loading", text: "Captage en cours : altitude, relief (rayon 1 km), climat sur 12 mois, météo du moment et commune. Vous pouvez remplir le formulaire pendant ce temps." });
    let j = {}, ok = false;
    try {
      const res = await fetch("/api/admin/gestion/terrain", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "analyse", lat, lon }) });
      j = await res.json().catch(() => ({}));
      ok = res.ok && Boolean(j.point);
    } catch { j = { error: "connexion impossible" }; }
    if (seq !== captureSeq.current) return;
    if (!ok) { setCapture({ state: "error", text: `Captage automatique impossible (${j.error || "service indisponible"}). Le formulaire reste utilisable : complétez-le à la main ou relancez le captage.` }); return; }
    const cur = pointRef.current;
    if (!samePlace(cur, j.point)) { setCapture({ state: "error", text: "Les coordonnées ont changé pendant le captage : relancez « Capter altitude, relief et météo »." }); return; }
    const { filled } = applyCapture(cur, j.point);
    setPoint((p) => (samePlace(p, j.point) ? applyCapture(p, j.point).point : p));
    setCapture({ state: "ok", text: filled.length ? `Captage terminé : ${filled.join(", ")}. Vérifiez puis complétez le formulaire avant d'enregistrer.` : "Captage terminé : les champs étaient déjà remplis, rien n'a été remplacé (données de captage mises à jour)." });
  };
  const pointCoords = () => { const la = parseCoord(point?.lat), lo = parseCoord(point?.lon); return Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? { lat: la, lon: lo } : null; };
  const openPoint = (p) => { stopCapture(); setPoint(p); setPointBase(p ? JSON.stringify(p) : ""); setPointMsg(null); setSynthMsg(null); pointMode.view(); synthEdit.view(); };
  // Nouveau point : toujours « non enregistré » ; point existant : chaque partie se compare à l'instantané.
  const base = useMemo(() => (pointBase ? JSON.parse(pointBase) : null), [pointBase]);
  const gpsDirty = Boolean(point) && (!point.id || !samePart(gpsPart, point, base));
  const synthDirty = Boolean(point) && !samePart(synthesisPart, point, base);
  const pointDirty = gpsDirty || synthDirty;
  // Le captage remplit la synthèse : elle passe alors en édition, à vérifier puis à enregistrer.
  const synthMode = !point?.id ? "create" : synthDirty || !synthEdit.isView ? "edit" : "view";
  const closePoint = () => {
    if (pointDirty && !window.confirm("Des modifications du point GPSGM ne sont pas enregistrées. Fermer sans enregistrer ?")) return;
    openPoint(null); setObs(null);
  };
  const [obs, setObs] = useState(null);
  const [busy, setBusy] = useState(false);
  // Perte des modifications : fermeture / rechargement de la page, changement d'onglet (GestionModule).
  useEffect(() => {
    setDirty?.(pointDirty);
    if (!pointDirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pointDirty, setDirty]);
  useEffect(() => () => setDirty?.(false), [setDirty]);
  const usedBy = (s) => snap.harvests.filter((h) => h.siteId === s.id || h.form?.siteId === s.id || (h.form?.varieties || []).some((r) => r.siteId === s.id)).length;
  const obsUse = (o) => snap.harvests.filter((h) => Object.values(h.form?.weatherObs || {}).includes(o.id) || Object.values(h.gpsgmWeather || {}).some((w) => w?.observationId === o.id)).length;

  const savePoint = async () => {
    if (!point || busy) return;
    const invalid = checkPoint(point);
    if (invalid) { setPointMsg({ ok: false, text: invalid }); return; }
    setBusy(true); setPointMsg(null);
    // Uniquement le point GPS : ni relief, ni fiche rucher, ni publication.
    const { apiary, ...gps } = gpsPart(point);
    const payload = { id: point.id, ...gps, terrain: gps.terrain || undefined, apiary, lat: String(point.lat).trim().replace(",", "."), lon: String(point.lon).trim().replace(",", "."), name: String(point.name).trim() || `Point GPSGM ${sites.length + 1}` };
    const r = await run("saveGpsPoint", payload, "Point GPSGM enregistré.", undefined, (m) => setPointMsg({ ok: false, text: `Enregistrement refusé : ${m}` }));
    setBusy(false);
    if (!r) return;
    const saved = editable(r);
    const pending = !samePart(synthesisPart, point, saved);
    setPointBase(JSON.stringify(saved));
    setPoint((p) => joinParts(saved, p)); // la synthèse en cours de saisie est conservée, non enregistrée
    pointMode.view();
    setPointMsg({ ok: true, text: pending ? "Point GPSGM enregistré (lui seul). La synthèse du rucher, partie II, reste à vérifier puis à enregistrer." : "Point GPSGM enregistré." });
  };
  const saveSynthesis = async () => {
    if (!point?.id || busy) return false;
    const exact = needsExactConfirm(point, sites.find((s) => s.id === point.id));
    if (exact === "missing") { setSynthMsg({ ok: false, text: "Publication du point exact : cochez la validation sous « Publication du point », ou choisissez le point approché." }); return false; }
    if (exact === "confirm" && !window.confirm("Confirmer la publication du point GPS EXACT de ce rucher aux clients détenteurs d'un code ?\n\nSans confirmation, rien n'est enregistré.")) return false;
    setBusy(true); setSynthMsg(null);
    const r = await run("saveSiteSynthesis", { id: point.id, ...synthesisPart(point) }, "Informations relatives au rucher enregistrées.", undefined, (m) => setSynthMsg({ ok: false, text: `Enregistrement refusé : ${m}` }));
    setBusy(false);
    if (!r) return false;
    const saved = editable(r);
    setPointBase(JSON.stringify(saved));
    setPoint((p) => joinParts(p, saved)); // une correction du point GPS en cours reste non enregistrée
    synthEdit.view();
    setSynthMsg({ ok: true, text: "Informations relatives au rucher enregistrées. Le point GPS n'a pas été modifié." });
    return true;
  };
  const cancelSynthesis = () => {
    if (synthDirty && !window.confirm("Annuler les modifications non enregistrées de la synthèse ?")) return;
    setPoint(joinParts(point, base)); setSynthMsg(null); synthEdit.view();
  };
  // Bouton de fin de formulaire : les informations du rucher et, si elle est ouverte, l'observation météo.
  const saveInformation = async () => { if ((!synthDirty || await saveSynthesis()) && obs) await saveObs(); };
  const pickOnMap = (pt) => {
    if (point?.id && pointDirty && !window.confirm("Des modifications du point ouvert ne sont pas enregistrées. Créer un nouveau point à cet endroit ?")) return;
    setObs(null); setPointMsg(null);
    // Nouveau point déjà ouvert : le clic déplace son repère (saisie conservée). Sinon : nouveau point.
    if (point && !point.id) setPoint({ ...point, lat: String(pt.lat), lon: String(pt.lon) });
    else { const fresh = emptyPoint(); setPointBase(JSON.stringify(fresh)); pointMode.view(); synthEdit.view(); setSynthMsg(null); setPoint(emptyPoint(pt)); }
    // Le formulaire s'ouvre tout de suite ; le captage le complète ensuite sans le bloquer.
    capturePoint(pt.lat, pt.lon);
  };
  const openSite = (id) => {
    const s = sites.find((x) => x.id === id); if (!s || point?.id === id) return;
    if (pointDirty && point?.id !== id && !window.confirm("Des modifications du point ouvert ne sont pas enregistrées. Ouvrir un autre point ?")) return;
    setObs(null); openPoint(editable(s));
  };
  const saveObs = async () => {
    setBusy(true);
    const r = await run("saveObservation", obs, obs.id ? "Observation météo modifiée." : "Observation météo ajoutée.");
    setBusy(false);
    if (r) setObs(null);
  };
  // V9.1-04 (§032-§033) : captage du GPSGM sur place (position du téléphone) ou hors site (carte, recherche, coordonnées).
  const [focus, setFocus] = useState(null);
  const focusOn = (pt) => setFocus((f) => ({ lat: pt.lat, lon: pt.lon, n: (f?.n || 0) + 1 }));
  const [locating, setLocating] = useState(false);
  const [onsiteMsg, setOnsiteMsg] = useState(null);
  const captureOnSite = async () => {
    if (locating) return;
    setLocating(true); setOnsiteMsg({ ok: true, text: "Localisation du téléphone en cours… Acceptez la demande d'autorisation si elle s'affiche." });
    try {
      const p = await phonePosition();
      focusOn(p);
      pickOnMap({ lat: p.lat, lon: p.lon });
      setOnsiteMsg({ ok: p.accuracyM === null || p.accuracyM <= LOW_ACCURACY_M, text: `Point GPSGM capté sur place (${accuracyText(p.accuracyM)}). Le formulaire se remplit automatiquement ; corrigez si besoin puis « ${SAVE_POINT} ». Placez-vous ensuite devant chaque ruche pour capter son point GPSR.` });
    } catch (e) { setOnsiteMsg({ ok: false, text: e.message }); }
    setLocating(false);
  };
  const siteObs = point?.id ? observations.filter((o) => o.siteId === point.id) : [];
  const siteSel = useSelection(sites.map((x) => x.id));
  const obsSel = useSelection(siteObs.map((x) => x.id));

  return (
    <section className="pcms-panel">
      <p className="pcms-panel-title">1. Données terrestres — carte GPSGM</p>
      <h2 className="tt-part">I. Captage</h2>
      <h3 className="tt-sub">A. Point GPSGM : captage du point GPS du rucher lui-même</h3>
      <p className="pcms-hint">GPSGM : point GPS géo-météorologique. Un clic sur la carte = un point ; chaque point réunit ses données GPS, ses données géologiques et ses observations météo. Les coordonnées exactes restent internes.</p>
      <div className="gm-capture-modes">
        <div className="gm-capture-mode">
          <p className="gm-capture-mode-title">Captage sur place</p>
          <p className="gm-capture-mode-text">En arrivant au rucher, captez le point GPSGM global. Placez-vous ensuite devant chaque ruche pour capter son point GPSR.</p>
          <button type="button" className="pcms-btn gm-capture-big" disabled={locating} onClick={captureOnSite}>{locating ? "Localisation en cours…" : "Capter point GPSGM"}</button>
        </div>
        <div className="gm-capture-mode">
          <p className="gm-capture-mode-title">Captage hors site</p>
          <p className="gm-capture-mode-text">Vous êtes à la maison et connaissez l&apos;adresse ou l&apos;emplacement du rucher : vous pouvez capter le point GPSGM à distance (recherche ci-dessous, clic sur la carte ou coordonnées). La position du téléphone n&apos;est pas utilisée.</p>
        </div>
      </div>
      {onsiteMsg && <p className={onsiteMsg.ok ? "pcms-notice" : "pcms-error"} role={onsiteMsg.ok ? "status" : "alert"}>{onsiteMsg.text}</p>}
      <GpsgmMap sites={sites} selectedId={point?.id || null} draft={point} onPick={pickOnMap} onSelect={openSite} hives={snap.hives || []} focus={focus} />
      {point ? (
        <div className="tt-map-actions" data-testid="gpsgm-point">
          {/* Enregistrement directement sous la carte, puis l'unique formulaire du point. */}
          <ModeBar mode={pointMode.mode} busy={busy} dirty={gpsDirty} saveLabel={SAVE_POINT} editLabel="Modifier le point"
            onEdit={pointMode.edit} onSave={savePoint}
            onCancel={() => {
              if (pointMode.mode === "create") { closePoint(); return; }
              if (gpsDirty && !window.confirm("Annuler les modifications non enregistrées du point ?")) return;
              setPoint(joinParts(base, point)); setPointMsg(null); pointMode.view();
            }}
            onReset={() => { if (!window.confirm("Réinitialiser la saisie du nouveau point (coordonnées conservées) ?")) return; setPoint(emptyPoint(point)); setPointMsg(null); }}
            deleteSlot={point.id ? <DeleteButton kind="site" id={point.id} ctx={{ ...del, done: (m) => { openPoint(null); del.done(m); } }} /> : null}
            extra={<button type="button" className="pcms-btn" disabled={busy} onClick={closePoint}>← Fermer</button>} />
          {pointMsg && <p className={pointMsg.ok ? "pcms-notice" : "pcms-error"} role={pointMsg.ok ? "status" : "alert"}>{pointMsg.text}</p>}
          <ModeFieldset mode={pointMode.mode}>
            <div className="gm-box tt-capture" data-state={capture?.state || "idle"}>
              <div className="pcms-actions" style={{ marginTop: 0, alignItems: "center" }}>
                <p className="pcms-section-title" style={{ margin: 0, flex: "1 1 auto" }}>Captage automatique du point (altitude, relief, climat, météo)</p>
                <button type="button" className="pcms-btn gm-mini" disabled={!pointCoords() || capture?.state === "loading"}
                  onClick={() => { const c = pointCoords(); if (c) capturePoint(c.lat, c.lon); }}>{capture?.state === "loading" ? "Captage…" : "Capter altitude, relief et météo"}</button>
              </div>
              <p className={capture?.state === "error" ? "pcms-error" : capture?.state === "ok" ? "pcms-notice" : "pcms-hint"} role="status" aria-live="polite" data-testid="gpsgm-capture-state">
                {capture?.text || (point.terrain ? "Données captées enregistrées avec ce point." : "Le captage démarre au clic sur la carte ; il peut aussi être relancé ici après une saisie des coordonnées.")}
              </p>
              {point.terrain && (
                <dl className="tt-captured" data-testid="gpsgm-captured">
                  <dt>Altitude et relief (1 km)</dt><dd>{reliefSummary(point.terrain.relief) || "—"}</dd>
                  <dt>Climat (12 derniers mois)</dt><dd>{point.terrain.climate ? climateText(point.terrain.climate) : "—"}</dd>
                  <dt>Météo au moment du captage</dt><dd>{point.terrain.weather ? `${weatherSummary(point.terrain.weather)}${point.terrain.weather.time ? ` — ${point.terrain.weather.time.replace("T", " à ")}` : ""}` : "—"}{point.terrain.weather?.source ? <span className="pcms-hint"> Source : {point.terrain.weather.source}. Le calque Windy ne peut pas être lu par la page.</span> : null}</dd>
                  {point.terrain.address ? <><dt>Adresse approximative (interne)</dt><dd>{point.terrain.address}</dd></> : null}
                </dl>
              )}
            </div>
            <GpsgmPointForm value={point} onChange={setPoint} Field={Field} />
          </ModeFieldset>
        </div>
      ) : null}

      <div className="pcms-actions" style={{ margin: "14px 0 8px", alignItems: "center" }}>
        <p className="pcms-section-title" style={{ margin: 0, flex: "1 1 auto" }}>Points GPSGM ({sites.length})</p>
        <button type="button" className="pcms-btn gm-mini" onClick={() => { if (pointDirty && !window.confirm("Des modifications du point ouvert ne sont pas enregistrées. Continuer ?")) return; setObs(null); const fresh = emptyPoint(); openPoint(fresh); }}>+ Saisir un point par ses coordonnées</button>
      </div>
      {sites.length > 0 && <SelectionBar kind="site" s={siteSel} total={sites.length} ctx={del} />}
      {sites.length > 0 ? (
        <div className="gm-scroll"><table className="gm-table gm-cards">
          <thead><tr><th><span className="sr-only">Sélection</span></th><th>N°</th><th>Point</th><th>GPS (interne)</th><th>Altitude</th><th>Commune · lieu-dit</th><th>Ruches</th><th>Observations</th><th>Récoltes</th><th /></tr></thead>
          <tbody>{sites.map((s, i) => (
            <tr key={s.id} aria-selected={point?.id === s.id}>
              <td data-label="Sélection"><RowCheck s={siteSel} id={s.id} label={s.name} /></td>
              <td data-label="N°">{i + 1}</td>
              <td data-label="Point"><b>{s.name}</b>{s.apiary?.displayName ? <div className="pcms-hint">{s.apiary.displayName}</div> : null}</td>
              <td data-label="GPS" dir="ltr" className="gm-num">{s.lat}, {s.lon}</td>
              <td data-label="Altitude">{s.altitudeM != null ? `${s.altitudeM} m` : "—"}</td>
              <td data-label="Commune">{[s.apiary?.commune, s.apiary?.place].filter(Boolean).join(" · ") || "—"}</td>
              <td data-label="Ruches">{(snap.hives || []).filter((h) => h.siteId === s.id).length}</td>
              <td data-label="Observations">{observations.filter((o) => o.siteId === s.id).length}</td>
              <td data-label="Récoltes">{usedBy(s)}</td>
              <td className="hf-row-actions"><button type="button" className="pcms-btn gm-mini" onClick={() => { openSite(s.id); requestAnimationFrame(() => document.querySelector(".gm-root .hf-map")?.scrollIntoView?.({ block: "start", behavior: "smooth" })); }}>Consulter / modifier</button><DeleteButton kind="site" id={s.id} ctx={del} /></td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p className="pcms-analysis-empty">Aucun point : cliquez sur la carte ou saisissez des coordonnées.</p>}


      <h3 className="tt-sub">B. Captage des ruches une par une (GPSR)</h3>
      {point?.id && sites.some((s) => s.id === point.id) ? (
        <HivePanel site={sites.find((s) => s.id === point.id)} hives={snap.hives || []} harvests={snap.harvests || []} run={run} onFocus={(pt) => { focusOn(pt); requestAnimationFrame(() => document.querySelector(".gm-root .hf-map")?.scrollIntoView?.({ block: "start", behavior: "smooth" })); }} />
      ) : (
        <p className="pcms-analysis-empty">{point ? "Enregistrez d'abord le point GPSGM du rucher : ses ruches se captent ensuite ici." : "Ouvrez un rucher (« Consulter / modifier » dans la liste ci-dessus) pour capter ses ruches."}</p>
      )}

      <h2 className="tt-part">II. Synthèse suite au captage du point GPSGM du rucher</h2>
      {point ? (
        <div data-testid="gpsgm-synthese">
          {/* En édition, « Enregistrer » et « Annuler » sont à la fin du formulaire. */}
          {point.id ? synthMode === "view" && (
            <ModeBar mode="view" editLabel="Modifier les informations du rucher" onEdit={() => { setSynthMsg(null); synthEdit.edit(); }} />
          ) : <p className="pcms-hint">Remplie par le captage. Enregistrez d&apos;abord le point GPSGM (partie I) ; la synthèse s&apos;enregistre ensuite à la fin du formulaire, séparément.</p>}
          <ModeFieldset mode={synthMode}>
            <GpsgmSynthesisForm value={point} onChange={setPoint} ApiarySheet={ApiarySheet} Field={Field} />
          </ModeFieldset>
        </div>
      ) : <p className="pcms-analysis-empty">Captez un point ou ouvrez un rucher de la liste pour voir sa synthèse.</p>}
      {point?.id && (
        <div className="gm-box">
          <div className="pcms-actions" style={{ marginTop: 0, alignItems: "center" }}>
            <p className="pcms-section-title" style={{ margin: 0, flex: "1 1 auto" }}>Observations météo — {point.name} ({siteObs.length})</p>
            <button type="button" className="pcms-btn gm-mini" onClick={() => setObs(emptyObs(point.id))}>+ Ajouter une observation</button>
            {point.terrain?.weather && <button type="button" className="pcms-btn gm-mini" onClick={() => setObs(observationFromWeather(point.id, point.terrain.weather))}>+ Observation depuis la météo du captage</button>}
          </div>
          {siteObs.length > 1 && <SelectionBar kind="observation" s={obsSel} total={siteObs.length} ctx={del} noAll />}
          {siteObs.length > 0 ? (
            <div className="gm-scroll"><table className="gm-table gm-cards">
              <thead><tr><th><span className="sr-only">Sélection</span></th><th>Date</th><th>Heure</th><th>Conditions</th><th>Temp.</th><th>Humidité</th><th>Pluie</th><th>Vent</th><th>Récoltes</th><th /></tr></thead>
              <tbody>{siteObs.map((o) => (
                <tr key={o.id}>
                  <td data-label="Sélection"><RowCheck s={obsSel} id={o.id} label={`observation du ${fmtDate(o.date)}`} /></td>
                  <td data-label="Date">{fmtDate(o.date)}</td>
                  <td data-label="Heure">{o.time || o.period || "—"}</td>
                  <td data-label="Conditions">{o.conditions || "—"}</td>
                  <td data-label="Temp.">{o.temperatureC != null ? `${o.temperatureC} °C` : "—"}</td>
                  <td data-label="Humidité">{o.humidityPct != null ? `${o.humidityPct} %` : "—"}</td>
                  <td data-label="Pluie">{o.rainMm != null ? `${o.rainMm} mm` : "—"}</td>
                  <td data-label="Vent">{[o.windKmh != null ? `${o.windKmh} km/h` : "", o.windDir, o.intensity].filter(Boolean).join(" ") || "—"}</td>
                  <td data-label="Récoltes">{obsUse(o)}</td>
                  <td className="hf-row-actions"><button type="button" className="pcms-btn gm-mini" onClick={() => setObs(Object.fromEntries(Object.entries({ ...emptyObs(point.id), ...o }).map(([k, v]) => [k, v === null ? "" : v])))}>Modifier</button><DeleteButton kind="observation" id={o.id} ctx={del} /></td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : <p className="pcms-hint">Aucune observation pour ce point.</p>}
          {obs && <ObservationForm value={obs} onChange={setObs} onSave={saveObs} onCancel={() => setObs(null)} busy={busy} Field={Field} />}
          <HarvestWeatherForm key={point.id} snap={snap} siteId={point.id} run={run} Field={Field} />
        </div>
      )}
      {observations.length > 0 && (
        <div className="pcms-actions" style={{ alignItems: "center" }}>
          <span className="pcms-hint" style={{ margin: 0 }}>{observations.length} observation(s) météo, tous points confondus.</span>
          <DeleteAllButton kind="observation" ctx={del} label="Tout supprimer (observations)" />
        </div>
      )}

      {readings.length > 0 && (
        <details className="gm-box">
          <summary className="pcms-section-title" style={{ cursor: "pointer" }}>Anciens relevés météo automatiques ({readings.length})</summary>
          <p className="pcms-hint">Relevés obtenus avant le passage à la saisie manuelle. Un relevé rattaché à une récolte est conservé comme preuve.</p>
          <div className="gm-scroll"><table className="gm-table gm-cards">
            <thead><tr><th>Date</th><th>Lieu</th><th>Météo</th><th>Récolte</th><th /></tr></thead>
            <tbody>{readings.map((r) => (
              <tr key={r.id}>
                <td data-label="Date">{new Date(r.takenAt).toLocaleString("fr-FR")}</td>
                <td data-label="Lieu">{r.place || "—"}</td>
                <td data-label="Météo">{r.weather} {r.temperatureC != null ? `${r.temperatureC} °C` : ""}</td>
                <td data-label="Récolte">{r.harvestId ? "rattaché" : "—"}</td>
                <td className="hf-row-actions"><DeleteButton kind="reading" id={r.id} ctx={del} /></td>
              </tr>
            ))}</tbody>
          </table></div>
          <DeleteAllButton kind="reading" ctx={del} label="Tout supprimer (relevés)" />
        </details>
      )}

      {point && (
        <div className="gm-box" data-testid="rucher-fin">
          <div className="pcms-actions" style={{ marginTop: 0 }}>
            <button type="button" className="pcms-btn pcms-btn-primary" disabled={busy || !point.id || !(synthDirty || obs)} onClick={saveInformation}>{busy ? "Enregistrement…" : SAVE_INFO}</button>
            {point.id && synthMode === "edit" && <button type="button" className="pcms-btn" disabled={busy} onClick={cancelSynthesis}>Annuler</button>}
            {synthDirty && <span className="pcms-hint gm-dirty" role="status">Modifications non enregistrées</span>}
          </div>
          <p className="pcms-hint" style={{ margin: 0 }}>{!point.id ? "Enregistrez d'abord la localisation globale du rucher (partie I)." : synthDirty || obs ? "Enregistre la partie II et l'observation météo ouverte. Le point GPS n'est pas modifié." : "Aucune modification à enregistrer."}</p>
          {synthMsg && <p className={synthMsg.ok ? "pcms-notice" : "pcms-error"} role={synthMsg.ok ? "status" : "alert"}>{synthMsg.text}</p>}
        </div>
      )}
    </section>
  );
}
