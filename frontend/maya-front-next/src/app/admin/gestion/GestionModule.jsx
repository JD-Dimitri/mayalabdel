"use client";

// Module de gestion des récoltes, références et codes (voir
// docs/GESTION_RECOLTES_CODES.md). Toute la logique métier est côté serveur
// (src/lib/gestion/service.mjs) ; cet écran ne fait qu'afficher et appeler
// /api/admin/gestion. L'onglet « Produits » reprend ProduitsGestion tel quel.

import { useCallback, useEffect, useMemo, useState } from "react";
import { serif, pcmsStyleSheet } from "@/cms/components/ProductForm/formStyles";
import ProduitsGestion from "./ProduitsGestion";
import { suggestColor, autoVarietyCode, normalizeName } from "@/lib/gestion/varietyColors.mjs";
import { productionStats, formatPercent, formatKg, formatDuration, ordinalFr, durationMinutes } from "@/lib/gestion/calc.mjs";

const TABS = [
  ["dashboard", "Tableau de bord"],
  ["recoltes", "Années & récoltes"],
  ["varietes", "Variétés"],
  ["analyses", "Analyses Eurofins"],
  ["produits", "Produits"],
  ["historique", "Historique"],
  ["parametres", "Paramètres"],
];

const css = `
  .gm-tabs { display:flex; flex-wrap:wrap; gap:8px; justify-content:center; margin:0 auto 28px; max-width:1040px; }
  .gm-tab { border:1px solid rgba(217,163,95,.35); background:transparent; color:rgba(244,199,124,.75); padding:8px 14px; font-size:15px; cursor:pointer; }
  .gm-tab[aria-selected=true] { background:#d9a35f; color:#0a0a0a; }
  .gm-kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:12px; margin-bottom:24px; }
  .gm-kpi { border:1px solid rgba(217,163,95,.2); padding:14px; }
  .gm-kpi b { display:block; color:#f4c77c; font-size:26px; font-weight:400; }
  .gm-kpi span { color:rgba(255,255,255,.5); font-size:12px; letter-spacing:.12em; text-transform:uppercase; }
  .gm-table { width:100%; border-collapse:collapse; font-size:15px; color:rgba(255,255,255,.85); }
  .gm-table th { text-align:left; color:rgba(217,163,95,.8); font-weight:400; font-size:12px; letter-spacing:.1em; text-transform:uppercase; padding:8px; border-bottom:1px solid rgba(217,163,95,.3); }
  .gm-table td { padding:8px; border-bottom:1px solid rgba(217,163,95,.1); vertical-align:top; }
  .gm-year { background:rgba(217,163,95,.12); color:#f4c77c; font-size:20px; letter-spacing:.12em; }
  .gm-harvest { background:rgba(255,255,255,.03); }
  .gm-scroll { overflow-x:auto; }
  .gm-chart { display:flex; gap:28px; flex-wrap:wrap; align-items:center; margin-bottom:20px; }
  .gm-legend { display:grid; gap:8px; font-size:15px; color:rgba(255,255,255,.85); }
  .gm-sw { display:inline-block; width:12px; height:12px; margin-right:8px; vertical-align:middle; border-radius:2px; }
  .gm-bar { display:flex; gap:2px; height:26px; margin:8px 0 22px; }
  .gm-bar div { height:100%; border-radius:2px; min-width:2px; }
  .gm-pill { font-family:monospace; color:#f4c77c; }
  .gm-tip { position:fixed; pointer-events:none; background:#161109; border:1px solid rgba(217,163,95,.5); color:#fff; padding:6px 10px; font-size:13px; z-index:400; }
  .gm-codes { background:rgba(217,163,95,.06); border:1px solid rgba(217,163,95,.4); padding:14px; margin:12px 0; font-family:monospace; font-size:14px; color:#f4c77c; max-height:260px; overflow:auto; }
  .gm-sci { display:block; font-style:italic; font-size:13px; color:rgba(255,255,255,.55); margin-left:20px; }
  .gm-cc { display:inline-block; margin-left:8px; font-size:11px; letter-spacing:.08em; border:1px solid rgba(217,163,95,.45); color:#f4c77c; padding:0 5px; border-radius:3px; vertical-align:middle; }
  .gm-steps { display:flex; flex-wrap:wrap; gap:6px 14px; list-style:none; padding:0; margin:0 0 14px; font-size:14px; color:rgba(255,255,255,.45); }
  .gm-steps li[aria-current=step] { color:#f4c77c; font-weight:700; } .gm-steps li.is-done { color:rgba(244,199,124,.7); }
  .gm-recap { border-left:3px solid #d9a35f; padding:4px 10px; margin:0 0 12px; }
  .gm-mini { font-size:12px; padding:2px 8px; margin-left:8px; }
  .gm-code-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:2px 12px; margin:4px 0; }
  .gm-yearsum td, .gm-yearsum th { cursor:pointer; }
  .gm-yearsum tr[aria-selected=true] td { background:rgba(217,163,95,.14); }
  @media (max-width:640px){ .gm-table { font-size:13px; } .pcms-panel { padding:16px; }
    .gm-rec > thead { display:none; } .gm-rec > tbody > tr, .gm-rec > tbody > tr > td { display:block; width:100%; }
    .gm-rec > tbody > tr > td { padding:4px 8px !important; border:0; } .gm-rec > tbody > tr > td:empty { display:none; }
    .gm-rec > tbody > tr.gm-harvest { padding:8px 0; border-top:1px solid rgba(217,163,95,.3); }
    .gm-harvest-form { max-width:100% !important; } .gm-codes { grid-template-columns:repeat(auto-fill,minmax(128px,1fr)) !important; font-size:12px; } }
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

function Field({ label, children }) {
  return (
    <label className="pcms-field" style={serif}>
      <span className="pcms-label">{label}</span>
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
      <svg width="200" height="200" viewBox="0 0 200 200" role="img" aria-label="Répartition des produits par variété">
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
            <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => act("issueCodes", { scopeType: "series", scopeId: s.id, perInstance: true })}>Générer un code client par produit</button>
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
                      <td>{i.codes.map((c) => <div key={c.id}>{c.hint} · {c.status === "active" ? "actif" : "révoqué"}</div>)}</td>
                      <td>{i.codes.reduce((n, c) => n + c.usageCount, 0)}</td>
                      <td>{last ? new Date(last).toLocaleString("fr-FR") : "—"}</td>
                      <td>{i.documentCount}</td>
                      <td><button type="button" className="pcms-btn" onClick={() => setOpen(open === i.id ? null : i.id)}>Voir</button></td>
                    </tr>,
                    open === i.id && (
                      <tr key={`${i.id}-d`}><td colSpan={7} className="pcms-hint">
                        Année {s.snapshot.year} · {ordinalFr(s.snapshot.harvestNumber)} récolte · variété {s.snapshot.varietyCode} · n° {i.serial} · {s.productType} {s.unitWeightG} g · créé le {new Date(i.createdAt).toLocaleDateString("fr-FR")}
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
function HarvestGenerator({ harvest, snap, run, onCodes }) {
  const varieties = snap.varieties.filter((v) => v.status === "active");
  const lineOf = (vid) => snap.lines.find((l) => l.harvestId === harvest.id && l.varietyId === vid);
  const [qty, setQty] = useState(() => Object.fromEntries(varieties.map((v) => [v.id, lineOf(v.id)?.quantity || ""])));
  const [weight, setWeight] = useState(() => Object.fromEntries(varieties.map((v) => [v.id, lineOf(v.id)?.unitWeightG || 50])));
  const [openList, setOpenList] = useState(true);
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
  const [ed, setEd] = useState(() => ({ number: blank(harvest.number), title: blank(harvest.title), date: blank(harvest.date).slice(0, 10), startTime: blank(harvest.startTime), endTime: blank(harvest.endTime), weather: blank(harvest.weather), temperatureC: blank(harvest.temperatureC), humidityPct: blank(harvest.humidityPct) }));
  const bindEd = (k) => ({ className: "pcms-input", value: ed[k], onChange: (e) => setEd({ ...ed, [k]: e.target.value }) });
  if (!varieties.length) return <p className="pcms-hint">Ajoutez d&apos;abord des variétés (onglet Variétés).</p>;
  return (
    <div style={{ margin: "6px 0 18px" }}>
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
              <Field label="Heure de début"><input {...bindEd("startTime")} type="time" /></Field>
              <Field label="Heure de fin"><input {...bindEd("endTime")} type="time" /></Field>
              <Field label="Météo"><input {...bindEd("weather")} /></Field>
              <Field label="Température (°C)"><input {...bindEd("temperatureC")} inputMode="decimal" /></Field>
              <Field label="Humidité relative (%)"><input {...bindEd("humidityPct")} inputMode="decimal" /></Field>
            </div>
            {locked && <p className="pcms-hint">Le numéro ne peut plus changer : des codes définitifs l&apos;utilisent.</p>}
            <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => run("updateHarvest", { id: harvest.id, ...ed, number: Number(ed.number) }, "Récolte modifiée.").then((r) => r && setEditing(false))}>Enregistrer la récolte</button>
          </div>
        )}
        <label style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontWeight: 700 }}>NOMBRE DE PRODUITS RÉCOLTÉS (/xxx)</span>
          <input className="pcms-input" inputMode="numeric" disabled={locked} value={declared} placeholder="ex. 345"
            onChange={(e) => setDeclared(e.target.value.replace(/\D/g, ""))} style={{ maxWidth: 120 }} />
        </label>
        {mismatch && <p className="pcms-error" style={{ margin: "6px 0 0" }}>La somme des variétés ({total}) ne correspond pas au nombre de produits récoltés ({declaredN}).</p>}
        {firstFilled && !mismatch && <p className="pcms-hint" style={{ margin: "6px 0 0" }}>Exemple de code : {firstFilled.code.toUpperCase()}001-{pad3(Number(qty[firstFilled.id]))}/{pad3(total)}</p>}
      </div>
      <table className="gm-table" style={{ maxWidth: 560 }}>
        <thead><tr><th>Variété</th><th>Nombre de produits</th><th>Poids unitaire (g)</th></tr></thead>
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
      {series.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <button type="button" className="pcms-btn" onClick={() => setOpenList(!openList)}>{openList ? "Masquer" : "Afficher"} les {series.reduce((n, s) => n + s.references.length, 0)} codes de cette récolte</button>
          {openList && series.map((s) => (
            <div key={s.id} style={{ marginTop: 10 }}>
              <p className="pcms-hint"><VarietyName v={snap.varieties.find((x) => x.id === s.varietyId)} /> — {s.references.length} codes · {s.status === "provisoire" ? "provisoires (format non validé)" : "définitifs"} <button type="button" className="pcms-btn" style={{ fontSize: 13, padding: "3px 10px" }} onClick={() => onCodes(s.id)}>Gérer les codes</button></p>
              <div className="gm-codes" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "2px 12px", margin: "4px 0" }}>
                {s.references.map((r) => <span key={r}>{r}</span>)}
              </div>
            </div>
          ))}
        </div>
      )}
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

// ── Assistant : Année | N° de récolte | nombre récolté -> variétés -> GÉNÉRER ──
function HarvestWizard({ snap, run }) {
  const thisYear = new Date().getFullYear();
  const minYear = Math.min(2015, ...snap.years.map((y) => y.year));
  const yearOptions = [];
  for (let y = thisYear + 1; y >= minYear; y -= 1) yearOptions.push(y);
  const [step, setStep] = useState(1);
  const [head, setHead] = useState({ year: String(thisYear), number: "", total: "", unitWeightG: "50" });
  const [count, setCount] = useState("");
  const [items, setItems] = useState([]);
  const [idx, setIdx] = useState(0);
  const [cur, setCur] = useState({ name: "", quantity: "", scientificName: "" });
  const [answer, setAnswer] = useState("");
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(null);

  const yearObj = snap.years.find((y) => y.year === Number(head.year));
  const existing = yearObj && snap.harvests.find((h) => h.yearId === yearObj.id && h.number === Number(head.number));
  const existingLocked = existing && snap.series.some((s) => s.harvestId === existing.id && s.status !== "provisoire" && s.status !== "remplacee");
  const total = Number(head.total) || 0;
  const sum = items.reduce((n, it) => n + (Number(it.quantity) || 0), 0);
  const findVariety = (name) => snap.varieties.find((v) => normalizeName(v.name) === normalizeName(name) || v.code === String(name).trim().toUpperCase());

  // Aperçu code + couleur des variétés saisies (les nouvelles reçoivent code et couleur automatiques).
  const previews = useMemo(() => {
    const takenColors = snap.varieties.filter((v) => v.status !== "archived").map((v) => v.colorKey);
    const takenCodes = snap.varieties.map((v) => v.code);
    return items.map((it) => {
      const v = findVariety(it.name);
      if (v) return { code: v.code, colorCode: v.colorCode, color: v.color, isNew: false, scientificName: v.scientificName };
      const c = suggestColor(it.name, takenColors);
      const code = autoVarietyCode(it.name, takenCodes) || "?";
      takenColors.push(c.key); takenCodes.push(code);
      return { code, colorCode: c.code, color: c.hex, isNew: true, reason: c.reason, scientificName: it.scientificName };
    });
  }, [items, snap.varieties]); // eslint-disable-line react-hooks/exhaustive-deps

  const label = `${head.year} | ${ordinalFr(Number(head.number) || 1)} récolte`;
  const pad3 = (n) => String(n).padStart(3, "0");

  const validateHead = () => {
    if (!head.year || !(Number(head.number) >= 1) || !(total >= 1)) { setMsg("Renseignez l'année, le N° de récolte et le nombre de produits récoltés."); return; }
    if (existingLocked) { setMsg(`La ${label} a déjà des codes définitifs : passez par « Gérer les codes » dans le tableau.`); return; }
    setMsg(""); setStep(2);
  };
  const validateCount = () => {
    const n = Number(count);
    if (!(n >= 1 && n <= 30)) { setMsg("Nombre de variétés : entre 1 et 30."); return; }
    setMsg("");
    const next = items.slice(0, n);
    setItems(next); setIdx(next.length < n ? next.length : 0);
    setCur(next.length < n ? { name: "", quantity: "", scientificName: "" } : next[0]);
    setStep(next.length < n ? 3 : 4);
  };
  const validateItem = () => {
    if (!cur.name.trim()) { setMsg("Nom de la variété requis."); return; }
    if (!(Number(cur.quantity) >= 1)) { setMsg("Nombre de produits de cette variété requis."); return; }
    if (items.some((it, i) => i !== idx && normalizeName(it.name) === normalizeName(cur.name))) { setMsg("Cette variété est déjà saisie."); return; }
    setMsg("");
    const next = [...items]; next[idx] = { ...cur, name: cur.name.trim() };
    setItems(next);
    const n = Number(count);
    if (idx + 1 < n) { setIdx(idx + 1); setCur(next[idx + 1] || { name: "", quantity: "", scientificName: "" }); }
    else setStep(4);
  };
  const finish = async (yes) => {
    if (!yes) { setAnswer(""); setIdx(0); setCur(items[0]); setStep(3); return; }
    const r = await run("createHarvestWithCodes", { ...head, varieties: items }, `Codes générés : ${label}.`);
    if (r) { setDone({ ...r, label }); setStep(5); }
  };
  const restart = () => { setStep(1); setHead({ year: head.year, number: "", total: "", unitWeightG: head.unitWeightG }); setCount(""); setItems([]); setIdx(0); setCur({ name: "", quantity: "", scientificName: "" }); setAnswer(""); setDone(null); setMsg(""); };
  const onEnter = (fn) => (e) => { if (e.key === "Enter") { e.preventDefault(); fn(); } };

  return (
    <section className="pcms-panel gm-wizard" style={serif}>
      <p className="pcms-panel-title">Nouvelle récolte : saisir puis générer les codes</p>
      <ol className="gm-steps">
        {["Récolte", "Nombre de variétés", "Variétés", "Fin ?", "Codes générés"].map((t, i) => <li key={t} aria-current={step === i + 1 ? "step" : undefined} className={step > i + 1 ? "is-done" : ""}>{i + 1}. {t}</li>)}
      </ol>

      {step === 1 && (
        <div>
          <table className="gm-table" style={{ maxWidth: 720 }}>
            <thead><tr><th>Année</th><th>N° de récolte</th><th>Nombre de produits récoltés</th><th>Poids unitaire (g)</th></tr></thead>
            <tbody><tr>
              <td><select className="pcms-select" value={head.year} onChange={(e) => setHead({ ...head, year: e.target.value })}>{yearOptions.map((y) => <option key={y} value={y}>{y}{snap.years.find((x) => x.year === y)?.archived ? " (archivée)" : ""}</option>)}</select></td>
              <td><input className="pcms-input" inputMode="numeric" value={head.number} placeholder="ex. 2" onKeyDown={onEnter(validateHead)} onChange={(e) => setHead({ ...head, number: e.target.value.replace(/\D/g, "") })} /></td>
              <td><input className="pcms-input" inputMode="numeric" value={head.total} placeholder="ex. 100" onKeyDown={onEnter(validateHead)} onChange={(e) => setHead({ ...head, total: e.target.value.replace(/\D/g, "") })} /></td>
              <td><input className="pcms-input" inputMode="decimal" value={head.unitWeightG} onKeyDown={onEnter(validateHead)} onChange={(e) => setHead({ ...head, unitWeightG: e.target.value })} /></td>
            </tr></tbody>
          </table>
          {existing && !existingLocked && <p className="pcms-hint">La {label} existe déjà : ses codes provisoires seront remplacés par la nouvelle saisie.</p>}
          <button type="button" className="pcms-btn pcms-btn-primary" onClick={validateHead}>Valider</button>
        </div>
      )}

      {step >= 2 && step <= 4 && (
        <p className="gm-recap"><b>{label}</b> · {total} produits récoltés · {head.unitWeightG} g <button type="button" className="pcms-btn gm-mini" onClick={() => setStep(1)}>modifier</button></p>
      )}

      {step === 2 && (
        <div>
          <Field label="Nombre de variétés (ex. 3)"><input className="pcms-input" inputMode="numeric" autoFocus value={count} onKeyDown={onEnter(validateCount)} onChange={(e) => setCount(e.target.value.replace(/\D/g, ""))} style={{ maxWidth: 140 }} /></Field>
          <button type="button" className="pcms-btn pcms-btn-primary" onClick={validateCount}>Valider</button>
        </div>
      )}

      {step === 3 && (
        <div>
          <p className="pcms-section-title">{idx + 1} → variété {idx + 1} sur {count}</p>
          <div className="pcms-form-grid">
            <Field label="Nom"><input className="pcms-input" autoFocus list="gm-variety-names" value={cur.name} placeholder="ex. Fleur jaune" onKeyDown={onEnter(validateItem)} onChange={(e) => setCur({ ...cur, name: e.target.value })} /></Field>
            <Field label="Nombre de produits"><input className="pcms-input" inputMode="numeric" value={cur.quantity} onKeyDown={onEnter(validateItem)} onChange={(e) => setCur({ ...cur, quantity: e.target.value.replace(/\D/g, "") })} /></Field>
            <Field label="Nom scientifique (facultatif)"><input className="pcms-input" value={cur.scientificName} placeholder={findVariety(cur.name)?.scientificName || "ex. Weinmannia tinctoria"} onKeyDown={onEnter(validateItem)} onChange={(e) => setCur({ ...cur, scientificName: e.target.value })} /></Field>
          </div>
          <datalist id="gm-variety-names">{snap.varieties.map((v) => <option key={v.id} value={v.name} />)}</datalist>
          {cur.name.trim() && (() => { const v = findVariety(cur.name); if (v) return <p className="pcms-hint">Variété existante : <VarietyName v={v} /></p>; const c = suggestColor(cur.name, snap.varieties.filter((x) => x.status !== "archived").map((x) => x.colorKey).concat(previews.filter((p, i) => p.isNew && i !== idx).map((p) => snap.colorPalette?.find((k) => k.code === p.colorCode)?.key))); return <p className="pcms-hint">Nouvelle variété : code {autoVarietyCode(cur.name, snap.varieties.map((x) => x.code)) || "?"} · couleur <span className="gm-sw" style={{ background: c.hex }} />{c.label} ({c.code}) — {c.reason}</p>; })()}
          <button type="button" className="pcms-btn pcms-btn-primary" onClick={validateItem}>Valider</button>
          {items.length > 0 && <WizardList items={items} previews={previews} total={total} sum={sum} pad3={pad3} />}
        </div>
      )}

      {step === 4 && (
        <div>
          <WizardList items={items} previews={previews} total={total} sum={sum} pad3={pad3} />
          {sum !== total
            ? <p className="pcms-error">La somme des variétés ({sum}) ne correspond pas au nombre de produits récoltés ({total}) : répondez Non pour corriger.</p>
            : <p className="pcms-hint">Total vérifié : {items.map((it) => it.quantity).join(" + ")} = {total}.</p>}
          <label style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", margin: "10px 0" }}>
            <span style={{ fontWeight: 700 }}>Fin ? Oui (taper o) / Non (taper n) :</span>
            <input className="pcms-input" autoFocus value={answer} maxLength={1} style={{ maxWidth: 60, textTransform: "uppercase" }}
              onChange={(e) => setAnswer(e.target.value.toLowerCase())}
              onKeyDown={onEnter(() => { if (answer === "o" && sum === total) finish(true); else if (answer === "n") finish(false); })} />
          </label>
          <button type="button" className="pcms-btn pcms-btn-primary" disabled={sum !== total || (answer && answer !== "o")} onClick={() => finish(true)}>O — Valider et générer les codes</button>
          <button type="button" className="pcms-btn" onClick={() => finish(false)}>N — Corriger</button>
          <button type="button" className="pcms-btn" onClick={() => { setCount(String(Number(count) + 1)); setIdx(items.length); setCur({ name: "", quantity: "", scientificName: "" }); setStep(3); }}>Ajouter une variété</button>
        </div>
      )}

      {step === 5 && done && (() => {
        const series = snap.series.filter((s) => s.harvestId === done.harvestId && s.status !== "remplacee");
        return (
          <div>
            <p className="pcms-section-title">Codes générés : {done.label}</p>
            <p className="pcms-hint">{series.reduce((n, s) => n + s.references.length, 0)} codes · {done.mode === "provisoire" ? "provisoires tant que le format n'est pas validé dans Paramètres" : "définitifs"}{done.createdVarieties?.length ? ` · nouvelles variétés : ${done.createdVarieties.map((v) => `${v.name} (${v.code}, couleur ${v.colorCode})`).join(", ")}` : ""}. L&apos;année et le N° de récolte figurent dans le tableau, pas dans le code.</p>
            {series.map((s) => {
              const v = snap.varieties.find((x) => x.id === s.varietyId);
              return (
                <div key={s.id} style={{ marginTop: 10 }}>
                  <p style={{ margin: "0 0 4px" }}><VarietyName v={v} /> — {s.references.length} codes</p>
                  <div className="gm-codes gm-code-grid">{s.references.map((r) => <span key={r}>{r}</span>)}</div>
                </div>
              );
            })}
            <button type="button" className="pcms-btn pcms-btn-primary" onClick={restart}>Saisir une autre récolte</button>
          </div>
        );
      })()}
      {msg && <p className="pcms-error">{msg}</p>}
    </section>
  );
}

function WizardList({ items, previews, total, sum, pad3 }) {
  return (
    <table className="gm-table" style={{ maxWidth: 720, margin: "12px 0" }}>
      <thead><tr><th>#</th><th>Variété</th><th>Nombre</th><th>Premier code</th><th>Dernier code</th></tr></thead>
      <tbody>
        {items.map((it, i) => {
          const p = previews[i] || {};
          const q = Number(it.quantity) || 0;
          return (
            <tr key={i}>
              <td>{i + 1}</td>
              <td><span className="gm-sw" style={{ background: p.color }} />{p.code} — {it.name} <span className="gm-cc">{p.colorCode}</span>{p.isNew && <span className="pcms-hint"> (nouvelle)</span>}<span className="gm-sci">{it.scientificName || p.scientificName || "nom scientifique à renseigner"}</span></td>
              <td>{q}</td>
              <td className="gm-pill">{p.code}001-{pad3(q)}/{pad3(total)}</td>
              <td className="gm-pill">{p.code}{pad3(q)}-{pad3(q)}/{pad3(total)}</td>
            </tr>
          );
        })}
        <tr><td /><td><b>Total</b></td><td><b>{sum}</b> / {total}</td><td /><td /></tr>
      </tbody>
    </table>
  );
}

// ── Écran principal ───────────────────────────────────────────────────────
export default function GestionModule() {
  const [tab, setTab] = useState("recoltes");
  const [dataset, setDataset] = useState("real");
  const [snap, setSnap] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [codesFor, setCodesFor] = useState(null);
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

  async function run(action, payload, msg, extra) {
    setError(""); setNotice("");
    try {
      const r = await api(dataset, action, payload, extra);
      if (msg) setNotice(msg);
      await reload();
      return r;
    } catch (e) { setError(e.message); return null; }
  }

  const [yearF, , bindYear] = useForm({ year: "" });
  const [hF, setHF, bindH] = useForm({ yearId: "", number: "", date: "", startTime: "", endTime: "", weather: "", temperatureC: "", humidityPct: "", title: "" });
  const [lF, , bindL] = useForm({ harvestId: "", varietyId: "", productType: "Pot", quantity: "", unitWeightG: "50" });
  const [vF, setVF, bindV] = useForm({ code: "", name: "", scientificName: "", colorKey: "" });
  const [dF, , bindD] = useForm({ title: "", analysisRef: "", analysisDate: "", laboratory: "Eurofins" });
  const [linkF, , bindLink] = useForm({ documentId: "", target: "" });

  const stats = useMemo(() => {
    if (!snap) return null;
    const hIds = new Set(snap.harvests.filter((h) => (!filter.year || h.yearId === filter.year) && (!filter.harvest || h.id === filter.harvest)).map((h) => h.id));
    const lines = snap.lines.filter((l) => hIds.has(l.harvestId) && (!filter.variety || l.varietyId === filter.variety) && (!filter.type || l.productType === filter.type));
    return productionStats(lines, snap.varieties);
  }, [snap, filter]);

  if (!snap) return <p style={{ ...serif, color: "rgba(255,255,255,.4)", textAlign: "center" }}>{error || "Chargement…"}</p>;

  const yearOf = (id) => snap.years.find((y) => y.id === id);
  const varOf = (id) => snap.varieties.find((v) => v.id === id);
  const harvestLabel = (h) => `${yearOf(h.yearId)?.year} · ${ordinalFr(h.number)} récolte`;
  const types = [...new Set(snap.lines.map((l) => l.productType))];
  const hDuration = durationMinutes(hF.startTime, hF.endTime);
  const scopeOptions = [
    ...snap.harvests.map((h) => ({ v: `harvest:${h.id}:`, l: `Récolte ${harvestLabel(h)} (toutes variétés)` })),
    ...snap.lines.map((l) => { const h = snap.harvests.find((x) => x.id === l.harvestId); return { v: `harvest:${l.harvestId}:${l.varietyId}`, l: `Récolte ${harvestLabel(h)} — ${varOf(l.varietyId)?.code}` }; }),
    ...snap.series.filter((s) => s.status !== "remplacee").map((s) => ({ v: `series:${s.id}:`, l: `Série ${s.snapshot.varietyCode} ${s.snapshot.year} R${s.snapshot.harvestNumber} (${s.quantity})` })),
  ];

  return (
    <div className="pcms-container">
      <style>{pcmsStyleSheet + css}</style>
      <div className="gm-tabs" role="tablist" style={serif}>
        {TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className="gm-tab" onClick={() => setTab(id)}>{label}</button>)}
      </div>
      {tab !== "produits" && (
        <div className="pcms-actions" style={{ justifyContent: "center", marginBottom: 20 }}>
          <button type="button" className={`pcms-btn ${dataset === "real" ? "pcms-btn-primary" : ""}`} onClick={() => setDataset("real")}>Données réelles</button>
          <button type="button" className={`pcms-btn ${dataset === "demo" ? "pcms-btn-primary" : ""}`} onClick={() => setDataset("demo")}>Espace démo</button>
        </div>
      )}
      {dataset === "demo" && tab !== "produits" && <p className="pcms-notice" style={serif}>ESPACE DÉMO — données de démonstration, jamais mêlées à la production.</p>}
      {error && <p className="pcms-error" style={serif}>{error}</p>}
      {notice && <p className="pcms-notice" style={serif}>{notice}</p>}

      {tab === "dashboard" && (
        <section className="pcms-panel" style={serif}>
          <p className="pcms-panel-title">Tableau de bord</p>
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
          <p className="pcms-hint">Quantité conditionnée = produits × poids unitaire ; elle se distingue de la quantité brute récoltée (fiche récolte).</p>
        </section>
      )}

      {tab === "recoltes" && (
        <>
          <HarvestWizard snap={snap} run={run} />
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
                <thead><tr><th>Année</th><th>N° de récolte</th><th>Date · horaires · durée</th><th>Météo</th><th>Production</th></tr></thead>
                <tbody>
                  {[...snap.years].sort((a, b) => b.year - a.year).filter((y) => (yearView === "all" ? true : yearView ? y.id === yearView : !y.archived)).map((y) => {
                    const ys = snap.yearStats.find((s) => s.yearId === y.id);
                    const hs = snap.harvests.filter((h) => h.yearId === y.id).sort((a, b) => a.number - b.number);
                    return [
                      <tr key={y.id} className="gm-year"><td colSpan={5}>Année {y.year}{y.archived ? " (archivée)" : ""} <span className="pcms-hint"> · {ys?.harvestCount} récolte(s) · {ys?.productCount} produits · {ys?.codeCount} codes ({ys?.codesUsed} utilisés) · {ys?.documentCount} document(s)</span>
                        <button type="button" className="pcms-btn" style={{ marginLeft: 10, fontSize: 13, padding: "3px 10px" }} onClick={() => run("updateYear", { id: y.id, archived: !y.archived })}>{y.archived ? "Désarchiver" : "Archiver"}</button></td></tr>,
                      ...hs.flatMap((h) => {
                        const hl = snap.lines.filter((l) => l.harvestId === h.id);
                        const hst = snap.harvestStats.find((s) => s.harvestId === h.id);
                        return [
                          <tr key={h.id} className="gm-harvest">
                            <td />
                            <td><b>{ordinalFr(h.number)} récolte = {h.number}</b>{h.title && <div className="pcms-hint">{h.title}</div>}</td>
                            <td>{h.date ? new Date(h.date).toLocaleDateString("fr-FR") : "date non renseignée"}{h.startTime && ` · ${h.startTime}–${h.endTime || "?"}`}{h.durationMinutes !== null && ` · ${formatDuration(h.durationMinutes)}`}</td>
                            <td>{[h.weather, h.temperatureC !== null ? `${h.temperatureC} °C` : "", h.humidityPct !== null ? `${h.humidityPct} % HR` : ""].filter(Boolean).join(" · ") || "non renseignée"}</td>
                            <td>{hst?.totalCount || 0} produits · {formatKg(hst?.totalMassG || 0)}</td>
                          </tr>,
                          <tr key={`${h.id}-gen`}>
                            <td colSpan={5} style={{ paddingLeft: 24 }}>
                              <HarvestGenerator key={hl.map((l) => `${l.varietyId}:${l.quantity}`).join("|")} harvest={h} snap={snap} run={run} onCodes={setCodesFor} />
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
              <Field label="Type de produit"><input {...bindL("productType")} /></Field>
              <Field label="Nombre de produits"><input {...bindL("quantity")} inputMode="numeric" /></Field>
              <Field label="Poids unitaire (g)"><input {...bindL("unitWeightG")} inputMode="decimal" /></Field>
            </div>
            <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => run("upsertLine", lF, "Production enregistrée.")}>Enregistrer</button>
          </section>
        </>
      )}

      {tab === "varietes" && (
        <section className="pcms-panel" style={serif}>
          <p className="pcms-panel-title">Variétés</p>
          <div className="gm-scroll"><table className="gm-table"><thead><tr><th>Code</th><th>Nom</th><th>Nom scientifique</th><th>Statut</th><th /></tr></thead><tbody>
            {snap.varieties.map((v) => (
              <tr key={v.id}><td><span className="gm-sw" style={{ background: v.color }} />{v.code}{v.colorCode && <span className="gm-cc">{v.colorCode}</span>}{v.used && <span className="pcms-hint"> (figé)</span>}</td><td>{v.name}{v.nameHistory?.length > 0 && <div className="pcms-hint">anciens noms : {v.nameHistory.map((n) => n.name).join(", ")}</div>}</td><td><i>{v.scientificName}</i></td><td>{v.status === "active" ? "active" : "archivée"}</td>
                <td><button type="button" className="pcms-btn" onClick={() => setVF({ id: v.id, code: v.code, name: v.name, scientificName: v.scientificName, colorKey: v.colorKey })}>Modifier</button>
                  <button type="button" className="pcms-btn" onClick={() => run("updateVariety", { id: v.id, status: v.status === "active" ? "archived" : "active" })}>{v.status === "active" ? "Archiver" : "Réactiver"}</button></td></tr>
            ))}
          </tbody></table></div>
          <p className="pcms-section-title" style={{ marginTop: 20 }}>{vF.id ? "Modifier la variété" : "Ajouter une variété"}</p>
          <div className="pcms-form-grid">
            <Field label="Code abrégé (vide = automatique)"><input {...bindV("code")} maxLength={6} /></Field>
            <Field label="Nom commercial"><input {...bindV("name")} /></Field>
            <Field label="Nom scientifique"><input {...bindV("scientificName")} /></Field>
            <Field label="Couleur (vide = automatique selon le nom)"><select {...bindV("colorKey")} className="pcms-select"><option value="">Automatique</option>{(snap.colorPalette || []).map((c) => { const owner = snap.varieties.find((x) => x.colorKey === c.key && x.id !== vF.id && x.status !== "archived"); return <option key={c.key} value={c.key} disabled={!!owner}>{c.label} ({c.code}){owner ? ` — prise par ${owner.name}` : ""}</option>; })}</select></Field>
          </div>
          <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => run(vF.id ? "updateVariety" : "createVariety", vF, "Variété enregistrée.").then((r) => r && setVF({ code: "", name: "", scientificName: "", colorKey: "" }))}>Enregistrer</button>
        </section>
      )}

      {tab === "analyses" && (
        <section className="pcms-panel" style={serif}>
          <p className="pcms-panel-title">Analyses Eurofins (stockage privé)</p>
          <div className="pcms-form-grid">
            <Field label="Nom du document"><input {...bindD("title")} /></Field>
            <Field label="Référence d'analyse"><input {...bindD("analysisRef")} /></Field>
            <Field label="Date d'analyse"><input {...bindD("analysisDate")} type="date" /></Field>
            <Field label="Laboratoire"><input {...bindD("laboratory")} /></Field>
            <Field label="PDF"><input id="gm-pdf" type="file" accept="application/pdf" className="pcms-input" /></Field>
          </div>
          <button type="button" className="pcms-btn pcms-btn-primary" onClick={async () => {
            const file = document.getElementById("gm-pdf").files[0];
            if (!file) { setError("Choisissez un PDF."); return; }
            const fd = new FormData(); fd.append("file", file); fd.append("dataset", dataset); fd.append("meta", JSON.stringify(dF));
            const res = await fetch("/api/admin/gestion/documents", { method: "POST", body: fd });
            const data = await res.json();
            if (!res.ok) setError(data.error); else { setNotice("Document ajouté."); reload(); }
          }}>Ajouter le PDF</button>
          <div className="gm-scroll" style={{ marginTop: 20 }}><table className="gm-table"><thead><tr><th>Document</th><th>Version</th><th>Associé à</th><th>Statut</th><th /></tr></thead><tbody>
            {snap.documents.map((d) => (
              <tr key={d.id}><td>{d.title}<div className="pcms-hint">{d.analysisRef} {d.analysisDate}</div></td><td>v{d.version}</td>
                <td>{d.links.length === 0 ? <span className="pcms-hint">aucun périmètre</span> : d.links.map((l) => <div key={l.id}>{scopeOptions.find((o) => o.v === `${l.scopeType}:${l.scopeId}:${l.varietyId || ""}`)?.l || l.scopeType} <button type="button" className="pcms-btn" style={{ fontSize: 12, padding: "2px 8px" }} onClick={() => run("unlinkDocument", { id: l.id })}>retirer</button></div>)}</td>
                <td>{d.status}</td>
                <td><a className="pcms-btn" href={`/api/admin/gestion/file?dataset=${dataset}&id=${d.id}`} target="_blank" rel="noreferrer">Consulter</a>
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
          <p className="pcms-section-title" style={{ marginTop: 20 }}>Associer un document (jamais automatique)</p>
          <div className="pcms-form-grid">
            <Field label="Document"><select {...bindLink("documentId")} className="pcms-select"><option value="">—</option>{snap.documents.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</select></Field>
            <Field label="Périmètre réellement couvert"><select {...bindLink("target")} className="pcms-select"><option value="">—</option>{scopeOptions.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Field>
          </div>
          <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => { const [scopeType, scopeId, varietyId] = linkF.target.split(":"); run("linkDocument", { documentId: linkF.documentId, scopeType, scopeId, varietyId: varietyId || null }, "Document associé."); }}>Associer</button>
        </section>
      )}

      {tab === "produits" && <ProduitsGestion />}

      {tab === "historique" && (
        <section className="pcms-panel" style={serif}>
          <p className="pcms-panel-title">Historique ({snap.audit.length} dernières opérations)</p>
          <div className="gm-scroll"><table className="gm-table"><thead><tr><th>Date</th><th>Par</th><th>Opération</th><th>Objet</th><th>Détail</th></tr></thead><tbody>
            {snap.audit.map((a) => <tr key={a.id}><td>{new Date(a.at).toLocaleString("fr-FR")}</td><td>{a.actor}</td><td>{a.action}</td><td>{a.target}</td><td className="pcms-hint">{a.details}</td></tr>)}
          </tbody></table></div>
        </section>
      )}

      {tab === "parametres" && <Settings snap={snap} run={run} dataset={dataset} />}

      {codesFor && <CodesModal dataset={dataset} seriesId={codesFor} onClose={() => setCodesFor(null)} onChanged={reload} />}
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
      <p className="pcms-section-title">Format de la référence commerciale</p>
      <Field label="Gabarit"><input className="pcms-input" value={tpl} onChange={(e) => setTpl(e.target.value)} disabled={st.referenceFormatValidated} /></Field>
      <p className="pcms-hint">Jetons : {"{ANNEE} {RECOLTE:2} {VARIETE} {NUM:3} {TOTAL_VARIETE:3} {TOTAL_RECOLTE:3}"}. Décision Abdel (05/12/2026) : référence courte TR001-089/345 ; l&apos;année et la récolte restent dans ce back-office.</p>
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
      {dataset === "demo" && <p className="pcms-hint" style={{ marginTop: 16 }}>Espace démo : réinitialisation possible via « Historique » après validation du mot de passe (action protégée).</p>}
    </section>
  );
}
