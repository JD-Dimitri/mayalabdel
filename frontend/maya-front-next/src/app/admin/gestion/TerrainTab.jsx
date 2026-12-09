"use client";
// Onglet « 1. Données terrestres » (V4, 08/12/2026).
//
// Une seule carte GPSGM (géographie Google + calque météo Windy superposés et
// synchronisés : même centre, même zoom). Un clic = un point. Chaque point
// porte trois ensembles d'informations :
//   1. GPS (point exact interne, nom du point, nom du rucher, commune, secteur, lieu-dit) ;
//   2. données géologiques (relief, forêt et environnement, chemins et accès) ;
//   3. observations météo (entités datées, modifiables, supprimables ; une
//      récolte en choisit une explicitement dans « 2. Descriptions des récoltes »).
import { useState } from "react";
import { GpsgmMap, GpsgmPointForm, CONDITIONS, SEASONS } from "./HarvestFlow";
import { DeleteButton, DeleteAllButton, SelectionBar, RowCheck, useSelection } from "./Deletion";
import { ModeBar, ModeFieldset, useEditMode } from "./EditMode";

// ── Static Google Maps image with point overlay ──
function StaticMapImage({ lat, lon, altitude, zoom = 14, width = 400, height = 280 }) {
  const key = encodeURIComponent(`${lat},${lon}`);
  const mapUrl = `https://maps.google.com/maps?q=${key}&z=${zoom}&t=k&output=embed`;
  return (
    <div className="gm-box" style={{ marginTop: 20, borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(217,163,95,.35)' }}>
      <div className="pcms-section-title" style={{ margin: 0, background: '#000', color: '#fff', padding: '8px 12px', fontSize: '14px', letterSpacing: '.1em', textTransform: 'uppercase' }}>Point GPSGM — Carte</div>
      <iframe src={mapUrl} width={width} height={height} style={{ border: 0, width: '100%', height: height }} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
      <div style={{ padding: 10, background: '#0b0b0b', fontFamily: 'monospace', color: '#f4c77c', fontSize: '13px', borderBottomLeftRadius: 6, borderBottomRightRadius: 6 }}>
        <div>Lat: {lat}</div>
        <div>Lon: {lon}</div>
        {altitude && <div>Alt: {altitude} m</div>}
      </div>
    </div>
  );
}

// ── Formulaire de saisie manuelle des coordonnées GPS ──
function ManualGpsForm({ point, setPoint, onSave, onCancel, sites, busy }) {
  const v = point || { name: "", lat: "", lon: "", altitudeM: "", note: "", geo: { publish: "approx" }, apiary: {} };
  const bind = (k, patch = {}) => ({
    className: "pcms-input",
    value: v[k] ?? "",
    onChange: (e) => setPoint({ ...v, [k]: e.target.value }),
    ...patch,
  });
  const setGeo = (k, x) => setPoint({ ...v, geo: { ...v.geo, [k]: x } });
  const setApiary = (k, x) => setPoint({ ...v, apiary: { ...v.apiary, [k]: x } });

  return (
    <div className="gm-box" style={{ marginTop: 20 }}>
      <div className="pcms-actions" style={{ alignItems: "center", gap: 10, marginBottom: 12 }}>
        <p className="pcms-section-title" style={{ margin: 0, flex: 1 }}>Saisie manuelle des coordonnées GPS</p>
        <button type="button" className="pcms-btn" onClick={onCancel}>← Retour</button>
        <button type="button" className="pcms-btn pcms-btn-danger" onClick={() => { if (window.confirm("Supprimer ce point GPSGM ?")) onCancel(); }}>✕ Supprimer</button>
      </div>
      <div className="pcms-form-grid">
        <Field label="Nom du point (interne)" required><input {...bind("name")} placeholder="ex. Rucher des Hauts" /></Field>
        <Field label="Latitude (exacte, interne)" required><input {...bind("lat")} inputMode="decimal" placeholder="ex. -21.1234" /></Field>
        <Field label="Longitude (exacte, interne)" required><input {...bind("lon")} inputMode="decimal" placeholder="ex. 55.5678" /></Field>
        <Field label="Altitude (m)"><input {...bind("altitudeM")} inputMode="numeric" placeholder="ex. 150" /></Field>
        <Field label="Nom du rucher (affiché au client)"><input {...bind("apiary.displayName")} placeholder="ex. Rucher des Hauts" /></Field>
        <Field label="Commune"><input {...bind("apiary.commune")} placeholder="ex. Saint-André" /></Field>
        <Field label="Lieu-dit"><input {...bind("apiary.place")} placeholder="ex. Les Bruyères" /></Field>
      </div>
      <div className="pcms-form-grid" style={{ marginTop: 8 }}>
        <Field label="Précision de publication"><select className="pcms-select" value={v.geo?.publish || "approx"} onChange={(e) => setGeo("publish", e.target.value)}>
          <option value="approx">Approximatif (∼1 km) — recommandé</option>
          <option value="exact">Exact (GPS validé)</option>
          <option value="none">Aucun point montré au client</option>
        </select></Field>
      </div>
      <p className="pcms-hint">Les coordonnées seront enregistrées et affichées sur la carte ci-dessus.</p>
      <p className="pcms-actions" style={{ marginTop: 14, gap: 8 }}>
        <button type="button" className="pcms-btn pcms-btn-primary" disabled={busy || !v.lat || !v.lon} onClick={onSave}>{v.id ? "Mettre à jour le point" : "Enregistrer le point GPSGM"}</button>
        <button type="button" className="pcms-btn" onClick={onCancel}>Annuler</button>
      </p>
      {v.lat && v.lon && <StaticMapImage lat={v.lat} lon={v.lon} altitude={v.altitudeM} />}
    </div>
  );
}

const blank = (v) => (v === null || v === undefined ? "" : String(v));
const DIRECTIONS = ["N", "NE", "E", "SE", "S", "SO", "O", "NO", "Variable"];
const INTENSITIES = ["Calme", "Faible", "Modéré", "Fort", "Très fort", "Rafales"];
const PERIODS = ["Matin", "Midi", "Après-midi", "Soir", "Nuit", "Journée entière"];
const emptyObs = (siteId) => ({ siteId, date: "", time: "", period: "", conditions: "", temperatureC: "", humidityPct: "", rainMm: "", sunshine: "", windKmh: "", windDir: "", intensity: "", season: "", description: "", notes: "" });
const editable = (s) => ({ ...s, lat: blank(s.lat), lon: blank(s.lon), altitudeM: blank(s.altitudeM), note: s.note || "", geo: { publish: "approx", ...(s.geo || {}) }, apiary: s.apiary || {} });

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
  const { Field, ApiarySheet, del } = ui;
  const sites = snap.harvestSites || [];
  const observations = snap.observations || [];
  const readings = snap.weatherReadings || [];
  const [point, setPointState] = useState(null);
  // V5 — instantané de référence du point ouvert : sert à détecter les modifications non enregistrées.
  const [pointBase, setPointBase] = useState("");
  const setPoint = (p) => setPointState(p);
  const pointMode = useEditMode(!point?.id);
  const openPoint = (p) => { setPointState(p); setPointBase(p ? JSON.stringify(p) : ""); pointMode.view(); };
  const pointDirty = Boolean(point) && JSON.stringify(point) !== pointBase;
  const closePoint = () => {
    if (pointDirty && !window.confirm("Des modifications du point GPSGM ne sont pas enregistrées. Fermer sans enregistrer ?")) return;
    openPoint(null); setObs(null);
  };
  const [obs, setObs] = useState(null);
  const [busy, setBusy] = useState(false);
  const usedBy = (s) => snap.harvests.filter((h) => h.siteId === s.id || h.form?.siteId === s.id || (h.form?.varieties || []).some((r) => r.siteId === s.id)).length;
  const obsUse = (o) => snap.harvests.filter((h) => Object.values(h.form?.weatherObs || {}).includes(o.id) || Object.values(h.gpsgmWeather || {}).some((w) => w?.observationId === o.id)).length;
  const fmtDate = (d) => (d ? new Date(`${d}T12:00`).toLocaleDateString("fr-FR") : "—");

  const savePoint = async () => {
    setBusy(true);
    const r = await run("saveHarvestSite", { ...point, name: point.name || `Point GPSGM ${sites.length + 1}` }, "Point GPSGM enregistré (GPS, données géologiques).");
    setBusy(false);
    if (r) openPoint(editable(r));
  };
  const saveObs = async () => {
    setBusy(true);
    const r = await run("saveObservation", obs, obs.id ? "Observation météo modifiée." : "Observation météo ajoutée.");
    setBusy(false);
    if (r) setObs(null);
  };
  const siteObs = point?.id ? observations.filter((o) => o.siteId === point.id) : [];
  const siteSel = useSelection(sites.map((x) => x.id));
  const obsSel = useSelection(siteObs.map((x) => x.id));

  return (
    <section className="pcms-panel">
      <p className="pcms-panel-title">1. Données terrestres — carte GPSGM</p>
      <p className="pcms-hint">GPSGM : point GPS géo-météorologique. Un clic sur la carte = un point ; chaque point réunit ses données GPS, ses données géologiques et ses observations météo. Les coordonnées exactes restent internes.</p>
      <GpsgmMap sites={sites} selectedId={point?.id || null} draft={point}
        onPick={(pt) => {
          if (point && point.id && pointDirty && !window.confirm("Des modifications du point ouvert ne sont pas enregistrées. Créer un nouveau point à cet endroit ?")) return;
          setObs(null);
          if (point && !point.id) setPoint({ ...point, ...pt });
          else { const fresh = { name: "", lat: "", lon: "", altitudeM: "", note: "", geo: { publish: "approx" }, apiary: {} }; setPointBase(JSON.stringify(fresh)); setPointState({ ...fresh, ...pt }); }
        }}
        onSelect={(id) => { const s = sites.find((x) => x.id === id); if (!s) return; if (pointDirty && point?.id !== id && !window.confirm("Des modifications du point ouvert ne sont pas enregistrées. Ouvrir un autre point ?")) return; setObs(null); openPoint(editable(s)); }} />
      {point && (
        <div className="tt-map-actions">
          <ModeBar mode={pointMode.mode} busy={busy} dirty={pointDirty} saveLabel="Enregistrer le point GPSGM" editLabel="Modifier le point"
            onEdit={pointMode.edit} onSave={savePoint}
            onCancel={() => {
              if (pointMode.mode === "create") { closePoint(); return; }
              if (pointDirty && !window.confirm("Annuler les modifications non enregistrées du point ?")) return;
              setPointState(JSON.parse(pointBase)); pointMode.view();
            }}
            onReset={() => { if (pointDirty && !window.confirm("Réinitialiser la saisie du nouveau point (coordonnées conservées) ?")) return; setPointState({ name: "", lat: point.lat, lon: point.lon, altitudeM: "", note: "", geo: { publish: "approx" }, apiary: {} }); }}
            deleteSlot={point.id ? <DeleteButton kind="site" id={point.id} ctx={{ ...del, done: (m) => { openPoint(null); del.done(m); } }} /> : <button type="button" className="pcms-btn pcms-btn-danger" onClick={() => { if (window.confirm("Supprimer ce point GPSGM ?")) closePoint(); }}>✕ Supprimer</button>}
            extra={<button type="button" className="pcms-btn" onClick={closePoint}>← Retour</button>} />
          {pointMode.mode !== "view" && (
            <ManualGpsForm point={point} setPoint={setPointState} onSave={savePoint} onCancel={() => { if (pointMode.mode === "create") { closePoint(); return; } setPointState(JSON.parse(pointBase)); pointMode.view(); }} sites={sites} busy={busy} />
          )}
        </div>
      )}

      <div className="pcms-actions" style={{ margin: "14px 0 8px", alignItems: "center" }}>
        <p className="pcms-section-title" style={{ margin: 0, flex: "1 1 auto" }}>Points GPSGM ({sites.length})</p>
        <button type="button" className="pcms-btn gm-mini" onClick={() => { if (pointDirty && !window.confirm("Des modifications du point ouvert ne sont pas enregistrées. Continuer ?")) return; setObs(null); openPoint({ name: "", lat: "", lon: "", altitudeM: "", note: "", geo: { publish: "approx" }, apiary: {} }); }}>+ Saisir un point par ses coordonnées</button>
      </div>
      {sites.length > 0 && <SelectionBar kind="site" s={siteSel} total={sites.length} ctx={del} />}
      {sites.length > 0 ? (
        <div className="gm-scroll"><table className="gm-table gm-cards">
          <thead><tr><th><span className="sr-only">Sélection</span></th><th>N°</th><th>Point</th><th>GPS (interne)</th><th>Altitude</th><th>Commune · lieu-dit</th><th>Observations</th><th>Récoltes</th><th /></tr></thead>
          <tbody>{sites.map((s, i) => (
            <tr key={s.id} aria-selected={point?.id === s.id}>
              <td data-label="Sélection"><RowCheck s={siteSel} id={s.id} label={s.name} /></td>
              <td data-label="N°">{i + 1}</td>
              <td data-label="Point"><b>{s.name}</b>{s.apiary?.displayName ? <div className="pcms-hint">{s.apiary.displayName}</div> : null}</td>
              <td data-label="GPS" dir="ltr" style={{ fontFamily: "monospace" }}>{s.lat}, {s.lon}</td>
              <td data-label="Altitude">{s.altitudeM != null ? `${s.altitudeM} m` : "—"}</td>
              <td data-label="Commune">{[s.apiary?.commune, s.apiary?.place].filter(Boolean).join(" · ") || "—"}</td>
              <td data-label="Observations">{observations.filter((o) => o.siteId === s.id).length}</td>
              <td data-label="Récoltes">{usedBy(s)}</td>
              <td className="hf-row-actions"><button type="button" className="pcms-btn gm-mini" onClick={() => { if (pointDirty && point?.id !== s.id && !window.confirm("Des modifications du point ouvert ne sont pas enregistrées. Ouvrir un autre point ?")) return; setObs(null); openPoint(editable(s)); }}>Consulter / modifier</button><DeleteButton kind="site" id={s.id} ctx={del} /></td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p className="pcms-analysis-empty">Aucun point : cliquez sur la carte ou saisissez des coordonnées.</p>}

      {point && <ModeFieldset mode={pointMode.mode}><GpsgmPointForm value={point} onChange={setPoint} ApiarySheet={ApiarySheet} Field={Field} /></ModeFieldset>}
      {pointMode.mode === "view" && point.lat && point.lon && <StaticMapImage lat={point.lat} lon={point.lon} altitude={point.altitudeM} />}

      {point?.id && (
        <div className="gm-box">
          <div className="pcms-actions" style={{ marginTop: 0, alignItems: "center" }}>
            <p className="pcms-section-title" style={{ margin: 0, flex: "1 1 auto" }}>Observations météo — {point.name} ({siteObs.length})</p>
            <button type="button" className="pcms-btn gm-mini" onClick={() => setObs(emptyObs(point.id))}>+ Ajouter une observation</button>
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
    </section>
  );
}
