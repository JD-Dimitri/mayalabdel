"use client";
// V9.1-04 (§033-§040) — ruches GPSR : captage sur place, liste du rucher, rattachement aux récoltes.
// Les ruches appartiennent à un rucher GPSGM. Aucune météo par ruche. Coordonnées réservées à Admin.
import { Fragment, useState } from "react";

const r6 = (n) => Math.round(Number(n) * 1e6) / 1e6;
const fmt = (iso) => (iso ? new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—");
export const LOW_ACCURACY_M = 30;

/**
 * Position actuelle du téléphone (§040) : haute précision, jamais une position en cache,
 * jamais inventée. Résout { lat, lon, accuracyM, capturedAt } ou rejette avec un message clair.
 */
export function phonePosition() {
  return new Promise((resolve, reject) => {
    if (typeof window !== "undefined" && !window.isSecureContext) return reject(new Error("La localisation exige une connexion sécurisée (HTTPS)."));
    if (typeof navigator === "undefined" || !navigator.geolocation) return reject(new Error("Localisation indisponible sur cet appareil : saisissez les coordonnées ou touchez la carte."));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({
        lat: r6(p.coords.latitude), lon: r6(p.coords.longitude),
        accuracyM: Number.isFinite(p.coords.accuracy) ? Math.round(p.coords.accuracy) : null,
        capturedAt: new Date(p.timestamp || Date.now()).toISOString(),
      }),
      (err) => reject(new Error(err?.code === 1 ? "Localisation refusée : autorisez la position pour ce site dans les réglages du navigateur, puis recommencez."
        : err?.code === 3 ? "Délai dépassé : le GPS n'a pas répondu. Vérifiez qu'il est activé, placez-vous à découvert et recommencez."
          : "Position indisponible (GPS désactivé ou signal insuffisant).")),
      { enableHighAccuracy: true, timeout: 25000, maximumAge: 0 },
    );
  });
}
export const accuracyText = (m) => (m === null || m === undefined ? "précision non fournie par l'appareil" : `précision ± ${m} m`);

function HiveForm({ value, onChange, onSave, onCancel, busy }) {
  const v = value;
  const bind = (k) => ({ className: "pcms-input", value: v[k] ?? "", onChange: (e) => onChange({ ...v, [k]: e.target.value, ...(k === "lat" || k === "lon" ? { source: "saisie", accuracyM: "" } : {}) }) });
  return (
    <div className="gm-box" data-testid="gpsr-form">
      <p className="pcms-section-title">{v.id ? `Ruche ${v.code}` : "Nouvelle ruche GPSR"}</p>
      <div className="pcms-form-grid">
        <label className="pcms-field"><span className="pcms-label"><b>Nom ou numéro</b></span><input {...bind("name")} placeholder="ex. Ruche 4, Tronc du letchi" /></label>
        <label className="pcms-field"><span className="pcms-label"><b>Latitude</b> *</span><input {...bind("lat")} inputMode="decimal" dir="ltr" placeholder="-21.123456" /></label>
        <label className="pcms-field"><span className="pcms-label"><b>Longitude</b> *</span><input {...bind("lon")} inputMode="decimal" dir="ltr" placeholder="55.123456" /></label>
        <label className="pcms-field"><span className="pcms-label"><b>État</b></span>
          <select className="pcms-select" value={v.status || "active"} onChange={(e) => onChange({ ...v, status: e.target.value })}><option value="active">en service</option><option value="retiree">retirée</option></select>
        </label>
      </div>
      <p className={v.source === "telephone" && Number(v.accuracyM) > LOW_ACCURACY_M ? "pcms-error" : "pcms-hint"}>
        {v.source === "telephone" ? `Position du téléphone captée le ${fmt(v.capturedAt)} — ${accuracyText(v.accuracyM === "" ? null : Number(v.accuracyM))}${Number(v.accuracyM) > LOW_ACCURACY_M ? " : précision faible, recaptez à découvert si possible." : "."}` : "Coordonnées saisies à la main."}
      </p>
      <div className="pcms-actions">
        <button type="button" className="pcms-btn pcms-btn-primary" disabled={busy} onClick={onSave}>{busy ? "Enregistrement…" : "Valider la ruche"}</button>
        <button type="button" className="pcms-btn" disabled={busy} onClick={onCancel}>Annuler</button>
      </div>
    </div>
  );
}

/** Ruches d'un rucher GPSGM : captage sur place, liste, historique (onglet « 1. Données terrestres »). */
export function HivePanel({ site, hives, harvests, run, onFocus }) {
  const list = hives.filter((h) => h.siteId === site.id);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [msg, setMsg] = useState(null);
  const [histId, setHistId] = useState(null);
  const used = (id) => harvests.filter((x) => (x.hives?.visited || []).includes(id) || (x.hives?.harvested || []).includes(id)).length;

  const capture = async (base) => {
    if (locating) return; // double clic
    setLocating(true); setMsg({ ok: true, text: "Localisation du téléphone en cours… Placez-vous devant la ruche et acceptez la demande d'autorisation." });
    try {
      const p = await phonePosition();
      setForm({ ...(base || { siteId: site.id, name: `Ruche ${list.length + 1}`, status: "active" }), lat: String(p.lat), lon: String(p.lon), accuracyM: p.accuracyM ?? "", capturedAt: p.capturedAt, source: "telephone" });
      setMsg({ ok: p.accuracyM === null || p.accuracyM <= LOW_ACCURACY_M, text: `Point GPSR capté (${accuracyText(p.accuracyM)}). Vérifiez puis « Valider la ruche ».` });
      onFocus?.({ lat: p.lat, lon: p.lon });
    } catch (e) { setMsg({ ok: false, text: e.message }); }
    setLocating(false);
  };
  const save = async () => {
    if (!form || busy) return;
    setBusy(true);
    const payload = { ...form, siteId: site.id, accuracyM: form.accuracyM === "" ? null : form.accuracyM };
    const r = await run("saveHive", payload, form.id ? `Ruche ${form.code} enregistrée.` : "Ruche enregistrée.", undefined, (m) => setMsg({ ok: false, text: `Enregistrement refusé : ${m}` }));
    setBusy(false);
    if (r) { setForm(null); setMsg({ ok: true, text: form.id ? `Ruche ${r.code} enregistrée.` : `Ruche ${r.code} enregistrée. Placez-vous devant la ruche suivante et captez de nouveau.` }); }
  };
  const remove = async (h) => {
    if (!window.confirm(`Supprimer définitivement la ruche ${h.code}${h.name ? ` (${h.name})` : ""} ?\n\nUne ruche citée par une récolte ne peut pas être supprimée : passez-la à l'état « retirée ».`)) return;
    await run("deleteHive", { id: h.id }, `Ruche ${h.code} supprimée.`, undefined, (m) => setMsg({ ok: false, text: m }));
  };
  const edit = (h) => setMsg(null) || setForm({ id: h.id, code: h.code, siteId: site.id, name: h.name || "", status: h.status, lat: String(h.lat), lon: String(h.lon), accuracyM: h.accuracyM ?? "", capturedAt: h.capturedAt, source: h.source });

  return (
    <div className="gm-box" data-testid="gpsr-panel">
      <div className="pcms-actions" style={{ marginTop: 0, alignItems: "center" }}>
        <p className="pcms-section-title" style={{ margin: 0, flex: "1 1 auto" }}>Liste des ruches du rucher — {site.name} ({list.length})</p>
      </div>
      <p className="pcms-hint">GPSR : position stricte de chaque ruche (repères verts sur la carte). Aucune météo par ruche : la météo reste celle du point GPSGM. Coordonnées réservées à l&apos;administration.</p>
      <div className="gm-capture-modes">
        <div className="gm-capture-mode">
          <p className="gm-capture-mode-title">Captage sur place</p>
          <p className="gm-capture-mode-text">Placez-vous devant la ruche, captez, validez, puis passez à la ruche suivante.</p>
          <button type="button" className="pcms-btn gm-capture-big" disabled={locating || busy} onClick={() => capture(null)}>{locating ? "Localisation en cours…" : "Capter point GPSR sur place"}</button>
        </div>
        <div className="gm-capture-mode">
          <p className="gm-capture-mode-title">Saisie hors site</p>
          <p className="gm-capture-mode-text">Coordonnées connues : saisissez-les sans utiliser la position du téléphone.</p>
          <button type="button" className="pcms-btn gm-capture-big" disabled={busy} onClick={() => setForm({ siteId: site.id, name: `Ruche ${list.length + 1}`, status: "active", lat: "", lon: "", accuracyM: "", source: "saisie" })}>+ Saisir une ruche par ses coordonnées</button>
        </div>
      </div>
      {msg && <p className={msg.ok ? "pcms-notice" : "pcms-error"} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
      {form && <HiveForm value={form} onChange={setForm} onSave={save} onCancel={() => setForm(null)} busy={busy} />}
      {list.length > 0 ? (
        <div className="gm-scroll"><table className="gm-table gm-cards gpsr-table">
          <thead><tr><th>Identifiant</th><th>Nom ou numéro</th><th>Latitude</th><th>Longitude</th><th>Précision</th><th>Captage</th><th>État</th><th>Récoltes</th><th /></tr></thead>
          <tbody>{list.map((h) => (
            <Fragment key={h.id}>
              <tr>
                <td data-label="Identifiant" className="gpsr-nowrap"><b dir="ltr">{h.code}</b></td>
                <td data-label="Nom">{h.name || "—"}</td>
                <td data-label="Latitude" dir="ltr" className="gm-num gpsr-nowrap">{h.lat}</td>
                <td data-label="Longitude" dir="ltr" className="gm-num gpsr-nowrap">{h.lon}</td>
                <td data-label="Précision">{h.accuracyM != null ? `± ${h.accuracyM} m` : h.source === "saisie" ? "saisie" : "—"}</td>
                <td data-label="Captage" className="gpsr-nowrap">{fmt(h.capturedAt)}</td>
                <td data-label="État" className="gpsr-nowrap">{h.status === "retiree" ? "retirée" : "en service"}</td>
                <td data-label="Récoltes">{used(h.id)}</td>
                <td className="hf-row-actions gpsr-actions">
                  <button type="button" className="pcms-btn gm-mini" onClick={() => onFocus?.({ lat: h.lat, lon: h.lon })}>Voir sur la carte</button>
                  <button type="button" className="pcms-btn gm-mini" onClick={() => edit(h)}>Modifier</button>
                  <button type="button" className="pcms-btn gm-mini" disabled={locating} onClick={() => capture({ id: h.id, code: h.code, siteId: site.id, name: h.name || "", status: h.status })}>Recapter</button>
                  <button type="button" className="pcms-btn gm-mini" aria-expanded={histId === h.id} onClick={() => setHistId(histId === h.id ? null : h.id)}>Historique ({(h.positions || []).length})</button>
                  <button type="button" className="pcms-btn gm-mini" onClick={() => remove(h)}>Supprimer</button>
                </td>
              </tr>
              {histId === h.id && (
                <tr><td colSpan={9}>
                  {(h.positions || []).length ? (
                    <ul className="gpsr-history" style={{ margin: 0, paddingInlineStart: 18, whiteSpace: "normal" }}>{[...h.positions].reverse().map((p, i) => <li key={i} dir="ltr">{p.lat}, {p.lon} — {p.accuracyM != null ? `± ${p.accuracyM} m` : p.source || "saisie"} — captée le {fmt(p.capturedAt)}, remplacée le {fmt(p.replacedAt)}</li>)}</ul>
                  ) : <p className="pcms-hint">Aucune position antérieure : la ruche n&apos;a jamais été déplacée.</p>}
                </td></tr>
              )}
            </Fragment>
          ))}</tbody>
        </table></div>
      ) : <p className="pcms-hint">Aucune ruche pour ce rucher.</p>}
    </div>
  );
}

/** Ruches d'une récolte (§037) : visitées et effectivement récoltées, sélection multiple. */
export function HarvestHives({ harvest, sites, hives, run, onCounts }) {
  const [vis, setVis] = useState(() => new Set(harvest?.hives?.visited || []));
  const [har, setHar] = useState(() => new Set(harvest?.hives?.harvested || []));
  const [busy, setBusy] = useState(false);
  if (!harvest) return <p className="pcms-hint">Enregistrez d&apos;abord la récolte (brouillon) pour choisir ses ruches.</p>;
  const relevant = hives.filter((h) => sites.some((s) => s.id === h.siteId) && (h.status !== "retiree" || vis.has(h.id) || har.has(h.id)));
  if (!relevant.length) return <p className="pcms-hint">Aucune ruche GPSR pour ces ruchers : captez-les dans « 1. Données terrestres ». Les récoltes sans ruches restent valables.</p>;
  const toggle = (set, setter, id, on) => { const n = new Set(set); if (on) n.add(id); else n.delete(id); setter(n); };
  const save = async () => {
    setBusy(true);
    const r = await run("setHarvestHives", { harvestId: harvest.id, visited: [...vis], harvested: [...har] }, "Ruches de la récolte enregistrées.");
    setBusy(false);
    if (r) { setVis(new Set(r.visited)); setHar(new Set(r.harvested)); }
  };
  const visitedCount = new Set([...vis, ...har]).size;
  return (
    <div className="gm-box" data-testid="harvest-hives">
      <p className="pcms-section-title">Ruches de la récolte</p>
      <div className="gm-scroll"><table className="gm-table gm-cards">
        <thead><tr><th>Ruche</th><th>Rucher</th><th>Visitée</th><th>Récoltée</th></tr></thead>
        <tbody>{relevant.map((h) => (
          <tr key={h.id}>
            <td data-label="Ruche"><b dir="ltr">{h.code}</b>{h.name ? ` — ${h.name}` : ""}{h.status === "retiree" ? " (retirée)" : ""}</td>
            <td data-label="Rucher">{sites.find((s) => s.id === h.siteId)?.name || "—"}</td>
            <td data-label="Visitée"><input type="checkbox" aria-label={`${h.code} visitée`} checked={vis.has(h.id) || har.has(h.id)} disabled={har.has(h.id)} onChange={(e) => toggle(vis, setVis, h.id, e.target.checked)} /></td>
            <td data-label="Récoltée"><input type="checkbox" aria-label={`${h.code} récoltée`} checked={har.has(h.id)} onChange={(e) => toggle(har, setHar, h.id, e.target.checked)} /></td>
          </tr>
        ))}</tbody>
      </table></div>
      <p className="pcms-hint">Sélection : {visitedCount} ruche(s) visitée(s), dont {har.size} récoltée(s). Une ruche récoltée est comptée comme visitée. Aucune quantité individuelle n&apos;est calculée.</p>
      <div className="pcms-actions">
        <button type="button" className="pcms-btn pcms-btn-primary" disabled={busy} onClick={save}>{busy ? "Enregistrement…" : "Enregistrer les ruches de la récolte"}</button>
        {onCounts && <button type="button" className="pcms-btn" onClick={() => onCounts(visitedCount, har.size)}>Reporter ces nombres dans « Ruches visitées / productives »</button>}
      </div>
    </div>
  );
}
